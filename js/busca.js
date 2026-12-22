// =========================================
//  HERBÁRIO COLETIVO — Buscas e Autocomplete
// =========================================

const ATRASO_AUTOCOMPLETE = 350;
let plantasCatalogoAtual = [];

let temporizadorEndereco = null;
let controladorEndereco = null;
let temporizadorPlanta = null;
let sequenciaAutocompletePlanta = 0;

// Ocultar apenas os pontos antigos sem confirmação, preservando novas aprovações.
const PONTOS_NAO_CONFIRMADOS = new Map([
  ["camelia", 2],
  ["camélia", 2],
  ["melissa", 3],
  ["rosa vermelha", 5],
]);

// Mantém a apresentação consistente enquanto registros antigos do catálogo
// ainda estão sendo completados no banco.
const NOMES_CIENTIFICOS_CONHECIDOS = {
  peregun: "Dracaena fragrans",
  "cana-do-brejo": "Costus spicatus",
  "folha da fortuna": "Bryophyllum pinnatum",
};


// -----------------------------------------
// UTILITÁRIOS DE INTERFACE SEGURA
// -----------------------------------------

function limparSugestoes(elemento) {
  elemento.replaceChildren();
}

function aplicarOndaNoTexto(elemento, texto) {
  if (!elemento) return;
  elemento.replaceChildren();
  elemento.setAttribute("aria-label", texto);
  [...texto].forEach((caractere, indice) => {
    const letra = document.createElement("span");
    letra.className = "texto-onda-letra";
    letra.setAttribute("aria-hidden", "true");
    letra.textContent = caractere === " " ? "\u00a0" : caractere;
    letra.style.setProperty("--atraso-onda", `${indice * 80}ms`);
    elemento.appendChild(letra);
  });
}

