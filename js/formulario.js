// =========================================
//  HERBÁRIO COLETIVO — Formulário de Cadastro
// =========================================

const LIMITES_SUBMISSAO = {
  nomeMinimo: 2,
  nomeMaximo: 120,
  enderecoMinimo: 5,
  enderecoMaximo: 250,
  descricaoMaxima: 2000,
};

let captchaToken = null;
let turnstileWidgetId = null;
let carregandoTurnstile = false;
let tamanhoTurnstile = null;
let observadorTurnstile = null;
let inicioPreenchimento = Date.now();


// -----------------------------------------
// CONTROLE DO FORMULÁRIO
// -----------------------------------------

function abrirFormulario(forcarAbertura = false) {
  const formulario = document.getElementById("formulario");
  const estaVisivel = formulario.style.display === "block";

  formulario.style.display = forcarAbertura || !estaVisivel ? "block" : "none";

  if (forcarAbertura || !estaVisivel) {
    inicioPreenchimento = Date.now();
    inicializarTurnstile();
  }
}


// -----------------------------------------
// VALIDAÇÕES NO NAVEGADOR
// -----------------------------------------

function validarCamposSubmissao(dados) {
  if (
    dados.nome_planta.length < LIMITES_SUBMISSAO.nomeMinimo ||
    dados.nome_planta.length > LIMITES_SUBMISSAO.nomeMaximo
  ) {
    return "O nome da planta deve ter entre 2 e 120 caracteres";
  }

  if (
    dados.endereco.length < LIMITES_SUBMISSAO.enderecoMinimo ||
    dados.endereco.length > LIMITES_SUBMISSAO.enderecoMaximo
  ) {
    return "O endereço deve ter entre 5 e 250 caracteres";
  }

  if (dados.descricao.length > LIMITES_SUBMISSAO.descricaoMaxima) {
    return "A descrição deve ter no máximo 2.000 caracteres";
  }

  return null;
}

function validarCoordenadas(dados) {
  if (
    !Number.isFinite(dados.latitude) ||
    dados.latitude < -90 ||
    dados.latitude > 90
  ) {
    return "A latitude selecionada é inválida";
  }

  if (
    !Number.isFinite(dados.longitude) ||
    dados.longitude < -180 ||
    dados.longitude > 180
  ) {
    return "A longitude selecionada é inválida";
  }

  return null;
}


// -----------------------------------------
// TURNSTILE (CAPTCHA)
// -----------------------------------------

function atualizarStatusSeguranca(mensagem) {
  document.getElementById("statusSegurancaFormulario").textContent = mensagem;
}


function inicializarTurnstile() {
  if (!SEGURANCA_ENVIO_ATIVA || carregandoTurnstile || turnstileWidgetId != null) {
    return;
  }

  const conteiner = document.getElementById("turnstile-container");

  conteiner.hidden = false;

  if (!TURNSTILE_SITE_KEY) {
    atualizarStatusSeguranca(
      "A proteção contra robôs ainda não foi configurada."
    );
    return;
  }

  if (window.turnstile?.render) {
    renderizar();
    return;
  }
  carregandoTurnstile = true;
  const script = document.createElement("script");

  script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
  script.async = true;
  script.defer = true;

  script.addEventListener("error", function () {
    carregandoTurnstile = false;
    atualizarStatusSeguranca("Falha ao carregar a verificação. Abra o formulário novamente.");
  });
  script.addEventListener("load", renderizar);
  document.head.appendChild(script);

  function renderizar() {
    carregandoTurnstile = false;
    if (!conteiner.clientWidth) return;
    if (!observadorTurnstile && "ResizeObserver" in window) {
      observadorTurnstile = new ResizeObserver(renderizar);
      observadorTurnstile.observe(conteiner);
    }
    const tamanho = conteiner.clientWidth < 300 ? "compact" : "flexible";
    if (turnstileWidgetId != null) {
      if (tamanho === tamanhoTurnstile) return;
      window.turnstile.remove(turnstileWidgetId);
      turnstileWidgetId = null;
      captchaToken = null;
      atualizarStatusSeguranca("");
    }
    tamanhoTurnstile = tamanho;
    turnstileWidgetId = window.turnstile.render(conteiner, {
      sitekey: TURNSTILE_SITE_KEY,
      size: tamanho,
      action: "enviar_submissao",
      callback: function (token) {
        captchaToken = token;
        atualizarStatusSeguranca("Verificação concluída.");
      },
      "expired-callback": function () {
        captchaToken = null;
        atualizarStatusSeguranca("A verificação expirou. Tente novamente.");
      },
      "error-callback": function () {
        captchaToken = null;
        atualizarStatusSeguranca("Não foi possível concluir a verificação.");
      },
    });
  }
}


function reiniciarTurnstile() {
  captchaToken = null;

  if (
    turnstileWidgetId != null &&
    window.turnstile
  ) {
    window.turnstile.reset(turnstileWidgetId);
  }
}


