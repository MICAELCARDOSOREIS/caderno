import { createHash } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export type PrivateBucket = "caderno-library" | "caderno-stickers";

export interface BlobStorageBackend {
  upload(bucket: PrivateBucket, key: string, bytes: Buffer, contentType: string): Promise<void>;
  download(bucket: PrivateBucket, key: string): Promise<Buffer | null>;
  remove(bucket: PrivateBucket, key: string): Promise<void>;
}

const HEX_64 = /^[0-9a-f]{64}$/;

let cachedClient: SupabaseClient | null = null;
let cachedSignature = "";
let customBackendForTests: BlobStorageBackend | null = null;

function readStorageCredentials() {
  const url = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
  const secretKey = (
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    ""
  ).trim();
  return { url, secretKey };
}

export function isSupabaseStorageEnabled(): boolean {
  if (customBackendForTests) return true;
  // Nunca acessar o Storage remoto durante testes isolados em memória, salvo opt-in explícito.
  if (process.env.CADERNO_DB_PATH === ":memory:" && process.env.CADERNO_TEST_STORAGE !== "1") {
    return false;
  }
  if (process.env.NODE_ENV === "test" && process.env.CADERNO_TEST_STORAGE !== "1") {
    return false;
  }
  const { url, secretKey } = readStorageCredentials();
  return Boolean(url && secretKey);
}

function getSupabaseAdminClient(): SupabaseClient {
  const { url, secretKey } = readStorageCredentials();
  if (!url || !secretKey) {
    throw new Error("Supabase Storage não configurado no servidor.");
  }
  const signature = `${url}|${secretKey.slice(-8)}`;
  if (!cachedClient || cachedSignature !== signature) {
    cachedClient = createClient(url, secretKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
    cachedSignature = signature;
  }
  return cachedClient;
}

const supabaseBackend: BlobStorageBackend = {
  async upload(bucket, key, bytes, contentType) {
    const { error } = await getSupabaseAdminClient()
      .storage.from(bucket)
      .upload(key, bytes, { contentType, upsert: true });
    if (error) {
      throw new Error(`Falha ao enviar arquivo ao Supabase Storage (${bucket}): ${error.message}`);
    }
  },
  async download(bucket, key) {
    const { data, error } = await getSupabaseAdminClient().storage.from(bucket).download(key);
    if (error || !data) {
      const status = (error as { statusCode?: string | number } | null)?.statusCode;
      if (String(status) === "404" || /not found/i.test(error?.message ?? "")) {
        return null;
      }
      throw new Error(`Falha ao baixar arquivo do Supabase Storage (${bucket}): ${error?.message ?? "vazio"}`);
    }
    return Buffer.from(await data.arrayBuffer());
  },
  async remove(bucket, key) {
    const { error } = await getSupabaseAdminClient().storage.from(bucket).remove([key]);
    if (error && !/not found/i.test(error.message)) {
      throw new Error(`Falha ao remover arquivo do Supabase Storage (${bucket}): ${error.message}`);
    }
  },
};

function activeBackend(): BlobStorageBackend {
  return customBackendForTests ?? supabaseBackend;
}

/**
 * Gera chave determinística segura (<sha256(owner)>/<sha256(bytes)>) sem caracteres de caminho.
 */
export function makeStorageKey(ownerId: string, fileHash: string): string {
  if (!HEX_64.test(fileHash)) {
    throw new Error("Identificador de arquivo inválido.");
  }
  const ownerHash = createHash("sha256").update(ownerId).digest("hex");
  return `${ownerHash}/${fileHash}`;
}

export async function uploadPrivateBlob(
  bucket: PrivateBucket,
  key: string,
  bytes: Buffer,
  contentType: string,
): Promise<void> {
  await activeBackend().upload(bucket, key, bytes, contentType);
}

export async function downloadPrivateBlob(bucket: PrivateBucket, key: string): Promise<Buffer | null> {
  return activeBackend().download(bucket, key);
}

export async function deletePrivateBlob(bucket: PrivateBucket, key: string): Promise<void> {
  await activeBackend().remove(bucket, key);
}

export function setBlobStorageBackendForTests(backend: BlobStorageBackend | null) {
  customBackendForTests = backend;
}