function nomeCientificoDaPlanta(planta) {
  if (planta?.nome_cientifico) return planta.nome_cientifico;
  const chave = String(planta?.nome || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  return NOMES_CIENTIFICOS_CONHECIDOS[chave] || "";
}

function chavePlanta(planta) {
  return String(planta?.nome || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

function nomePopularDaPlanta(planta) {
  if (chavePlanta(planta) === "peregun") return "Pau d'água, Dracena";
  return planta?.nome || "";
}

function nomeTradicionalDaPlanta(planta) {
  if (chavePlanta(planta) === "peregun") return "Peregun";
  return planta?.nome_tradicional || "";
}


function adicionarSugestao(elemento, texto, aoSelecionar) {
  const botao = document.createElement("button");

  botao.type = "button";
  botao.className = "sugestao-item";
  botao.textContent = texto;
  botao.addEventListener("click", aoSelecionar);

  elemento.appendChild(botao);
}


function adicionarTextoPopup(conteiner, texto, classe = "") {
  if (!texto) {
    return;
  }

  const linha = document.createElement("div");

  linha.textContent = normalizarInicioDescricao(texto);

  if (classe) {
    linha.className = classe;
  }

  conteiner.appendChild(linha);
}

// Mantém as descrições legíveis mesmo quando algum registro antigo foi
// salvo começando com letra minúscula. Não altera nomes próprios nem o texto
// no banco; apenas garante uma apresentação consistente na interface.
function normalizarInicioDescricao(texto) {
  if (typeof texto !== "string" || !texto.trim()) return texto;
  const inicio = texto.search(/[A-Za-zÀ-ÖØ-öø-ÿ]/);
  if (inicio < 0) return texto;
  return texto.slice(0, inicio) + texto.charAt(inicio).toLocaleUpperCase("pt-BR") + texto.slice(inicio + 1);
}

function normalizarDescricao(texto, referencias = []) {
  let normalizado = normalizarInicioDescricao(texto);
  if (typeof normalizado === "string") {
    const listaReferencias = Array.isArray(referencias) ? referencias : [referencias];
    const nomesCabecalho = [...listaReferencias, "Pau d'água", "Pau d’água", "Dracena", "Pau d'água-dracena", "Pau d’água-dracena"]
      .filter(Boolean)
      .sort((a, b) => String(b).length - String(a).length)
      .map((nome) => String(nome).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
      .join("|");
    if (nomesCabecalho) {
      normalizado = normalizado.replace(new RegExp(`^\\s*(?:${nomesCabecalho})\\s*(?:[:;,\\-–—]+\\s*|\\s+)`, "i"), "");
    }
  }
  if (typeof normalizado !== "string" || !normalizado.trim()) return normalizado;
  return /[.!?…]$/.test(normalizado.trim()) ? normalizado : `${normalizado.trim()}.`;
}

function ocorrenciasConfirmadas(planta) {
  const antigo = PONTOS_NAO_CONFIRMADOS.get(
    String(planta?.nome || "").trim().toLocaleLowerCase("pt-BR")
  );
  return (planta.ocorrencias || []).filter(ponto => Number(ponto.id) !== antigo);
}

function formatarNomeTradicional(nome) {
  if (!nome) return "";
  const texto = String(nome).trim();
  const quantidadeLetras = texto.replace(/[^A-Za-zÀ-ÖØ-öø-ÿ]/g, "").length;
  return quantidadeLetras <= 5 && !/^ew[éeèêë]/i.test(texto) ? `Ewé ${texto}` : texto;
}

function distanciaEntreCoordenadas(a, b) {
  const raio = 6371;
  const rad = (valor) => (valor * Math.PI) / 180;
  const dLat = rad(b[0] - a[0]);
  const dLng = rad(b[1] - a[1]);
  const parte = Math.sin(dLat / 2) ** 2
    + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLng / 2) ** 2;
  return 2 * raio * Math.atan2(Math.sqrt(parte), Math.sqrt(1 - parte));
}

function ordenarPorProximidade(resultados) {
  if (!navigator.geolocation || !resultados.length) return Promise.resolve(resultados);
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (posicao) => {
        const origem = [posicao.coords.latitude, posicao.coords.longitude];
        const ordenados = resultados
          .map((resultado) => ({
            ...resultado,
            distanciaKm: distanciaEntreCoordenadas(origem, [resultado.ocorrencia.latitude, resultado.ocorrencia.longitude]),
          }))
          .sort((a, b) => a.distanciaKm - b.distanciaKm);
        resolve(ordenados);
      },
      () => resolve(resultados),
      { enableHighAccuracy: false, timeout: 7000, maximumAge: 300000 }
    );
  });
}


function criarConteudoPopup(planta, ocorrencia) {
  const conteiner = document.createElement("div");
  const titulo = document.createElement("strong");

  titulo.textContent = nomePopularDaPlanta(planta);
  conteiner.appendChild(titulo);

  adicionarTextoPopup(
    conteiner,
    formatarNomeTradicional(nomeTradicionalDaPlanta(planta)),
    "resultado-mapa-tradicional"
  );

  adicionarTextoPopup(
    conteiner,
    nomeCientificoDaPlanta(planta),
    "popup-nome-cientifico"
  );

  adicionarTextoPopup(conteiner, ocorrencia.endereco);
  adicionarTextoPopup(conteiner, normalizarDescricao(planta.descricao, [planta.nome, nomePopularDaPlanta(planta), nomeTradicionalDaPlanta(planta), nomeCientificoDaPlanta(planta)]));

  if (planta.usos) {
    adicionarTextoPopup(conteiner, `Usos: ${planta.usos}`);
  }

  return conteiner;
}


function atualizarPainelResultados(mensagem) {
  const lista = document.getElementById("listaResultadosMapa");
  const painel = document.querySelector(".painel-resultados");
  painel?.classList.remove("tem-resultados", "erro-pesquisa", "buscando");
  const rotulo = document.querySelector(".painel-resultados-cabecalho .rotulo-tecnico");
  const estaBuscando = mensagem.startsWith("Buscando");
  if (estaBuscando) painel?.classList.add("buscando");
  if (rotulo) {
    if (estaBuscando) aplicarOndaNoTexto(rotulo, "Buscando...");
    else rotulo.textContent = "Resultados da pesquisa";
  }

  if (!lista) {
    return;
  }

  const texto = document.createElement("p");
  texto.className = "painel-vazio";
  texto.textContent = mensagem;
  lista.replaceChildren(texto);
}

