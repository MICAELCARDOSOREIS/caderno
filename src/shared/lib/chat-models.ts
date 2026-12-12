export const chatModels = {
  ultra: { label: "Nemotron 3 Ultra", id: "nvidia/nemotron-3-ultra-550b-a55b" },
  lightning: { label: "Nemotron 3.5 Lightning", id: "nvidia/nemotron-3.5-lightning-30b-a3b" },
  bolt: { label: "Nemotron 3.5 Bolt", id: "nvidia/nemotron-3.5-bolt-e4b" },
};
export const chatLimit = 40;

const PREFERRED_MODEL_KEY = "caderno-preferred-model";

export function getSavedChatModel(): string {
  try {
    const saved = window.localStorage.getItem(PREFERRED_MODEL_KEY);
    if (saved && saved !== "local") return saved;
  } catch {
    // Armazenamento indisponível (SSR ou modo restrito)
  }
  return "ultra";
}

export function saveChatModel(model: string): void {
  if (!model || model === "local") return;
  try {
    window.localStorage.setItem(PREFERRED_MODEL_KEY, model);
  } catch {
    // Armazenamento indisponível
  }
}