// -----------------------------------------
// ENVIO DO FORMULÁRIO
// -----------------------------------------

async function enviarFormulario() {
  const botaoEnviar = document.getElementById("botaoEnviarFormulario");
  if (botaoEnviar.disabled) return;
  const nome = document.getElementById("nomePlanta").value.trim();
  const endereco = document.getElementById("enderecoPlanta").value.trim();
  const descricao = document.getElementById("descricaoPlanta").value.trim();
  const campoArmadilha = document.getElementById("siteContato").value;

  const novaSubmissao = {
    nome_planta: nome,
    endereco,
    descricao,
  };

  const erroValidacao = validarCamposSubmissao(novaSubmissao);

  if (erroValidacao) {
    mostrarPopup(erroValidacao);
    return;
  }

  botaoEnviar.disabled = true;
  botaoEnviar.textContent = "Localizando…";
  let iniciouEnvio = false;
  try {
    const ponto = await localizarCadastro(endereco);
    if (!ponto || campoEnderecoPlanta.value.trim() !== endereco) return;
    novaSubmissao.latitude = ponto.lat;
    novaSubmissao.longitude = ponto.lng;
    const erroLocal = validarCoordenadas(novaSubmissao);
    if (erroLocal) return mostrarPopup(erroLocal);
    if (nome !== document.getElementById("nomePlanta").value.trim() ||
        descricao !== document.getElementById("descricaoPlanta").value.trim()) {
      return mostrarPopup("Os dados mudaram durante a busca. Confira e envie novamente.");
    }
    if (SEGURANCA_ENVIO_ATIVA && !captchaToken) {
      return mostrarPopup("Conclua a verificação contra robôs");
    }
    iniciouEnvio = true;
    botaoEnviar.textContent = "Enviando...";
    if (SEGURANCA_ENVIO_ATIVA) {
      await enviarFormularioSeguro(
        novaSubmissao,
        campoArmadilha
      );
    } else {
      await enviarFormularioAtual(novaSubmissao);
    }

    limparFormulario();
    mostrarPopup("Planta enviada para aprovação!");
    if (botaoEnviar) {
      botaoEnviar.textContent = "Enviado ✓";
      botaoEnviar.classList.add("enviado");
      window.setTimeout(() => {
        botaoEnviar.classList.remove("enviado");
        botaoEnviar.textContent = "Enviar para revisão";
      }, 2400);
    }

  } catch (erro) {
    console.error("Erro ao enviar formulário:", erro);
    mostrarPopup(
      erro.message || "Não foi possível enviar a planta. Tente novamente."
    );

  } finally {
    if (botaoEnviar) {
      botaoEnviar.disabled = false;
      if (!botaoEnviar.classList.contains("enviado")) {
        botaoEnviar.textContent = "Enviar para revisão";
      }
    }

    if (iniciouEnvio && SEGURANCA_ENVIO_ATIVA) {
      reiniciarTurnstile();
    }
  }
}


async function enviarFormularioAtual(novaSubmissao) {
  const { error } = await supabaseClient
    .from("submissoes")
    .insert([{
      ...novaSubmissao,
      descricao: novaSubmissao.descricao || null,
      status: "pendente",
    }]);

  if (error) {
    throw new Error("Erro ao enviar. Tente novamente.");
  }
}


async function enviarFormularioSeguro(novaSubmissao, campoArmadilha) {
  const { data, error } = await supabaseClient.functions.invoke(
    "enviar-submissao",
    {
      body: {
        ...novaSubmissao,
        descricao: novaSubmissao.descricao || null,
        captcha_token: captchaToken,
        campo_armadilha: campoArmadilha,
        tempo_preenchimento_ms: Date.now() - inicioPreenchimento,
      },
    }
  );

  if (error) {
    let mensagem = "O envio foi recusado pela proteção de segurança.";

    try {
      const detalhes = await error.context?.json();
      mensagem = detalhes?.mensagem || mensagem;
    } catch (_) {
      // Mantém a mensagem genérica quando a resposta não contém JSON.
    }

    throw new Error(mensagem);
  }

  if (!data || data.sucesso !== true) {
    throw new Error(data?.mensagem || "Não foi possível enviar a planta.");
  }
}


// -----------------------------------------
// LIMPEZA DO FORMULÁRIO
// -----------------------------------------

function limparFormulario() {
  document.getElementById("nomePlanta").value = "";
  if (typeof sugerirNomeCadastro === "function") sugerirNomeCadastro();
  document.getElementById("enderecoPlanta").value = "";
  document.getElementById("descricaoPlanta").value = "";
  document.getElementById("siteContato").value = "";
  document.getElementById("formulario").style.display = "none";

  atualizarStatusSeguranca("");
  inicioPreenchimento = Date.now();
  limparLocalCadastro();
}
