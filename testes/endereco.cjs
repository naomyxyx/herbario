// node --test testes/endereco.cjs — sem rede nem acesso ao banco.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function formulario() {
  const elementos = {};
  const envios = [];
  const obter = id => elementos[id] ??= {
    hidden: true, value: "", style: {}, focus() {},
    addEventListener(nome, acao) { this[nome] = acao; },
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
  };
  const ctx = vm.createContext({
    document: { getElementById: obter }, URL, AbortController, setTimeout, clearTimeout,
    window: { setTimeout() {} }, console, SEGURANCA_ENVIO_ATIVA: true,
    ICONE_PLANTA: {},
    L: {
      map: () => ({ on() {}, invalidateSize() {}, setView() {}, panTo() {}, fitBounds() {} }),
      tileLayer: () => ({ addTo() {} }),
      marker: () => ({ addTo() { return this; }, on() {}, remove() {}, setLatLng() {} }),
    },
    marcadorSelecao: null, posicaoSelecionada: null, mostrarPopup() {},
    posicionarMarcador(lat, lng) { ctx.posicaoSelecionada = { lat, lng }; },
    supabaseClient: { functions: { async invoke(nome, { body }) {
      envios.push({ nome, body });
      return { data: { sucesso: true } };
    } } },
  });
  for (const arquivo of ["endereco", "formulario"]) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, "../js/" + arquivo + ".js"), "utf8"), ctx);
  }
  obter("nomePlanta").value = "Exemplo";
  obter("enderecoPlanta").value = "Av. Ranulpho Marques Leal, 3484";
  return { ctx, obter, envios };
}

const ponto = {
  properties: { city: "Três Lagoas", state: "Mato Grosso do Sul", street: "Avenida Ranulpho Marques Leal", housenumber: "3484" },
  geometry: { coordinates: [-51.6655702, -20.7840779] },
};

test("rua e número chegam à função simulada com latitude e longitude na ordem certa", async () => {
  const { ctx, envios, obter } = formulario();
  ctx.fetch = async () => ({ ok: true, json: async () => ({ features: [ponto] }) });
  await ctx.localizarCadastro(obter("enderecoPlanta").value, true);
  assert.equal(obter("mapaEnderecoPlanta").hidden, false);
  await ctx.enviarFormulario();
  assert.equal(envios.length, 0); // sem CAPTCHA
  vm.runInContext('captchaToken = "token-ficticio"', ctx);
  await ctx.enviarFormulario();
  assert.equal(envios.length, 1);
  assert.equal(envios[0].nome, "enviar-submissao");
  assert.equal(envios[0].body.latitude, -20.7840779);
  assert.equal(envios[0].body.longitude, -51.6655702);
  assert.equal(envios[0].body.endereco, "Av. Ranulpho Marques Leal, 3484");
  assert.equal(obter("formulario").style.display, "none");
  assert.equal(ctx.posicaoSelecionada, null);
});

test("envio antecipado exibe a prévia e aguarda conferência mesmo com CAPTCHA", async () => {
  const { ctx, obter, envios } = formulario();
  ctx.fetch = async () => ({ ok: true, json: async () => ({ features: [ponto] }) });
  vm.runInContext('captchaToken = "token-ficticio"', ctx);
  await ctx.enviarFormulario();
  assert.equal(envios.length, 0);
  assert.equal(obter("mapaEnderecoPlanta").hidden, false);
  ctx.selecionarPontoPrevia({ lat: -20.78, lng: -51.66 });
  await ctx.enviarFormulario();
  assert.equal(envios[0].body.latitude, -20.78);
  assert.equal(envios[0].body.longitude, -51.66);
  assert.equal(obter("mapaEnderecoPlanta").hidden, true);
});

test("não aceita automaticamente outro município, número diferente ou posição ambígua", () => {
  const { ctx } = formulario();
  const endereco = ctx.interpretarEndereco("Avenida Ranulpho Marques Leal nº 3484, Três Lagoas - MS");
  for (const alteracao of [{city:"Outra"}, {housenumber: "348"}, {housenumber: null}, {street:"Rua Outra"}]) {
    const item = { ...ponto, properties: { ...ponto.properties, ...alteracao } };
    assert.equal(ctx.buscarPontosLocais([item], endereco).exato, null);
  }
  const outro = { ...ponto, geometry: {coordinates: [-51.67, -20.781]} };
  assert.equal(ctx.buscarPontosLocais([ponto, outro], endereco).exato, null);
});

test("editar o endereço durante a consulta descarta a resposta antiga", async () => {
  const { ctx, obter, envios } = formulario();
  let liberar;
  ctx.fetch = () => new Promise(resolve => { liberar = resolve; });
  const envio = ctx.enviarFormulario();
  obter("enderecoPlanta").value = "Rua Paranaíba, 260";
  obter("enderecoPlanta").input();
  ctx.limparLocalCadastro(); // cancela a nova busca agendada neste teste
  liberar({ ok: true, json: async () => ({ features: [ponto] }) });
  await envio;
  assert.equal(ctx.posicaoSelecionada, null);
  assert.equal(envios.length, 0);
  assert.equal(obter("botaoEnviarFormulario").disabled, false);
});