function marcarErroPesquisa(mensagem) {
  const painel = document.querySelector(".painel-resultados");
  const lista = document.getElementById("listaResultadosMapa");
  if (!painel || !lista) return;
  painel.classList.remove("tem-resultados", "buscando");
  painel.classList.add("erro-pesquisa");
  const rotulo = painel.querySelector(".painel-resultados-cabecalho .rotulo-tecnico");
  if (rotulo) {
    rotulo.textContent = mensagem.startsWith("Registro encontrado")
      ? "Sem localização"
      : "Nenhum registro encontrado";
  }
  const texto = document.createElement("p");
  texto.className = "painel-vazio mensagem-erro-pesquisa";
  texto.textContent = mensagem;
  lista.replaceChildren(texto);
}


function mostrarResultadosNoPainel(resultados) {
  const lista = document.getElementById("listaResultadosMapa");
  const painel = document.querySelector(".painel-resultados");

  if (!lista) {
    return;
  }

  lista.replaceChildren();
  painel?.classList.remove("buscando", "erro-pesquisa");
  painel?.classList.add("tem-resultados");
  const rotulo = painel?.querySelector(".painel-resultados-cabecalho .rotulo-tecnico");
  if (rotulo) rotulo.textContent = "Resultados encontrados";

  resultados.forEach(({ planta, ocorrencia, marcador, distanciaKm }) => {
    const item = document.createElement("button");
    item.type = "button";
    item.className = "resultado-mapa-item";

    const topo = document.createElement("span");
    topo.className = "resultado-mapa-topo";

    const nome = document.createElement("strong");
    nome.textContent = nomePopularDaPlanta(planta);

    const seta = document.createElement("span");
    seta.setAttribute("aria-hidden", "true");
    seta.textContent = "↗";

    topo.append(nome, seta);
    item.appendChild(topo);

    if (nomeTradicionalDaPlanta(planta)) {
      const tradicional = document.createElement("span");
      tradicional.className = "resultado-mapa-tradicional";
      tradicional.textContent = formatarNomeTradicional(nomeTradicionalDaPlanta(planta));
      item.appendChild(tradicional);
    }

    const nomeCientifico = nomeCientificoDaPlanta(planta);
    if (nomeCientifico) {
      const cientifico = document.createElement("em");
      cientifico.textContent = nomeCientifico;
      item.appendChild(cientifico);
    }

    if (planta.descricao) {
      const descricao = document.createElement("span");
      descricao.className = "resultado-mapa-descricao";
      descricao.textContent = normalizarDescricao(planta.descricao, [planta.nome, nomePopularDaPlanta(planta), nomeTradicionalDaPlanta(planta), nomeCientificoDaPlanta(planta)]);
      item.appendChild(descricao);
    }

    const endereco = document.createElement("span");
    endereco.className = "resultado-mapa-endereco";
    endereco.textContent = ocorrencia.endereco || "Localização registrada";
    item.appendChild(endereco);

    if (Number.isFinite(distanciaKm)) {
      const distancia = document.createElement("small");
      distancia.className = "resultado-mapa-distancia";
      distancia.textContent = `${distanciaKm < 1 ? Math.round(distanciaKm * 1000) + " m" : distanciaKm.toFixed(1) + " km"} de você`;
      item.appendChild(distancia);
    }

    item.addEventListener("click", () => {
      map.setView([ocorrencia.latitude, ocorrencia.longitude], MAPA_ZOOM_PLANTA);
      marcador.openPopup();
    });

    lista.appendChild(item);
  });
}


function mostrarEnderecoNoPainel(nome) {
  const lista = document.getElementById("listaResultadosMapa");

  if (!lista) {
    return;
  }

  document.querySelector(".painel-resultados")?.classList.add("tem-resultados");

  const item = document.createElement("div");
  item.className = "resultado-endereco";

  const rotulo = document.createElement("span");
  rotulo.textContent = "Local selecionado";

  const endereco = document.createElement("strong");
  endereco.textContent = nome;

  const ajuda = document.createElement("p");
  ajuda.textContent = "O marcador pode ser arrastado para ajustar o ponto exato.";

  item.append(rotulo, endereco, ajuda);
  lista.replaceChildren(item);
}


