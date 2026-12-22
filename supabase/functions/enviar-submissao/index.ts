import { createClient } from "npm:@supabase/supabase-js@2";

const NOME_MINIMO = 2;
const NOME_MAXIMO = 120;
const ENDERECO_MINIMO = 5;
const ENDERECO_MAXIMO = 250;
const DESCRICAO_MAXIMA = 2000;
const RAIO_DUPLICIDADE_METROS = 10;
const TAMANHO_MAXIMO_REQUISICAO = 16_384;
const ACAO_TURNSTILE = "enviar_submissao";
const SEGREDO_TURNSTILE_TESTE = "1x0000000000000000000000000000000AA";

type DadosSubmissao = {
  nome_planta?: unknown;
  endereco?: unknown;
  descricao?: unknown;
  latitude?: unknown;
  longitude?: unknown;
  captcha_token?: unknown;
  campo_armadilha?: unknown;
  tempo_preenchimento_ms?: unknown;
};


function normalizarTexto(valor: string): string {
  return valor
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}


function respostaJson(
  corpo: Record<string, unknown>,
  status: number,
  origem: string | null
): Response {
  return Response.json(corpo, {
    status,
    headers: {
      "Access-Control-Allow-Origin": origem || "null",
      "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Vary": "Origin",
    },
  });
}


function obterOrigensPermitidas(): string[] {
  return (Deno.env.get("ORIGENS_PERMITIDAS") || "")
    .split(",")
    .map((origem) => origem.trim())
    .filter(Boolean);
}


function validarOrigem(origem: string | null): boolean {
  const permitidas = obterOrigensPermitidas();

  return origem != null && permitidas.includes(origem);
}


function validarCampos(dados: DadosSubmissao) {
  const nome = typeof dados.nome_planta === "string"
    ? dados.nome_planta.trim()
    : "";
  const endereco = typeof dados.endereco === "string"
    ? dados.endereco.trim()
    : "";
  const descricao = typeof dados.descricao === "string"
    ? dados.descricao.trim()
    : "";
  const latitude = Number(dados.latitude);
  const longitude = Number(dados.longitude);

  if (nome.length < NOME_MINIMO || nome.length > NOME_MAXIMO) {
    throw new Error("Nome da planta inválido");
  }

  if (
    endereco.length < ENDERECO_MINIMO ||
    endereco.length > ENDERECO_MAXIMO
  ) {
    throw new Error("Endereço inválido");
  }

  if (descricao.length > DESCRICAO_MAXIMA) {
    throw new Error("Descrição muito longa");
  }

  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
    throw new Error("Latitude inválida");
  }

  if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    throw new Error("Longitude inválida");
  }

  return {
    nome,
    endereco,
    descricao: descricao || null,
    latitude,
    longitude,
  };
}


async function validarCaptcha(token: string): Promise<boolean> {
  const segredo = Deno.env.get("TURNSTILE_SECRET_KEY");
  const chaveOficialDeTeste = segredo === SEGREDO_TURNSTILE_TESTE;
  const hostnamesPermitidos = (Deno.env.get("TURNSTILE_HOSTNAMES") || "")
    .split(",")
    .map((hostname) => hostname.trim().toLowerCase())
    .filter(Boolean);

  if (!segredo || (!chaveOficialDeTeste && hostnamesPermitidos.length === 0)) {
    throw new Error("Turnstile ainda não configurado no servidor");
  }

  if (!token || token.length > 2048) {
    return false;
  }

  const formulario = new FormData();

  formulario.set("secret", segredo);
  formulario.set("response", token);
  formulario.set("idempotency_key", crypto.randomUUID());

  const resposta = await fetch(
    "https://challenges.cloudflare.com/turnstile/v0/siteverify",
    {
      method: "POST",
      body: formulario,
      signal: AbortSignal.timeout(10_000),
    }
  );

  if (!resposta.ok) {
    console.warn("turnstile_http", resposta.status);
    throw new Error("Serviço de verificação temporariamente indisponível");
  }

  const resultado = await resposta.json();

  if (resultado.success !== true) {
    const codigos = Array.isArray(resultado["error-codes"])
      ? resultado["error-codes"].join(",")
      : "sem-codigo";

    console.warn("turnstile_recusado", codigos);
    return false;
  }
  const acaoValida = chaveOficialDeTeste ||
    resultado.action === ACAO_TURNSTILE;
  const hostnameValido = chaveOficialDeTeste || (
    typeof resultado.hostname === "string" &&
    hostnamesPermitidos.includes(resultado.hostname.toLowerCase())
  );

  return (
    resultado.success === true &&
    acaoValida &&
    hostnameValido
  );
}


