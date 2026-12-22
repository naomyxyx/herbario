// A busca do cadastro é independente da busca de lugares do mapa principal.
const campoEnderecoPlanta = document.getElementById("enderecoPlanta");
const statusEnderecoPlanta = document.getElementById("statusEnderecoPlanta");
const areaAjuste = document.getElementById("mapaEnderecoPlanta");
const confirmarCentro = document.getElementById("confirmarCentro");
let mapaAjuste;
let consultaEndereco;
let esperaPrevia;
let marcadorPrevia;

function chaveLocal(texto = "") {
  return String(texto).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
    .replace(/[.,-]/g, " ").trim().replace(/\s+/g, " ")
    .replace(/^av /, "avenida ").replace(/^r /, "rua ");
}

function interpretarEndereco(texto) {
  const local = texto.trim().replace(/[, -]+tr[eê]s lagoas(?:[, -]+(?:ms|mato grosso do sul))?(?:[, -]+brasil)?$/i, "");
  const partes = local.match(/^(.+?)[,\s-]+(?:n(?:[º°.]|[uú]mero)?\s*)?(\d+[a-z]?)$/i);
  if (!partes) return null;
  const rua = chaveLocal(partes[1]);
  if (!rua || /^(rua|avenida|travessa|alameda|praca)$/.test(rua)) return null;
  return { rua, numero: partes[2].toLowerCase() };
}

function buscarPontosLocais(features, endereco) {
  const exatos = new Map();
  const proximos = [];
  for (const item of features) {
    const p = item.properties || {};
    const [lng, lat] = item.geometry?.coordinates || [];
    if (!Number.isFinite(lat) || !Number.isFinite(lng) ||
        chaveLocal(p.city || p.county) !== "tres lagoas" ||
        chaveLocal(p.state) !== "mato grosso do sul") continue;
    const rua = chaveLocal(p.street || p.name);
    if (rua !== endereco.rua && !rua.startsWith(endereco.rua + " ")) continue;
    const ponto = { lat, lng };
    proximos.push(ponto);
    if (rua === endereco.rua && chaveLocal(p.housenumber) === endereco.numero) {
      exatos.set([lat, lng].join(","), ponto);
    }
  }
  // Nunca considerar o primeiro trecho de uma rua como se fosse o imóvel.
  return { exato: exatos.size === 1 ? [...exatos.values()][0] : null, proximos };
}

function fecharAjuste() {
  areaAjuste.hidden = true;
  confirmarCentro.hidden = true;
}

function limparLocalCadastro() {
  clearTimeout(esperaPrevia);
  consultaEndereco?.abort();
  consultaEndereco = null;
  marcadorPrevia?.remove();
  marcadorPrevia = null;
  fecharAjuste();
  statusEnderecoPlanta.textContent = "";
  posicaoSelecionada = null;
  if (marcadorSelecao) map.removeLayer(marcadorSelecao);
  marcadorSelecao = null;
}

campoEnderecoPlanta.addEventListener("input", () => {
  limparLocalCadastro();
  const texto = campoEnderecoPlanta.value.trim();
  if (!interpretarEndereco(texto)) return;
  esperaPrevia = setTimeout(() => localizarCadastro(texto, true), 750);
});

function mostrarAjuste(pontos, exato = null) {
  areaAjuste.hidden = false;
  confirmarCentro.hidden = Boolean(exato);
  areaAjuste.classList.toggle("aguarda-ponto", !exato);
  if (!mapaAjuste) {
    mapaAjuste = L.map(areaAjuste, { scrollWheelZoom: false });
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "© OpenStreetMap contributors",
    }).addTo(mapaAjuste);
    mapaAjuste.on("click", evento => selecionarPontoPrevia(evento.latlng));
    confirmarCentro.addEventListener("click", () => selecionarPontoPrevia(mapaAjuste.getCenter()));
    mapaAjuste.on("moveend", atualizarCentroPrevia);
  }
  mapaAjuste.invalidateSize();
  if (exato) {
    mapaAjuste.setView(exato, 17, { animate: false });
    selecionarPontoPrevia(exato, true);
  } else {
    mapaAjuste.fitBounds(pontos, { maxZoom: 17, padding: [18, 18], animate: false });
    statusEnderecoPlanta.textContent = "Encontrei a rua, mas não o número exato. Toque no local da planta ou ajuste o mapa e confirme o centro.";
  }
}