function criarCardCatalogo(planta) {
  const card = document.createElement("article");
  card.className = "card-planta";
  if (planta.id != null) card.dataset.plantaId = String(planta.id);

  const titulo = document.createElement("h3");
  titulo.textContent = nomePopularDaPlanta(planta);
  card.appendChild(titulo);

  adicionarTextoPopup(card, formatarNomeTradicional(nomeTradicionalDaPlanta(planta)), "card-nome-tradicional");
  adicionarTextoPopup(card, nomeCientificoDaPlanta(planta), "card-nome-cientifico");
  adicionarTextoPopup(card, normalizarDescricao(planta.descricao, [planta.nome, nomePopularDaPlanta(planta), nomeTradicionalDaPlanta(planta), nomeCientificoDaPlanta(planta)]), "card-descricao");

  if (!planta.descricao) {
    const pendente = document.createElement("p");
    pendente.className = "card-descricao card-descricao-pendente";
    pendente.textContent = "Descrição ainda não adicionada.";
    card.appendChild(pendente);
  }

  if (planta.usos) {
    adicionarTextoPopup(card, `Usos: ${planta.usos}`, "card-usos");
  }

  const quantidade = ocorrenciasConfirmadas(planta).length;
  const ocorrencias = document.createElement("p");
  ocorrencias.className = "card-ocorrencias";
  ocorrencias.textContent = `${quantidade} ${quantidade === 1 ? "localização" : "localizações"} no mapa`;
  card.appendChild(ocorrencias);

  if (quantidade > 0) {
    const botao = document.createElement("button");
    botao.type = "button";
    botao.className = "botao-secundario card-ver-mapa";
    botao.textContent = "Ver no mapa";
    botao.addEventListener("click", () => {
      document.getElementById("buscaPlanta").value = planta.nome;
      buscarPlanta();
      const pontoBusca = document.querySelector(".barra-buscas") || document.querySelector(".painel-resultados");
      if (pontoBusca) {
        if (history.state?.catalogoHerbario) {
          // O mapa ocupa a etapa do catálogo, sem deixar uma janela sobre ele.
          ocultarCatalogo();
          history.replaceState(null, "", "#explorar");
        } else {
          history.pushState(null, "", "#explorar");
        }
        // No celular, começa pela busca para manter mapa e painel no mesmo
        // enquadramento, sem deixar o catálogo entrar antes do resultado.
        const topoBusca = pontoBusca.getBoundingClientRect().top + window.scrollY;
        window.scrollTo({ top: Math.max(0, topoBusca - 8), behavior: "smooth" });
        // O Leaflet precisa recalcular o tamanho depois que a seção entra na tela.
        window.setTimeout(() => map.invalidateSize({ animate: false }), 450);
      }
    });
    card.appendChild(botao);
  } else {
    const semLocalizacao = document.createElement("p");
    semLocalizacao.className = "card-sem-localizacao";
    semLocalizacao.textContent = "Ainda sem localização no mapa";
    card.appendChild(semLocalizacao);
  }

  const detalhes = document.createElement("button");
  detalhes.type = "button";
  detalhes.className = "botao-link-card";
  detalhes.textContent = "Ver detalhes";
  detalhes.addEventListener("click", () => abrirCatalogoCompleto(planta.id));
  card.appendChild(detalhes);

  return card;
}


