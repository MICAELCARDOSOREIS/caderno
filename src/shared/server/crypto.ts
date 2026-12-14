import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from "node:crypto";

const PREFIX = "enc:v1:";
const BIN_PREFIX = Buffer.from("CADENC1\0", "ascii");

function resolveKey(): Buffer | null {
  const raw = process.env.CADERNO_DATA_KEY?.trim();
  if (!raw) return null;
  if (/^[0-9a-fA-F]{64}$/.test(raw)) {
    return Buffer.from(raw, "hex");
  }
  return createHash("sha256").update(raw, "utf8").digest();
}

/**
 * Cifra texto em repouso com AES-256-GCM quando CADERNO_DATA_KEY está definida.
 * Mantém operação transparente em ambientes locais sem chave configurada.
 */
export function encryptAtRest(plain: string): string {
  const key = resolveKey();
  if (!key) return plain;

  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([
    cipher.update(plain, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();

  return `${PREFIX}${iv.toString("base64")}:${tag.toString("base64")}:${encrypted.toString("base64")}`;
}

/**
 * Decifra texto gravado com encryptAtRest, preservando leitura de dados legados em texto plano.
 */
export function decryptAtRest(stored: string): string {
  if (!stored.startsWith(PREFIX)) return stored;

  const key = resolveKey();
  if (!key) {
    throw new Error(
      "CADERNO_DATA_KEY ausente para decifrar os dados da conta."
    );
  }

  const parts = stored.slice(PREFIX.length).split(":");
  if (parts.length !== 3) {
    throw new Error("Formato de dado cifrado inválido.");
  }

  const [ivB64, tagB64, cipherB64] = parts;
  const decipher = createDecipheriv(
    "aes-256-gcm",
    key,
    Buffer.from(ivB64, "base64")
  );
  decipher.setAuthTag(Buffer.from(tagB64, "base64"));

  const plain = Buffer.concat([
    decipher.update(Buffer.from(cipherB64, "base64")),
    decipher.final(),
  ]);
  return plain.toString("utf8");
}

/**
 * Cifra binário em repouso com AES-256-GCM quando CADERNO_DATA_KEY está definida.
 * Preserva bytes originais quando não há chave configurada.
 */
export function encryptBufferAtRest(plain: Buffer): Buffer {
  const key = resolveKey();
  if (!key) return plain;

  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plain), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([BIN_PREFIX, iv, tag, encrypted]);
}

/**
 * Decifra binário gravado com encryptBufferAtRest, preservando leitura de BLOBs legados em claro.
 */
export function decryptBufferAtRest(stored: Buffer): Buffer {
  if (
    stored.length < BIN_PREFIX.length ||
    !stored.subarray(0, BIN_PREFIX.length).equals(BIN_PREFIX)
  ) {
    return stored;
  }

  const key = resolveKey();
  if (!key) {
    throw new Error(
      "CADERNO_DATA_KEY ausente para decifrar os dados da conta."
    );
  }
  const headerLen = BIN_PREFIX.length + 12 + 16;
  if (stored.length < headerLen) {
    throw new Error("Formato de dado cifrado inválido.");
  }
  const iv = stored.subarray(BIN_PREFIX.length, BIN_PREFIX.length + 12);
  const tag = stored.subarray(BIN_PREFIX.length + 12, headerLen);
  const ciphertext = stored.subarray(headerLen);
  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}
