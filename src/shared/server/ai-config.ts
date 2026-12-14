import { decryptAtRest, encryptAtRest } from "./crypto";
import { chatEndpoint, resolveChatConfig } from "../lib/chat-endpoint";
import { z } from "zod";
import { db } from "./session";
import { isSafePublicUrl } from "./fetch-link-preview";

export interface CustomAiModel {
  id: string;
  label: string;
  modelId: string;
}

export interface PublicAiConfig {
  apiBaseUrl: string;
  encryptedStorage: boolean;
  hasApiKey: boolean;
  apiKeyPreview: string;
  models: CustomAiModel[];
  imageModel: string;
}

export interface PrivateAiConfig {
  apiBaseUrl: string;
  apiKey: string;
  models: CustomAiModel[];
  imageModel: string;
}

const modelSchema = z.object({
  id: z.string().trim().min(1).max(60),
  label: z.string().trim().min(1).max(80),
  modelId: z.string().trim().min(1).max(160),
});

export const aiConfigInputSchema = z.object({
  apiBaseUrl: z.string().trim().max(400).optional(),
  apiKey: z.string().trim().max(400).optional(),
  models: z.array(modelSchema).max(12).optional(),
  imageModel: z.string().trim().max(160).optional(),
});

export function isLoopbackUrl(rawUrl: string): URL | null {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  const host = url.hostname.toLowerCase();
  if (host === "localhost" || host === "127.0.0.1" || host === "::1" || host === "[::1]") {
    return url;
  }
  return null;
}

export async function validateAiEndpoint(rawUrl: string): Promise<URL | null> {
  const loopback = isLoopbackUrl(rawUrl);
  if (loopback) return loopback;
  return isSafePublicUrl(rawUrl);
}

function ensureAiTable() {
  const conn = db();
  conn.exec(`
    CREATE TABLE IF NOT EXISTS user_ai_config (
      user_id TEXT PRIMARY KEY REFERENCES users(id),
      api_base_url TEXT NOT NULL DEFAULT '',
      api_key TEXT NOT NULL DEFAULT '',
      models TEXT NOT NULL DEFAULT '[]',
      image_model TEXT NOT NULL DEFAULT ''
    );
  `);
  const columns = conn.prepare("PRAGMA table_info(user_ai_config)").all() as { name?: string }[];
  const names = new Set(columns.map((c) => c.name));
  if (!names.has("image_model")) {
    conn.exec("ALTER TABLE user_ai_config ADD COLUMN image_model TEXT NOT NULL DEFAULT ''");
  }
  return names;
}

function maskKey(key: string): string {
  if (!key) return "";
  if (key.length <= 4) return "••••";
  return `••••${key.slice(-4)}`;
}

export function getAiCredentials(userId: string): PrivateAiConfig {
  ensureAiTable();
  const row = db()
    .prepare("SELECT api_base_url, api_key, models, image_model FROM user_ai_config WHERE user_id = ?")
    .get(userId) as
    | { api_base_url?: string; api_key?: string; models?: string; image_model?: string }
    | undefined;

  if (!row) {
    return { apiBaseUrl: "", apiKey: "", models: [], imageModel: "" };
  }
  let parsedModels: CustomAiModel[] = [];
  try {
    const raw = JSON.parse(String(row.models || "[]"));
    const checked = z.array(modelSchema).safeParse(raw);
    if (checked.success) parsedModels = checked.data;
  } catch {
    parsedModels = [];
  }
  let endpoint = { url: "", token: "" };
  try {
    endpoint = chatEndpoint(String(row.api_base_url || ""));
  } catch {
    endpoint = { url: "", token: "" };
  }
  return {
    apiBaseUrl: endpoint.url,
    apiKey: endpoint.token || decryptAtRest(row.api_key || ""),
    models: parsedModels,
    imageModel: String(row.image_model || ""),
  };
}

// Nunca devolver credenciais embutidas em endereços legados.
function publicEndpoint(raw: string) {
  if (!raw) return "";
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return "";
  }
  if (url.username || url.password || url.hash || /\/(sk-|vscode\/)/i.test(url.pathname) ||
    Array.from(url.searchParams.keys()).some(k => /key|token|secret|auth|password|signature/i.test(k))) return "";
  return url.toString();
}

export function getAiConfig(userId: string): PublicAiConfig {
  const creds = getAiCredentials(userId);
  return {
    apiBaseUrl: publicEndpoint(creds.apiBaseUrl),
    encryptedStorage: Boolean(process.env.CADERNO_DATA_KEY?.trim()),
    hasApiKey: creds.apiKey.length > 0,
    apiKeyPreview: maskKey(creds.apiKey),
    models: creds.models,
    imageModel: creds.imageModel,
  };
}

export async function saveAiConfig(
  userId: string,
  input: z.infer<typeof aiConfigInputSchema>
): Promise<PublicAiConfig> {
  const columns = ensureAiTable();
  const chatUrl = input.apiBaseUrl && chatEndpoint(input.apiBaseUrl).url;
  if (chatUrl && !publicEndpoint(chatUrl)) {
    throw new Error("Retire a credencial do endereço e use o campo de chave secreta.");
  }
  if (chatUrl && !(await validateAiEndpoint(chatUrl))) {
    throw new Error("Informe um endpoint HTTPS público ou local (http://localhost:...).");
  }

  // Ler após as validações assíncronas para preservar alterações de outras seções.
  const current = getAiCredentials(userId);

  const { apiBaseUrl: nextUrl, apiKey: nextKey } = resolveChatConfig(input, current);
  const nextModels = input.models !== undefined ? input.models : current.models;
  const nextImageModel = input.imageModel !== undefined ? input.imageModel : current.imageModel;

  const conn = db();
  conn
    .prepare(`
      INSERT INTO user_ai_config (user_id, api_base_url, api_key, models, image_model)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(user_id) DO UPDATE SET
        api_base_url = excluded.api_base_url,
        api_key = excluded.api_key,
        models = excluded.models,
        image_model = excluded.image_model
    `)
    .run(userId, nextUrl, nextKey && encryptAtRest(nextKey), JSON.stringify(nextModels), nextImageModel);

  // Limpar credenciais legadas de provedor de imagem separado, se ainda existirem na tabela.
  if (columns.has("image_api_url") && columns.has("image_api_key")) {
    conn
      .prepare("UPDATE user_ai_config SET image_api_url = '', image_api_key = '' WHERE user_id = ?")
      .run(userId);
  }

  return getAiConfig(userId);
}