async function carregarCatalogo() {
  const lista = document.getElementById("listaCatalogo");
  lista.replaceChildren();

  const carregando = document.createElement("p");
  carregando.className = "catalogo-status";
  carregando.textContent = "Carregando plantas...";
  lista.appendChild(carregando);

  let { data, error } = await supabaseClient
    .from("plantas_catalogo")
    .select("id,nome,nome_tradicional,nome_cientifico,descricao,usos,ocorrencias(id)")
    .order("nome")
    .limit(200);

  // Compatibilidade durante a transição: a coluna tradicional pode ainda
  // não existir no banco remoto. O catálogo continua funcionando sem ela.
  if (error && /nome_tradicional|column/i.test(error.message || "")) {
    ({ data, error } = await supabaseClient
      .from("plantas_catalogo")
      .select("id,nome,nome_cientifico,descricao,usos,ocorrencias(id)")
      .order("nome")
      .limit(200));
  }

  lista.replaceChildren();

  if (error) {
    console.error("Erro ao carregar catálogo:", error);
    const mensagem = document.createElement("p");
    mensagem.className = "catalogo-status";
    mensagem.textContent = "Não foi possível carregar o catálogo agora.";
    lista.appendChild(mensagem);
    return;
  }

  if (!data || data.length === 0) {
    const vazio = document.createElement("p");
    vazio.className = "catalogo-status";
    vazio.textContent = "Ainda não há plantas cadastradas.";
    lista.appendChild(vazio);
    return;
  }

  plantasCatalogoAtual = data;
  sugerirNomeCadastro();
  data.slice(0, 3).forEach((planta) => lista.appendChild(criarCardCatalogo(planta)));
  const botaoTodas = document.getElementById("botaoVerTodasPlantas");
  if (botaoTodas) botaoTodas.hidden = false;
  if (history.state?.catalogoHerbario) abrirCatalogoCompleto(history.state.plantaId);
}

// Mostra as ocorrências existentes assim que o mapa abre.
async function carregarMarcadoresIniciais() {
  try {
    let { data, error } = await supabaseClient
      .from("plantas_catalogo")
      .select("nome,nome_cientifico,descricao,usos,ocorrencias(id,endereco,latitude,longitude)")
      .limit(200);
    if (error) { console.error("Erro ao carregar marcadores iniciais:", error); return; }
    (data || []).forEach((planta) => {
      ocorrenciasConfirmadas(planta).forEach((ocorrencia) => {
        if (ocorrencia.latitude == null || ocorrencia.longitude == null) return;
        adicionarMarcadorResultado(ocorrencia.latitude, ocorrencia.longitude, criarConteudoPopup(planta, ocorrencia));
      });
    });
  } catch (erro) {
    console.error("Erro inesperado ao carregar marcadores iniciais:", erro);
  }
}

let origemCatalogo = null;

function abrirCatalogoCompleto(focoId = null) {
  const modal = document.getElementById("catalogoModal");
  const lista = document.getElementById("listaCatalogoCompleta");
  if (!modal || !lista) return;
  const filtro = document.getElementById("filtroLocalizacaoCatalogo");
  const verDetalhes = typeof focoId === "number" || typeof focoId === "string";
  // Uma só etapa para a janela inteira, mesmo ao consultar vários cartões.
  if (modal.hidden) {
    if (!history.state?.catalogoHerbario) {
      history.pushState({ catalogoHerbario: true, plantaId: verDetalhes ? focoId : null }, "");
    }
    origemCatalogo = { elemento: document.activeElement, topo: window.scrollY };
  }
  if (filtro && verDetalhes) filtro.value = "todas";
  renderizarCatalogoFiltrado();
  modal.hidden = false;
  document.body.classList.add("catalogo-modal-aberto");
  if (verDetalhes) {
    const card = lista.querySelector(`[data-planta-id="${focoId}"]`);
    if (card) {
      card.tabIndex = -1;
      card.focus({ preventScroll: true });
      card.scrollIntoView({ block: "start", behavior: "instant" });
      return;
    }
  }
  modal.querySelector(".catalogo-modal-conteudo").scrollTop = 0;
  document.getElementById("botaoFecharCatalogo")?.focus({ preventScroll: true });
}

