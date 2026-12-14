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

export function effectiveModel(saved: string, config: Parameters<typeof providerModels>[0]) {
  const options = providerModels(config);
  if (saved.startsWith("custom:") && options.some(m => "custom:" + m.id === saved)) return saved;
  let explicit = false;
  try { explicit = !!window.localStorage.getItem(PREFERRED_MODEL_KEY); } catch { /* Sem armazenamento local. */ }
  if (config.apiBaseUrl && options.length && (saved.startsWith("custom:") || !explicit)) {
    return "custom:" + options[0].id;
  }
  return saved.startsWith("custom:") ? "ultra" : saved;
}

// O catálogo do OmniRoute pode estar vazio mesmo quando o roteamento direto funciona.
export const omniHydrogen = {
  id: "omniroute-hydrogen-medium",
  modelId: "agy/gemini-4-hydrogen-medium",
  label: "Hydrogen Medium",
};

export function providerModels(config: { apiBaseUrl?: string; models: typeof omniHydrogen[] }) {
  if (!/^https?:\/\/(localhost|127\.0\.0\.1|\[::1\]):20128\//i.test(config.apiBaseUrl ?? "") ||
    config.models.some(m => m.id === omniHydrogen.id || m.modelId === omniHydrogen.modelId)) return config.models;
  return [omniHydrogen, ...config.models];
}
