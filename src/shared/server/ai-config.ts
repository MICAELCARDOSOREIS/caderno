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
  hasApiKey: boolean;
  apiKeyPreview: string;
  models: CustomAiModel[];
  imageApiUrl: string;
  imageModel: string;
}

export interface PrivateAiConfig {
  apiBaseUrl: string;
  apiKey: string;
  models: CustomAiModel[];
  imageApiUrl: string;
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
  imageApiUrl: z.string().trim().max(400).optional(),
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
      image_api_url TEXT NOT NULL DEFAULT '',
      image_model TEXT NOT NULL DEFAULT ''
    );
  `);
  const columns = conn.prepare("PRAGMA table_info(user_ai_config)").all() as { name?: string }[];
  const names = new Set(columns.map((c) => c.name));
  if (!names.has("image_api_url")) {
    conn.exec("ALTER TABLE user_ai_config ADD COLUMN image_api_url TEXT NOT NULL DEFAULT ''");
  }
  if (!names.has("image_model")) {
    conn.exec("ALTER TABLE user_ai_config ADD COLUMN image_model TEXT NOT NULL DEFAULT ''");
  }
}

function maskKey(key: string): string {
  if (!key) return "";
  if (key.length <= 4) return "••••";
  return `••••${key.slice(-4)}`;
}

export function getAiCredentials(userId: string): PrivateAiConfig {
  ensureAiTable();
  const row = db()
    .prepare("SELECT api_base_url, api_key, models, image_api_url, image_model FROM user_ai_config WHERE user_id = ?")
    .get(userId) as
    | { api_base_url?: string; api_key?: string; models?: string; image_api_url?: string; image_model?: string }
    | undefined;

  if (!row) {
    return { apiBaseUrl: "", apiKey: "", models: [], imageApiUrl: "", imageModel: "" };
  }
  let parsedModels: CustomAiModel[] = [];
  try {
    const raw = JSON.parse(String(row.models || "[]"));
    const checked = z.array(modelSchema).safeParse(raw);
    if (checked.success) parsedModels = checked.data;
  } catch {
    parsedModels = [];
  }
  return {
    apiBaseUrl: String(row.api_base_url || ""),
    apiKey: String(row.api_key || ""),
    models: parsedModels,
    imageApiUrl: String(row.image_api_url || ""),
    imageModel: String(row.image_model || ""),
  };
}

export function getAiConfig(userId: string): PublicAiConfig {
  const creds = getAiCredentials(userId);
  return {
    apiBaseUrl: creds.apiBaseUrl,
    hasApiKey: creds.apiKey.length > 0,
    apiKeyPreview: maskKey(creds.apiKey),
    models: creds.models,
    imageApiUrl: creds.imageApiUrl,
    imageModel: creds.imageModel,
  };
}

export async function saveAiConfig(
  userId: string,
  input: z.infer<typeof aiConfigInputSchema>
): Promise<PublicAiConfig> {
  ensureAiTable();
  const current = getAiCredentials(userId);

  let nextUrl = current.apiBaseUrl;
  if (input.apiBaseUrl !== undefined) {
    if (!input.apiBaseUrl) {
      nextUrl = "";
    } else {
      const safe = await validateAiEndpoint(input.apiBaseUrl);
      if (!safe) {
        throw new Error("Informe um endpoint HTTPS público ou local (http://localhost:...).");
      }
      nextUrl = safe.toString();
    }
  }

  let nextImageUrl = current.imageApiUrl;
  if (input.imageApiUrl !== undefined) {
    if (!input.imageApiUrl) {
      nextImageUrl = "";
    } else {
      const safe = await validateAiEndpoint(input.imageApiUrl);
      if (!safe) {
        throw new Error("Informe um endpoint de imagem HTTPS público ou local (http://localhost:...).");
      }
      nextImageUrl = safe.toString();
    }
  }

  const nextKey = input.apiKey !== undefined ? input.apiKey : current.apiKey;
  const nextModels = input.models !== undefined ? input.models : current.models;
  const nextImageModel = input.imageModel !== undefined ? input.imageModel : current.imageModel;

  db()
    .prepare(`
      INSERT INTO user_ai_config (user_id, api_base_url, api_key, models, image_api_url, image_model)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id) DO UPDATE SET
        api_base_url = excluded.api_base_url,
        api_key = excluded.api_key,
        models = excluded.models,
        image_api_url = excluded.image_api_url,
        image_model = excluded.image_model
    `)
    .run(userId, nextUrl, nextKey, JSON.stringify(nextModels), nextImageUrl, nextImageModel);

  return getAiConfig(userId);
}