function renderizarCatalogoFiltrado() {
  const lista = document.getElementById("listaCatalogoCompleta");
  if (!lista) return;
  const filtro = document.getElementById("filtroLocalizacaoCatalogo")?.value || "todas";
  const plantas = plantasCatalogoAtual.filter((planta) => {
    const temLocalizacao = ocorrenciasConfirmadas(planta).length > 0;
    return filtro === "com" ? temLocalizacao : filtro === "sem" ? !temLocalizacao : true;
  });
  lista.replaceChildren();
  if (!plantas.length) {
    const vazio = document.createElement("p");
    vazio.className = "catalogo-status";
    vazio.textContent = filtro === "com" ? "Nenhuma planta com localização cadastrada." : "Nenhuma planta sem localização cadastrada.";
    lista.appendChild(vazio);
    return;
  }
  plantas.forEach((planta) => lista.appendChild(criarCardCatalogo(planta)));
}

function ocultarCatalogo() {
  const modal = document.getElementById("catalogoModal");
  if (!modal || modal.hidden) return;
  modal.hidden = true;
  document.body.classList.remove("catalogo-modal-aberto");
  if (origemCatalogo) {
    origemCatalogo.elemento?.focus({ preventScroll: true });
    window.scrollTo({ top: origemCatalogo.topo, behavior: "instant" });
    origemCatalogo = null;
  }
}

function fecharCatalogoCompleto() {
  if (document.getElementById("catalogoModal").hidden) return;
  if (history.state?.catalogoHerbario) history.back();
  else ocultarCatalogo();
}

window.addEventListener("popstate", (evento) => {
  if (evento.state?.catalogoHerbario) abrirCatalogoCompleto(evento.state.plantaId);
  else ocultarCatalogo();
});

// -----------------------------------------
// BUSCA DE PLANTA
// -----------------------------------------

async function buscarPlanta() {
  const nome = document.getElementById("buscaPlanta").value.trim();

  // A busca confirma o texto atual; o menu de autocomplete não deve
  // continuar cobrindo o mapa enquanto os resultados são exibidos.
  clearTimeout(temporizadorPlanta);
  sequenciaAutocompletePlanta += 1;
  limparSugestoes(document.getElementById("sugestoesPlanta"));

  if (!nome) {
    mostrarPopup("Digite o nome da planta");
    return;
  }

  limparMarcadoresResultados();
  atualizarPainelResultados("Buscando espécies e localizações...");

  try {
    const { data, error } = await supabaseClient
      .from("plantas_catalogo")
      .select(`
        id,
        nome,
        nome_tradicional,
        nome_cientifico,
        descricao,
        usos,
        imagem_url,
        ocorrencias (
          id,
          endereco,
          latitude,
          longitude
        )
      `)
      .or(`nome.ilike.%${nome}%,nome_tradicional.ilike.%${nome}%,nome_cientifico.ilike.%${nome}%`)
      .limit(50);

    if (error && /nome_tradicional|column/i.test(error.message || "")) {
      ({ data, error } = await supabaseClient
        .from("plantas_catalogo")
        .select(`
          id, nome, nome_cientifico, descricao, usos, imagem_url,
          ocorrencias (id, endereco, latitude, longitude)
        `)
        .ilike("nome", `%${nome}%`)
        .limit(50));
    }

    if (error) {
      console.error("Erro ao buscar planta:", error);
      marcarErroPesquisa("Não foi possível concluir a busca agora.");
      return;
    }

    if (!data || data.length === 0) {
      marcarErroPesquisa("Nenhum registro encontrado.");
      return;
    }

    const limites = [];
    const resultadosPainel = [];

    data.forEach((planta) => {
      ocorrenciasConfirmadas(planta).forEach((ocorrencia) => {
        if (
          ocorrencia.latitude == null ||
          ocorrencia.longitude == null
        ) {
          return;
        }

        const marcador = adicionarMarcadorResultado(
          ocorrencia.latitude,
          ocorrencia.longitude,
          criarConteudoPopup(planta, ocorrencia)
        );

        resultadosPainel.push({ planta, ocorrencia, marcador });

        limites.push([
          ocorrencia.latitude,
          ocorrencia.longitude,
        ]);
      });
    });

    if (limites.length === 0) {
      marcarErroPesquisa("Registro encontrado, mas sem localização no mapa.");
      return;
    }

    const resultadosOrdenados = await ordenarPorProximidade(resultadosPainel);
    if (limites.length === 1) {
      map.setView(limites[0], MAPA_ZOOM_PLANTA);
    } else {
      map.fitBounds(limites, {
        padding: [40, 40],
        maxZoom: MAPA_ZOOM_PLANTA,
      });
    }
    window.setTimeout(() => map.invalidateSize({ animate: false }), 120);

    mostrarResultadosNoPainel(resultadosOrdenados);

  } catch (erro) {
    console.error("Erro inesperado ao buscar planta:", erro);
    marcarErroPesquisa("Não foi possível concluir a busca agora.");
  }
}