async function validarTresLagoas(
  latitude: number,
  longitude: number
): Promise<boolean> {
  const url = new URL("https://photon.komoot.io/reverse");

  url.searchParams.set("lat", String(latitude));
  url.searchParams.set("lon", String(longitude));

  const resposta = await fetch(url);

  if (!resposta.ok) {
    throw new Error("Não foi possível validar a localização");
  }

  const resultado = await resposta.json();
  const propriedades = resultado.features?.[0]?.properties;

  if (!propriedades) {
    return false;
  }

  const local = normalizarTexto([
    propriedades.name,
    propriedades.city,
    propriedades.district,
    propriedades.county,
    propriedades.state,
  ].filter(Boolean).join(" "));

  return (
    local.includes("tres lagoas") &&
    local.includes("mato grosso do sul")
  );
}


function distanciaMetros(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const raioTerra = 6371000;
  const converter = Math.PI / 180;
  const deltaLat = (lat2 - lat1) * converter;
  const deltaLng = (lng2 - lng1) * converter;
  const a =
    Math.sin(deltaLat / 2) ** 2 +
    Math.cos(lat1 * converter) *
      Math.cos(lat2 * converter) *
      Math.sin(deltaLng / 2) ** 2;

  return raioTerra * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}


async function verificarPossivelDuplicata(
  supabaseAdmin: ReturnType<typeof createClient>,
  nome: string,
  latitude: number,
  longitude: number
): Promise<boolean> {
  const margem = 0.00015;

  const { data: submissoes, error } = await supabaseAdmin
    .from("submissoes")
    .select("nome_planta,latitude,longitude")
    .in("status", ["pendente", "aprovado"])
    .gte("latitude", latitude - margem)
    .lte("latitude", latitude + margem)
    .gte("longitude", longitude - margem)
    .lte("longitude", longitude + margem)
    .limit(50);

  if (error) {
    throw new Error("Não foi possível verificar duplicidades");
  }

  const nomeNormalizado = normalizarTexto(nome);

  const repetidaEmSubmissoes = (submissoes || []).some((item) =>
    normalizarTexto(item.nome_planta) === nomeNormalizado &&
    distanciaMetros(
      latitude,
      longitude,
      Number(item.latitude),
      Number(item.longitude)
    ) <= RAIO_DUPLICIDADE_METROS
  );

  if (repetidaEmSubmissoes) {
    return true;
  }

  const { data: catalogo, error: erroCatalogo } = await supabaseAdmin
    .from("plantas_catalogo")
    .select("nome,ocorrencias(latitude,longitude)")
    .ilike("nome", nome)
    .limit(10);

  if (erroCatalogo) {
    throw new Error("Não foi possível verificar o catálogo");
  }

  return (catalogo || []).some((planta) =>
    normalizarTexto(planta.nome) === nomeNormalizado &&
    (planta.ocorrencias || []).some((ocorrencia) =>
      distanciaMetros(
        latitude,
        longitude,
        Number(ocorrencia.latitude),
        Number(ocorrencia.longitude)
      ) <= RAIO_DUPLICIDADE_METROS
    )
  );
}


function obterIp(requisicao: Request): string | null {
  return (
    requisicao.headers.get("cf-connecting-ip") ||
    requisicao.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    requisicao.headers.get("x-real-ip")
  );
}


async function criarHashIp(ip: string): Promise<string> {
  const segredo = Deno.env.get("RATE_LIMIT_PEPPER");

  if (!segredo) {
    throw new Error("Proteção de frequência ainda não configurada");
  }

  const dados = new TextEncoder().encode(`${segredo}:${ip}`);
  const hash = await crypto.subtle.digest("SHA-256", dados);

  return Array.from(new Uint8Array(hash))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}


