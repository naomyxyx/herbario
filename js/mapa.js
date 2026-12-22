// =========================================
//  HERBÁRIO COLETIVO — Mapa (Leaflet)
// =========================================


// -----------------------------------------
// INICIALIZAÇÃO DO MAPA
// -----------------------------------------

const map = L.map("map").setView(
  [MAPA_LAT_INICIAL, MAPA_LNG_INICIAL],
  MAPA_ZOOM_INICIAL
);

L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
  attribution: "© OpenStreetMap contributors",
}).addTo(map);

// Ícone único da identidade do herbário para os pontos do mapa.
const ICONE_PLANTA = L.icon({
  iconUrl: "icone.png",
  iconSize: [34, 34],
  iconAnchor: [17, 17],
  popupAnchor: [0, -18],
});


// -----------------------------------------
// MARCADOR DE CADASTRO
// -----------------------------------------

let marcadorSelecao = null;
let posicaoSelecionada = null;


/**
 * Posiciona ou reposiciona o marcador usado
 * para selecionar onde uma planta foi encontrada.
 *
 * @param {number} lat
 * @param {number} lng
 */
function posicionarMarcador(lat, lng) {
  if (marcadorSelecao) {
    map.removeLayer(marcadorSelecao);
  }

  marcadorSelecao = L.marker([lat, lng], {
    draggable: true,
    icon: ICONE_PLANTA,
  }).addTo(map);

  posicaoSelecionada = { lat, lng };

  marcadorSelecao.on("dragend", function () {
    const posicao = marcadorSelecao.getLatLng();

    posicaoSelecionada = {
      lat: posicao.lat,
      lng: posicao.lng,
    };
    if (marcadorPrevia) {
      marcadorPrevia.setLatLng(posicao);
      mapaAjuste.panTo(posicao, { animate: false });
      statusEnderecoPlanta.textContent = "Ponto ajustado no mapa principal.";
    }
  });
}


// -----------------------------------------
// MARCADORES DE RESULTADOS
// -----------------------------------------

const marcadoresResultados = L.layerGroup().addTo(map);


/**
 * Remove todos os marcadores exibidos
 * como resultado de uma pesquisa.
 */
function limparMarcadoresResultados() {
  marcadoresResultados.clearLayers();
}


/**
 * Adiciona um marcador de resultado ao mapa.
 *
 * @param {number} lat
 * @param {number} lng
 * @param {string|HTMLElement} conteudoPopup
 */
function adicionarMarcadorResultado(lat, lng, conteudoPopup = "") {
  const marcadorResultado = L.marker([lat, lng], { icon: ICONE_PLANTA });

  if (conteudoPopup) {
    marcadorResultado.bindPopup(conteudoPopup);
  }

  marcadorResultado.addTo(marcadoresResultados);

  return marcadorResultado;
}


// -----------------------------------------
// BUSCA DE ENDEREÇO
// -----------------------------------------

async function buscarEndereco() {
  const endereco = document.getElementById("endereco").value.trim();

  if (!endereco) {
    mostrarPopup("Digite um endereço");
    return;
  }

  try {
    const resposta = await fetch(
      "https://photon.komoot.io/api/?q=" +
        encodeURIComponent(
          endereco + ", Três Lagoas, Mato Grosso do Sul, Brasil"
        )
    );

    if (!resposta.ok) {
      throw new Error("Erro na busca de endereço");
    }

    const data = await resposta.json();

    if (!data.features.length) {
      if (typeof marcarErroPesquisa === "function") {
        marcarErroPesquisa("Endereço não encontrado.");
      }
      return;
    }

    const coordenadas = data.features[0].geometry.coordinates;

    const lng = coordenadas[0];
    const lat = coordenadas[1];

    map.setView([lat, lng], MAPA_ZOOM_BUSCA);

    limparLocalCadastro();
    document.getElementById("enderecoPlanta").value = endereco;
    posicionarMarcador(lat, lng);
    // A busca livre pode trazer um trecho da rua em vez do número.
    if (interpretarEndereco(endereco)) posicaoSelecionada = null;
    mostrarEnderecoNoPainel(endereco);

  } catch (erro) {
    console.error("Erro ao buscar endereço:", erro);

    if (typeof marcarErroPesquisa === "function") {
      marcarErroPesquisa("Não foi possível localizar esse endereço.");
    }

  }
}