// -----------------------------------------
// AUTOCOMPLETE DE ENDEREÇO
// -----------------------------------------

document
  .getElementById("endereco")
  .addEventListener("input", function () {
    const valor = this.value.trim();
    const sugestoes = document.getElementById("sugestoes");

    clearTimeout(temporizadorEndereco);

    if (controladorEndereco) {
      controladorEndereco.abort();
    }

    if (valor.length < 3) {
      limparSugestoes(sugestoes);
      return;
    }

    temporizadorEndereco = setTimeout(
      () => buscarSugestoesEndereco(valor),
      ATRASO_AUTOCOMPLETE
    );
  });


async function buscarSugestoesEndereco(valor) {
  const sugestoes = document.getElementById("sugestoes");

  controladorEndereco = new AbortController();

  try {
    const resposta = await fetch(
      "https://photon.komoot.io/api/?q=" +
        encodeURIComponent(
          valor + ", Três Lagoas, Mato Grosso do Sul, Brasil"
        ),
      {
        signal: controladorEndereco.signal,
      }
    );

    if (!resposta.ok) {
      throw new Error("Erro ao buscar sugestões");
    }

    const data = await resposta.json();

    limparSugestoes(sugestoes);

    data.features.slice(0, 5).forEach((item) => {
      const propriedades = item.properties;
      const nomePrincipal =
        propriedades.name ||
        propriedades.street ||
        propriedades.city ||
        "Endereço";

      const partes = [
        nomePrincipal,
        propriedades.city,
        propriedades.state,
      ].filter((parte, indice, lista) =>
        parte && lista.indexOf(parte) === indice
      );

      const nomeCompleto = partes.join(", ");
      const [lng, lat] = item.geometry.coordinates;

      adicionarSugestao(sugestoes, nomeCompleto, () => {
        selecionarEndereco(nomeCompleto, lat, lng);
      });
    });

  } catch (erro) {
    if (erro.name === "AbortError") {
      return;
    }

    console.error("Erro no autocomplete de endereço:", erro);
    limparSugestoes(sugestoes);
  }
}


function selecionarEndereco(nome, lat, lng) {
  limparLocalCadastro();
  document.getElementById("endereco").value = nome;
  document.getElementById("enderecoPlanta").value = nome;
  limparSugestoes(document.getElementById("sugestoes"));

  map.setView([lat, lng], MAPA_ZOOM_BUSCA);
  posicionarMarcador(lat, lng);
  mostrarEnderecoNoPainel(nome);
}


// -----------------------------------------
// AUTOCOMPLETE DE PLANTA
// -----------------------------------------

document
  .getElementById("buscaPlanta")
  .addEventListener("input", function () {
    const valor = this.value.trim();
    const sugestoes = document.getElementById("sugestoesPlanta");

    clearTimeout(temporizadorPlanta);
    sequenciaAutocompletePlanta += 1;

    if (valor.length < 2) {
      limparSugestoes(sugestoes);
      return;
    }

    const sequenciaAtual = sequenciaAutocompletePlanta;

    temporizadorPlanta = setTimeout(
      () => buscarSugestoesPlanta(valor, sequenciaAtual),
      ATRASO_AUTOCOMPLETE
    );
  });


