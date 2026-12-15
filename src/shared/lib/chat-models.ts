export const chatLimit = 40;

const PREFERRED_MODEL_KEY = "caderno-preferred-model";

export function getSavedChatModel(account: string): string {
  try {
    const saved = window.localStorage.getItem(PREFERRED_MODEL_KEY + ":" + account);
    if (saved?.startsWith("custom:")) return saved;
  } catch {
    // Armazenamento indisponível (SSR ou modo restrito)
  }
  return "default";
}

export function saveChatModel(account: string, model: string): void {
  if (!model.startsWith("custom:")) return;
  try {
    window.localStorage.setItem(PREFERRED_MODEL_KEY + ":" + account, model);
  } catch {
    // Armazenamento indisponível
  }
}

export function effectiveModel(saved: string, config: { models: { id: string }[] }) {
  if (config.models.some(model => "custom:" + model.id === saved)) return saved;
  return config.models.length ? "custom:" + config.models[0].id : "";
}
