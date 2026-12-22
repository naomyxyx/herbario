// A busca do cadastro é independente da busca de lugares do mapa principal.
const campoEnderecoPlanta = document.getElementById("enderecoPlanta");
const statusEnderecoPlanta = document.getElementById("statusEnderecoPlanta");
const areaAjuste = document.getElementById("mapaEnderecoPlanta");
const confirmarCentro = document.getElementById("confirmarCentro");
let mapaAjuste;
let consultaEndereco;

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
  consultaEndereco?.abort();
  consultaEndereco = null;
  fecharAjuste();
  statusEnderecoPlanta.textContent = "";
  posicaoSelecionada = null;
  if (marcadorSelecao) map.removeLayer(marcadorSelecao);
  marcadorSelecao = null;
}

campoEnderecoPlanta.addEventListener("input", limparLocalCadastro);

function mostrarAjuste(pontos) {
  areaAjuste.hidden = false;
  confirmarCentro.hidden = false;
  if (!mapaAjuste) {
    mapaAjuste = L.map(areaAjuste, { scrollWheelZoom: false });
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "© OpenStreetMap contributors",
    }).addTo(mapaAjuste);
    mapaAjuste.on("click", evento => escolher(evento.latlng));
    confirmarCentro.addEventListener("click", () => escolher(mapaAjuste.getCenter()));
  }
  mapaAjuste.invalidateSize();
  mapaAjuste.fitBounds(pontos, { maxZoom: 17, padding: [18, 18], animate: false });
  statusEnderecoPlanta.textContent = "Encontrei a rua, mas não consegui confirmar o número. Toque no local da planta ou ajuste o mapa e confirme o centro.";
  statusEnderecoPlanta.focus();

  function escolher({ lat, lng }) {
    posicionarMarcador(lat, lng);
    fecharAjuste();
    statusEnderecoPlanta.textContent = "Ponto escolhido. Agora você pode enviar para revisão.";
    statusEnderecoPlanta.focus();
  }
}

async function localizarCadastro(texto) {
  if (posicaoSelecionada) return posicaoSelecionada;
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
      posicionarMarcador(exato.lat, exato.lng);
      statusEnderecoPlanta.textContent = "Rua e número encontrados em Três Lagoas.";
      return exato;
    }
    if (proximos.length) {
      mostrarAjuste(proximos);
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
  statusEnderecoPlanta.focus();
  return null;
}