async function buscarSugestoesPlanta(valor, sequenciaAtual) {
  const sugestoes = document.getElementById("sugestoesPlanta");

  try {
    const { data, error } = await supabaseClient
      .from("plantas_catalogo")
      .select("nome,nome_tradicional,nome_cientifico")
      .or(`nome.ilike.%${valor}%,nome_tradicional.ilike.%${valor}%,nome_cientifico.ilike.%${valor}%`)
      .limit(10);

    if (sequenciaAtual !== sequenciaAutocompletePlanta) {
      return;
    }

    if (error) {
      console.error("Erro no autocomplete de planta:", error);
      limparSugestoes(sugestoes);
      return;
    }

    limparSugestoes(sugestoes);

    (data || []).slice(0, 5).forEach((planta) => {
      const nomes = [nomePopularDaPlanta(planta), nomeTradicionalDaPlanta(planta), nomeCientificoDaPlanta(planta)].filter(Boolean);
      const texto = nomes.join(" — ");

      adicionarSugestao(sugestoes, texto, () => {
        selecionarPlanta(planta.nome);
      });
    });

  } catch (erro) {
    console.error("Erro inesperado no autocomplete:", erro);
    limparSugestoes(sugestoes);
  }
}


function selecionarPlanta(nome) {
  document.getElementById("buscaPlanta").value = nome;
  limparSugestoes(document.getElementById("sugestoesPlanta"));

  buscarPlanta();
}

document.getElementById("filtroLocalizacaoCatalogo")?.addEventListener("change", renderizarCatalogoFiltrado);

// No cadastro, escolher uma sugestão conserva o nome usado na aprovação.
const campoNomeCadastro = document.getElementById("nomePlanta");
const statusNomeCadastro = document.getElementById("statusNomePlanta");
const opcoesNomeCadastro = document.getElementById("opcoesNomePlanta");

function nomeParecido(a, b) {
  if (a.length < 5 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return a.slice(i + Number(a.length >= b.length)) === b.slice(i + Number(b.length >= a.length));
}

function sugerirNomeCadastro() {
  opcoesNomeCadastro.replaceChildren();
  statusNomeCadastro.textContent = "";
  const termo = chavePlanta({ nome: campoNomeCadastro.value }).replace(/\s+/g, " ");
  if (termo.length < 2 || !plantasCatalogoAtual.length) return;

  const sugestoes = [];
  for (const planta of plantasCatalogoAtual) {
    const nomes = [...new Set([planta.nome, nomePopularDaPlanta(planta),
      nomeTradicionalDaPlanta(planta), nomeCientificoDaPlanta(planta)].filter(Boolean))];
    const chaves = nomes.map(nome => chavePlanta({ nome }).replace(/\s+/g, " "));
    if (chaves[0] === termo) {
      statusNomeCadastro.textContent = "Planta já cadastrada. Você pode indicar uma nova localização.";
      return;
    }
    const ordem = Math.min(...chaves.map(nome => nome === termo ? 0 :
      nome.startsWith(termo) ? 1 : nome.includes(termo) ? 2 : nomeParecido(termo, nome) ? 3 : 4));
    if (ordem < 4) sugestoes.push({ nomes, ordem });
  }
  if (!sugestoes.length) return;
  sugestoes.sort((a, b) => a.ordem - b.ordem);
  statusNomeCadastro.textContent = "É uma destas plantas? Se for, escolha o nome do catálogo.";
  for (const { nomes } of sugestoes.slice(0, 5)) {
    const botao = document.createElement("button");
    botao.type = "button";
    botao.textContent = nomes[0];
    if (nomes.length > 1) {
      const complemento = document.createElement("small");
      complemento.textContent = nomes.slice(1).join(" · ");
      botao.appendChild(complemento);
    }
    botao.addEventListener("click", () => {
      campoNomeCadastro.value = nomes[0];
      sugerirNomeCadastro();
      document.getElementById("enderecoPlanta").focus();
    });
    opcoesNomeCadastro.appendChild(botao);
  }
}

campoNomeCadastro.addEventListener("input", sugerirNomeCadastro);
campoNomeCadastro.parentElement.addEventListener("keydown", evento => {
  if (evento.key !== "Escape" || !opcoesNomeCadastro.childElementCount) return;
  opcoesNomeCadastro.replaceChildren();
  statusNomeCadastro.textContent = "";
  campoNomeCadastro.focus();
});