function atualizarCentroPrevia() {
  const deslocado = !marcadorPrevia ||
    mapaAjuste.latLngToContainerPoint(marcadorPrevia.getLatLng())
      .distanceTo(mapaAjuste.getSize().divideBy(2)) > 8;
  confirmarCentro.hidden = !deslocado;
  areaAjuste.classList.toggle("aguarda-ponto", deslocado);
}

function selecionarPontoPrevia({ lat, lng }, automatico = false) {
  posicionarMarcador(lat, lng);
  if (!marcadorPrevia) {
    marcadorPrevia = L.marker([lat, lng], {
      draggable: true, icon: ICONE_PLANTA, alt: "Local da planta",
    }).addTo(mapaAjuste);
    marcadorPrevia.on("dragend", () => selecionarPontoPrevia(marcadorPrevia.getLatLng()));
  } else {
    marcadorPrevia.setLatLng([lat, lng]);
  }
  mapaAjuste.panTo([lat, lng], { animate: false });
  confirmarCentro.hidden = true;
  areaAjuste.classList.remove("aguarda-ponto");
  statusEnderecoPlanta.textContent = automatico
    ? "Confira o local. Se precisar, arraste o marcador ou toque no ponto correto."
    : "Ponto ajustado. Confira o local antes de enviar.";
}

async function localizarCadastro(texto, previa = false) {
  clearTimeout(esperaPrevia);
  if (posicaoSelecionada) return posicaoSelecionada;
  if (consultaEndereco) {
    if (!previa) statusEnderecoPlanta.focus();
    return null;
  }
  if (!areaAjuste.hidden) {
    statusEnderecoPlanta.focus();
    return null;
  }
  const endereco = interpretarEndereco(texto);
  if (!endereco) {
    statusEnderecoPlanta.textContent = "Digite a rua e o número, por exemplo, Rua Paranaíba, 260.";
    statusEnderecoPlanta.focus();
    return null;
  }
  const consulta = new AbortController();
  consultaEndereco = consulta;
  const limite = setTimeout(() => consulta.abort(), 10000);
  statusEnderecoPlanta.textContent = "Buscando o endereço em Três Lagoas…";
  try {
    const url = new URL("https://photon.komoot.io/api/");
    url.searchParams.set("q", endereco.rua + " " + endereco.numero + ", Três Lagoas, Mato Grosso do Sul, Brasil");
    url.searchParams.set("limit", "10");
    const resposta = await fetch(url, { signal: consulta.signal });
    if (!resposta.ok) throw new Error("Busca indisponível");
    const dados = await resposta.json();
    if (consulta !== consultaEndereco || campoEnderecoPlanta.value.trim() !== texto) return null;
    const { exato, proximos } = buscarPontosLocais(dados.features, endereco);
    if (exato) {
      mostrarAjuste([exato], exato);
      // Se o envio antecipou a prévia, deixar a pessoa conferir antes de enviar.
      if (!previa) statusEnderecoPlanta.focus();
      return null;
    }
    if (proximos.length) {
      mostrarAjuste(proximos);
      if (!previa) statusEnderecoPlanta.focus();
      return null;
    }
    statusEnderecoPlanta.textContent = "Não encontrei essa rua em Três Lagoas. Confira a grafia ou use a busca por lugar no mapa principal.";
  } catch {
    if (consulta !== consultaEndereco) return null;
    statusEnderecoPlanta.textContent = "A busca de endereços está indisponível. Tente novamente em instantes.";
  } finally {
    clearTimeout(limite);
    if (consultaEndereco === consulta) consultaEndereco = null;
  }
  if (!previa) statusEnderecoPlanta.focus();
  return null;
}
