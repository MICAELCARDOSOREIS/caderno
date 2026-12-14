const input = document.querySelector("textarea");
const statusText = document.querySelector('[role="status"]');
const key = "caderno-offline-note";
let original = "";
try {
  original = localStorage.getItem(key) || "";
  input.value = original;
} catch { statusText.textContent = "Armazenamento local indisponível."; }
document.getElementById("save-note").onclick = () => {
  try {
    if ((localStorage.getItem(key) || "") !== original) {
      statusText.textContent = "Outra aba alterou a nota. Copie seu texto antes de recarregar.";
      return;
    }
    localStorage.setItem(key, input.value);
    original = input.value;
    statusText.textContent = "Guardado neste navegador.";
  } catch { statusText.textContent = "Não foi possível guardar. Copie o texto antes de sair."; }
};
window.addEventListener("beforeunload", e => {
  if (original !== input.value) { e.preventDefault(); e.returnValue = true; }
});