Deno.serve(async (requisicao) => {
  const origem = requisicao.headers.get("origin");

  if (!validarOrigem(origem)) {
    return respostaJson(
      { sucesso: false, mensagem: "Origem não permitida" },
      403,
      origem
    );
  }

  if (requisicao.method === "OPTIONS") {
    return respostaJson({}, 200, origem);
  }

  if (requisicao.method !== "POST") {
    return respostaJson(
      { sucesso: false, mensagem: "Método não permitido" },
      405,
      origem
    );
  }

  try {
    const tamanhoDeclarado = Number(
      requisicao.headers.get("content-length") || 0
    );

    if (tamanhoDeclarado > TAMANHO_MAXIMO_REQUISICAO) {
      return respostaJson(
        { sucesso: false, mensagem: "Envio muito grande" },
        413,
        origem
      );
    }

    const textoCorpo = await requisicao.text();

    if (textoCorpo.length > TAMANHO_MAXIMO_REQUISICAO) {
      return respostaJson(
        { sucesso: false, mensagem: "Envio muito grande" },
        413,
        origem
      );
    }

    const corpo = JSON.parse(textoCorpo) as DadosSubmissao;
    const ip = obterIp(requisicao);

    if (!ip) {
      throw new Error("Não foi possível validar a origem do envio");
    }

    // Robôs recebem uma resposta genérica, mas nada é salvo.
    if (
      typeof corpo.campo_armadilha === "string" &&
      corpo.campo_armadilha.trim() !== ""
    ) {
      return respostaJson({ sucesso: true }, 200, origem);
    }

    if (
      typeof corpo.tempo_preenchimento_ms !== "number" ||
      corpo.tempo_preenchimento_ms < 2500
    ) {
      throw new Error("Formulário enviado rápido demais");
    }

    const dados = validarCampos(corpo);
    const tokenCaptcha = typeof corpo.captcha_token === "string"
      ? corpo.captcha_token
      : "";

    if (!tokenCaptcha || !await validarCaptcha(tokenCaptcha)) {
      throw new Error("Verificação contra robôs inválida");
    }

    if (!await validarTresLagoas(dados.latitude, dados.longitude)) {
      throw new Error("A localização precisa estar em Três Lagoas - MS");
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!supabaseUrl || !serviceRoleKey) {
      throw new Error("Configuração interna incompleta");
    }

    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    const ipHash = await criarHashIp(ip);
    const { error: erroLimite } = await supabaseAdmin.rpc(
      "registrar_tentativa_submissao",
      { p_ip_hash: ipHash }
    );

    if (erroLimite) {
      const mensagemLimite = erroLimite.message.includes("cinco minutos")
        ? "Aguarde cinco minutos antes de enviar novamente"
        : "Limite de envios atingido. Tente novamente mais tarde";

      throw new Error(mensagemLimite);
    }

    const possivelDuplicata = await verificarPossivelDuplicata(
      supabaseAdmin,
      dados.nome,
      dados.latitude,
      dados.longitude
    );

    const { error: erroInsercao } = await supabaseAdmin
      .from("submissoes")
      .insert({
        nome_planta: dados.nome,
        endereco: dados.endereco,
        descricao: dados.descricao,
        latitude: dados.latitude,
        longitude: dados.longitude,
        status: "pendente",
        localizacao_validada: true,
        possivel_duplicata: possivelDuplicata,
      });

    if (erroInsercao) {
      if (erroInsercao.code === "23505") {
        throw new Error("Esta planta já foi enviada neste local");
      }

      throw new Error("Não foi possível salvar a submissão");
    }

    return respostaJson(
      {
        sucesso: true,
        possivel_duplicata: possivelDuplicata,
      },
      201,
      origem
    );

  } catch (erro) {
    const mensagem = erro instanceof Error
      ? erro.message
      : "Erro inesperado";

    return respostaJson(
      { sucesso: false, mensagem },
      400,
      origem
    );
  }
});
