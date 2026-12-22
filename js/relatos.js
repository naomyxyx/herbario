// Formulário público de relatos. O e-mail será adicionado depois, por Edge Function.
(function () {
  const form = document.getElementById("formRelatoProblema");
  if (!form) return;

  const secao = document.getElementById("formularioProblema");
  const abrir = document.getElementById("botaoAbrirRelato");
  const linksMapa = document.querySelectorAll(".link-reportar-mapa");

  function abrirFormularioRelato() {
    if (!secao) return;
    secao.hidden = false;
    if (abrir) abrir.setAttribute("aria-expanded", "true");
    secao.scrollIntoView({ behavior: "smooth", block: "start" });
    window.setTimeout(() => document.getElementById("tipoProblema")?.focus({ preventScroll: true }), 350);
  }

  if (abrir && secao) {
    abrir.addEventListener("click", function () {
      if (secao.hidden) abrirFormularioRelato();
      else {
        secao.hidden = true;
        abrir.setAttribute("aria-expanded", "false");
      }
    });
  }

  linksMapa.forEach((link) => {
    link.addEventListener("click", function (event) {
      event.preventDefault();
      abrirFormularioRelato();
    });
  });

  const status = document.getElementById("statusRelatoProblema");
  const botao = form.querySelector("button[type=submit]");
  const campoReferencia = document.getElementById("plantaRelato");
  const sugestoes = document.getElementById("sugestoesRelato");
  let catalogoRelato = [];
  let catalogoCarregado = false;

  function renderizarSugestoesRelato() {
    if (!sugestoes || !campoReferencia) return;
    const termo = campoReferencia.value.trim().toLocaleLowerCase("pt-BR");
    const itens = catalogoRelato.filter((planta) =>
      planta.nome.toLocaleLowerCase("pt-BR").includes(termo)
    ).slice(0, 6);
    sugestoes.replaceChildren();
    itens.forEach((planta) => {
      const item = document.createElement("button");
      item.type = "button";
      item.className = "sugestao-item";
      item.setAttribute("role", "option");
      item.textContent = planta.nome;
      item.addEventListener("click", () => {
        campoReferencia.value = planta.nome;
        sugestoes.replaceChildren();
      });
      sugestoes.appendChild(item);
    });
  }

  async function carregarSugestoesRelato() {
    if (catalogoCarregado) { renderizarSugestoesRelato(); return; }
    const { data, error } = await supabaseClient.from("plantas_catalogo").select("nome").order("nome").limit(200);
    if (error) { console.error("Erro ao carregar sugestões do relato:", error); return; }
    catalogoRelato = (data || []).filter((planta) => planta.nome);
    catalogoCarregado = true;
    renderizarSugestoesRelato();
  }

  campoReferencia?.addEventListener("focus", carregarSugestoesRelato);
  campoReferencia?.addEventListener("input", renderizarSugestoesRelato);
  campoReferencia?.addEventListener("blur", () => window.setTimeout(() => sugestoes?.replaceChildren(), 150));

  form.addEventListener("submit", async function (event) {
    event.preventDefault();
    const tipo = document.getElementById("tipoProblema").value;
    const referencia = document.getElementById("plantaRelato").value.trim();
    const descricao = document.getElementById("descricaoRelato").value.trim();
    const armadilha = document.getElementById("siteRelato").value;

    status.className = "status-relato-problema";
    if (armadilha) return;
    if (!tipo) { status.textContent = "Escolha o tipo de problema."; status.classList.add("erro"); return; }
    if (descricao.length < 10) { status.textContent = "Descreva o problema com pelo menos 10 caracteres."; status.classList.add("erro"); return; }

    botao.disabled = true;
    botao.textContent = "Enviando...";
    status.textContent = "";
    const { error } = await supabaseClient.from("relatos_problemas").insert([{
      tipo_problema: tipo,
      referencia: referencia || null,
      descricao,
      status: "novo"
    }]);

    botao.disabled = false;
    botao.textContent = "Enviar relato";
    if (error) {
      console.error("Erro ao enviar relato:", error);
      status.textContent = "Não foi possível registrar agora. Tente novamente em instantes.";
      status.classList.add("erro");
      return;
    }
    form.reset();
    status.textContent = "Relato recebido. Obrigado por ajudar a manter o mapa confiável.";
    status.classList.add("sucesso");
  });
})();
