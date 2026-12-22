// =========================================
//  HERBÁRIO COLETIVO — Interface do Usuário
// =========================================


// -----------------------------------------
// POPUP DE MENSAGENS
// -----------------------------------------

function mostrarPopup(mensagem) {
  const popup = document.getElementById("popup");
  const texto = document.getElementById("popup-texto");

  texto.textContent = mensagem;
  popup.style.display = "flex";
}


function fecharPopup() {
  document.getElementById("popup").style.display = "none";
}


// Fecha o popup ao clicar fora da caixa
document.getElementById("popup").addEventListener("click", function (evento) {
  if (evento.target === this) {
    fecharPopup();
  }
});


// Fecha o popup pressionando ESC
document.addEventListener("keydown", function (evento) {
  if (evento.key === "Escape") {
    fecharPopup();
  }
});