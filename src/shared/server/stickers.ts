import sharp from "sharp";
import { STICKER_STYLES, type StickerStyle } from "../types/diary";
import { validateAiEndpoint } from "./ai-config";

export const NVIDIA_FLUX_DEV_URL =
  "https://ai.api.nvidia.com/v1/genai/black-forest-labs/flux.1-dev";
export const NVIDIA_FLUX_SCHNELL_URL =
  "https://ai.api.nvidia.com/v1/genai/black-forest-labs/flux.1-schnell";

export interface ParsedStickerRequest {
  subject: string;
  label: string;
  style: StickerStyle;
  posterText?: string;
}

const STYLE_DNA = [
  "Vintage risograph printed sticker illustration",
  "subtle grainy paper texture and matte risograph ink speckle",
  "warm hand-inked dark charcoal outlines",
  "rich muted retro editorial color palette (deep teal, terracotta coral, golden ochre, dusty lavender, soft sage, midnight indigo, aged cream)",
  "cozy indie bookstore stationery aesthetic",
  "flat 2D print art, no photorealism, no 3D render, no glossy plastic, no external drop shadow",
].join(", ");

const BACKDROP_SPEC =
  "centered with generous margin on a completely flat uniform solid #141414 matte dark charcoal background";

const MAX_RAW_IMAGE_BYTES = 15 * 1024 * 1024;
const MAX_OUTPUT_EDGE = 640;

export function parseStickerStyle(value?: string | null): StickerStyle | undefined {
  if (!value) return undefined;
  const normalized = value.trim().toLowerCase();
  if ((STICKER_STYLES as readonly string[]).includes(normalized)) {
    return normalized as StickerStyle;
  }
  return undefined;
}

function cleanLabel(text: string): string {
  const cleaned = text
    .replace(/\s+/g, " ")
    .replace(/^[\s,.:;–—-]+|[\s,.:;–—-]+$/g, "")
    .trim();
  if (!cleaned) return "Figurinha retrô";
  const capitalized = cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
  return capitalized.slice(0, 60).trim();
}

export function parseStickerRequest(
  rawPrompt: string,
  explicitStyle?: StickerStyle,
): ParsedStickerRequest {
  const trimmed = rawPrompt.trim();

  let detectedStyle: StickerStyle = explicitStyle ?? "die-cut";
  if (!explicitStyle) {
    if (/^\/selo(?:\s|$)/i.test(trimmed)) {
      detectedStyle = "selo";
    } else if (/^\/p[oô]ster(?:\s|$)/i.test(trimmed)) {
      detectedStyle = "poster";
    } else if (/\b(selo|picotad[oa]|serrilhad[oa]|stamp)\b/i.test(trimmed)) {
      detectedStyle = "selo";
    } else if (/\b(p[oô]ster|cartaz|cart[aã]o[- ]postal)\b/i.test(trimmed)) {
      detectedStyle = "poster";
    }
  }

  let body = trimmed
    .replace(/^\/(?:figura|selo|p[oô]ster)\s*/i, "")
    .replace(
      /^(?:por favor,?\s*)?(?:me\s+)?(?:cri\w*|fa[çz]\w*|desenh\w*|ger\w*|manda|quero)\s+(?:uma?\s+)?(?:imagem\s+de\s+)?(?:adesivo|figurinha|sticker|selo(?:\s+picotado)?|p[oô]ster(?:\s+retr[oô])?|figura(?:\s+para\s+(?:o\s+|meu\s+|o\s+meu\s+)?di[aá]rio)?)\s*(?:de|do|da|dos|das|com)?\s*/i,
      "",
    )
    .trim();

  let posterText: string | undefined;
  if (detectedStyle === "poster") {
    const quoted = body.match(
      /(?:com\s+(?:o\s+)?texto\s+|escrito\s+|t[ií]tulo\s+)?["“«']([^"”»']{2,28})["”»']/i,
    );
    if (quoted) {
      posterText = quoted[1].trim().slice(0, 28);
      body = body.replace(quoted[0], " ").replace(/\s+/g, " ").trim();
    }
  }

  const subject = body || "ilustração poética de caderno, café e estrelas";
  const labelBase = subject
    .replace(/\b(?:no\s+)?estilo\s+(?:selo\s+picotado|p[oô]ster\s+retr[oô]|die-cut|retr[oô]|risograph)\b/gi, "")
    .replace(/\b(?:formato|em)\s+(?:selo(?:\s+picotado)?|p[oô]ster(?:\s+retr[oô])?|die-cut)\b/gi, "")
    .trim();

  return {
    subject,
    label: cleanLabel(labelBase || subject),
    style: detectedStyle,
    ...(posterText ? { posterText } : {}),
  };
}

export function buildStickerPrompt(input: {
  subject: string;
  style: StickerStyle;
  posterText?: string;
}): string {
  const subject = input.subject.trim().slice(0, 400);
  if (input.style === "selo") {
    return `${STYLE_DNA}. Vertical rectangular vintage postage stamp sticker featuring ${subject}. Framed by a crisp, continuous, evenly scalloped perforated warm cream (#F5F0E1) postage stamp border around all four sides, rich risograph print scene inside, no text, ${BACKDROP_SPEC}.`;
  }
  if (input.style === "poster") {
    const banner = input.posterText
      ? `with a dark navy bottom banner featuring crisp vintage serif cream uppercase lettering "${input.posterText.replace(/"/g, "")}"`
      : "with no text or lettering";
    return `${STYLE_DNA}. Vertical vintage travel poster sticker with gently rounded corners featuring ${subject}. Framed by a clean, continuous warm cream (#F5F0E1) outer paper border around the full illustration, ${banner}, ${BACKDROP_SPEC}.`;
  }
  return `${STYLE_DNA}. Shaped die-cut paper sticker featuring ${subject}. Surrounded by a thick, continuous, solid warm cream (#F5F0E1) die-cut contour border tightly tracing the entire silhouette, accented with a few tiny retro 4-point golden ochre stars or delicate matching sparkles tucked inside the cream border, no text, ${BACKDROP_SPEC}.`;
}

export async function refineStickerSubjectWithLlm(options: {
  parsed: ParsedStickerRequest;
  chatEndpoint: string;
  apiKey: string;
  model: string;
  signal?: AbortSignal;
}): Promise<{ subjectEn: string; label: string; posterText?: string }> {
  const { parsed, chatEndpoint, apiKey, model, signal } = options;
  const fallback = {
    subjectEn: parsed.subject,
    label: parsed.label,
    posterText: parsed.posterText,
  };
  if (!chatEndpoint || !model) return fallback;

  try {
    const timeout = AbortSignal.timeout(6500);
    const combinedSignal = signal ? AbortSignal.any([signal, timeout]) : timeout;
    const response = await fetch(chatEndpoint, {
      redirect: "error",
      method: "POST",
      headers: {
        ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
        "Content-Type": "application/json",
      },
      signal: combinedSignal,
      body: JSON.stringify({
        model,
        stream: false,
        max_tokens: 220,
        temperature: 0.3,
        messages: [
          {
            role: "system",
            content:
              'Você é um diretor de arte para figurinhas retrô risograph. Receba o pedido do usuário e devolva exclusivamente JSON em uma linha: {"label":"rótulo curto em pt-BR (2 a 5 palavras, máx 45 chars)","subjectEn":"concise vivid visual description of the subject/scene in English (15-35 words), without mentioning background color, border or art style","posterText":"optional short uppercase title only if style is poster and user asked for text, else empty string"}.',
          },
          {
            role: "user",
            content: `Estilo: ${parsed.style}. Pedido: ${parsed.subject}${parsed.posterText ? ` | Texto pedido: ${parsed.posterText}` : ""}`,
          },
        ],
      }),
    });
    if (!response.ok) return fallback;
    const data = await response.json();
    const raw = data?.choices?.[0]?.message?.content;
    if (typeof raw !== "string") return fallback;
    const cleaned = raw.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start === -1 || end <= start) return fallback;
    const obj = JSON.parse(cleaned.slice(start, end + 1)) as {
      label?: unknown;
      subjectEn?: unknown;
      posterText?: unknown;
    };
    const subjectEn =
      typeof obj.subjectEn === "string" && obj.subjectEn.trim().length >= 4
        ? obj.subjectEn.trim().slice(0, 400)
        : fallback.subjectEn;
    const label =
      typeof obj.label === "string" && obj.label.trim().length >= 2
        ? cleanLabel(obj.label)
        : fallback.label;
    const posterText =
      parsed.style === "poster"
        ? parsed.posterText ||
          (typeof obj.posterText === "string" && obj.posterText.trim()
            ? obj.posterText.trim().slice(0, 28)
            : undefined)
        : undefined;
    return { subjectEn, label, posterText };
  } catch {
    return fallback;
  }
}

export function isValidImageMagic(buffer: Buffer): boolean {
  if (buffer.length < 12) return false;
  // JPEG
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return true;
  // PNG
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return true;
  }
  // WebP (RIFF....WEBP)
  if (
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return true;
  }
  return false;
}

function median(values: number[]): number {
  values.sort((a, b) => a - b);
  return values[Math.floor(values.length / 2)] ?? 0;
}

/**
 * Remove o fundo sólido externo (ex.: #141414) ao redor da borda creme do adesivo
 * usando flood-fill a partir das 4 bordas + anti-aliasing descontaminado,
 * recorta a margem vazia e codifica em WebP leve com canal alfa.
 */
export async function processStickerImage(rawBuffer: Buffer): Promise<Buffer> {
  if (!isValidImageMagic(rawBuffer)) {
    throw new Error("INVALID_IMAGE_BYTES");
  }
  const { data, info } = await sharp(rawBuffer, { limitInputPixels: 25_000_000 })
    .resize(1024, 1024, { fit: "inside", withoutEnlargement: true })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const width = info.width;
  const height = info.height;
  const totalPixels = width * height;
  const pixels = new Uint8ClampedArray(data.buffer, data.byteOffset, data.byteLength);

  // Coleta anel de 2px no perímetro para detectar transparência prévia ou cor de fundo uniforme.
  const borderR: number[] = [];
  const borderG: number[] = [];
  const borderB: number[] = [];
  let transparentBorder = 0;
  let borderCount = 0;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (x >= 2 && x < width - 2 && y >= 2 && y < height - 2) continue;
      const offset = (y * width + x) * 4;
      borderCount++;
      if (pixels[offset + 3] < 24) {
        transparentBorder++;
      } else {
        borderR.push(pixels[offset]);
        borderG.push(pixels[offset + 1]);
        borderB.push(pixels[offset + 2]);
      }
    }
  }

  const alreadyTransparent = borderCount > 0 && transparentBorder / borderCount >= 0.2;

  if (!alreadyTransparent && borderR.length > 0) {
    const bgR = median(borderR);
    const bgG = median(borderG);
    const bgB = median(borderB);

    const HARD_DIST = 26;
    const SOFT_DIST = 92;
    const HARD_DIST_SQ = HARD_DIST * HARD_DIST;
    const ERODE_RADIUS = 2;

    let matchingBorder = 0;
    for (let i = 0; i < borderR.length; i++) {
      const dr = borderR[i] - bgR;
      const dg = borderG[i] - bgG;
      const db = borderB[i] - bgB;
      if (dr * dr + dg * dg + db * db <= HARD_DIST_SQ) matchingBorder++;
    }

    // Só aplica recorte de fundo se o perímetro for majoritariamente uniforme.
    if (matchingBorder / borderR.length >= 0.68) {
      // 1) Classifica todos os pixels candidatos a fundo pela distância RGB rígida.
      const candidateBg = new Uint8Array(totalPixels);
      for (let idx = 0; idx < totalPixels; idx++) {
        const off = idx * 4;
        const dr = pixels[off] - bgR;
        const dg = pixels[off + 1] - bgG;
        const db = pixels[off + 2] - bgB;
        if (dr * dr + dg * dg + db * db <= HARD_DIST_SQ) {
          candidateBg[idx] = 1;
        }
      }

      // 2) Erosão morfológica (raio 3px) corta qualquer fresta/traço fino de nanquim
      // impedindo que o flood-fill vaze para contornos ou detalhes internos do adesivo.
      const coreBg = new Uint8Array(totalPixels);
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const idx = y * width + x;
          if (!candidateBg[idx]) continue;
          let solid = true;
          for (let dy = -ERODE_RADIUS; dy <= ERODE_RADIUS && solid; dy++) {
            const ny = y + dy;
            if (ny < 0 || ny >= height) continue;
            const row = ny * width;
            for (let dx = -ERODE_RADIUS; dx <= ERODE_RADIUS; dx++) {
              const nx = x + dx;
              if (nx < 0 || nx >= width) continue;
              if (!candidateBg[row + nx]) {
                solid = false;
                break;
              }
            }
          }
          if (solid) coreBg[idx] = 1;
        }
      }

      // 3) BFS somente no núcleo erodido conectado às 4 bordas da imagem.
      const exteriorCore = new Uint8Array(totalPixels);
      const queue = new Int32Array(totalPixels);
      let head = 0;
      let tail = 0;

      const seedCore = (x: number, y: number) => {
        const idx = y * width + x;
        if (exteriorCore[idx] || !coreBg[idx]) return;
        exteriorCore[idx] = 1;
        queue[tail++] = idx;
      };

      for (let x = 0; x < width; x++) {
        seedCore(x, 0);
        seedCore(x, height - 1);
      }
      for (let y = 1; y < height - 1; y++) {
        seedCore(0, y);
        seedCore(width - 1, y);
      }

      while (head < tail) {
        const idx = queue[head++];
        const x = idx % width;
        const y = (idx - x) / width;
        if (x > 0) seedCore(x - 1, y);
        if (x + 1 < width) seedCore(x + 1, y);
        if (y > 0) seedCore(x, y - 1);
        if (y + 1 < height) seedCore(x, y + 1);
      }

      // 3b) Também recorta bolsões de fundo sólido completamente cercados pela borda creme
      // (ex.: vão fechado entre uma estrelinha flutuante e a silhueta do adesivo), sem tocar arte interna.
      const visitedPocket = new Uint8Array(exteriorCore);
      const pocketQueue = new Int32Array(totalPixels);
      for (let startIdx = 0; startIdx < totalPixels; startIdx++) {
        if (!coreBg[startIdx] || visitedPocket[startIdx]) continue;
        let pHead = 0;
        let pTail = 0;
        visitedPocket[startIdx] = 1;
        pocketQueue[pTail++] = startIdx;
        while (pHead < pTail) {
          const cur = pocketQueue[pHead++];
          const cx = cur % width;
          const cy = (cur - cx) / width;
          const nbs = [
            cx > 0 ? cur - 1 : -1,
            cx + 1 < width ? cur + 1 : -1,
            cy > 0 ? cur - width : -1,
            cy + 1 < height ? cur + width : -1,
          ];
          for (const nb of nbs) {
            if (nb !== -1 && coreBg[nb] && !visitedPocket[nb]) {
              visitedPocket[nb] = 1;
              pocketQueue[pTail++] = nb;
            }
          }
        }
        if (pTail < 12) continue;
        // Verifica se a moldura em torno desse bolsão (a 3–4px de distância) é predominantemente creme claro.
        let rimTotal = 0;
        let rimCream = 0;
        for (let k = 0; k < pTail; k++) {
          const cur = pocketQueue[k];
          const cx = cur % width;
          const cy = (cur - cx) / width;
          const isEdge =
            (cx > 0 && !coreBg[cur - 1]) ||
            (cx + 1 < width && !coreBg[cur + 1]) ||
            (cy > 0 && !coreBg[cur - width]) ||
            (cy + 1 < height && !coreBg[cur + width]);
          if (!isEdge) continue;
          const probes = [
            [cx - 6, cy],
            [cx + 6, cy],
            [cx, cy - 6],
            [cx, cy + 6],
          ];
          for (const [px, py] of probes) {
            if (px < 0 || px >= width || py < 0 || py >= height) continue;
            const pIdx = py * width + px;
            if (candidateBg[pIdx]) continue;
            rimTotal++;
            const o = pIdx * 4;
            if (pixels[o] >= 175 && pixels[o + 1] >= 165 && pixels[o + 2] >= 145) {
              rimCream++;
            }
          }
        }
        if (rimTotal >= 10 && rimCream / rimTotal >= 0.65) {
          for (let k = 0; k < pTail; k++) {
            const cur = pocketQueue[k];
            exteriorCore[cur] = 1;
            queue[tail++] = cur;
          }
        }
      }

      // 4) Dilatação geodésica controlada (até ERODE_RADIUS + 1 passos dentro de candidateBg)
      // recupera o contorno exato ao redor da borda creme sem jamais atravessar canais finos.
      const bgMask = new Uint8Array(exteriorCore);
      let frontier = new Int32Array(tail);
      frontier.set(queue.subarray(0, tail));
      let frontierLen = tail;
      const nextFrontier = new Int32Array(totalPixels);

      for (let step = 0; step <= ERODE_RADIUS; step++) {
        let nextLen = 0;
        for (let i = 0; i < frontierLen; i++) {
          const idx = frontier[i];
          const x = idx % width;
          const y = (idx - x) / width;
          const neighbors = [
            x > 0 ? idx - 1 : -1,
            x + 1 < width ? idx + 1 : -1,
            y > 0 ? idx - width : -1,
            y + 1 < height ? idx + width : -1,
          ];
          for (const nIdx of neighbors) {
            if (nIdx !== -1 && !bgMask[nIdx] && candidateBg[nIdx]) {
              bgMask[nIdx] = 1;
              nextFrontier[nextLen++] = nIdx;
            }
          }
        }
        if (nextLen === 0) break;
        frontier = nextFrontier.slice(0, nextLen);
        frontierLen = nextLen;
      }

      // Zera alfa do fundo externo confirmado.
      for (let idx = 0; idx < totalPixels; idx++) {
        if (bgMask[idx]) pixels[idx * 4 + 3] = 0;
      }

      // 5) Suaviza e descontamina uma faixa fina (até 2px) na fronteira externa da borda creme.
      const edgeRing = new Uint8Array(totalPixels);
      for (let y = 1; y < height - 1; y++) {
        for (let x = 1; x < width - 1; x++) {
          const idx = y * width + x;
          if (bgMask[idx]) continue;
          if (
            bgMask[idx - 1] ||
            bgMask[idx + 1] ||
            bgMask[idx - width] ||
            bgMask[idx + width]
          ) {
            edgeRing[idx] = 1;
          }
        }
      }

      for (let y = 1; y < height - 1; y++) {
        for (let x = 1; x < width - 1; x++) {
          const idx = y * width + x;
          if (bgMask[idx] || edgeRing[idx]) continue;
          if (
            edgeRing[idx - 1] === 1 ||
            edgeRing[idx + 1] === 1 ||
            edgeRing[idx - width] === 1 ||
            edgeRing[idx + width] === 1
          ) {
            edgeRing[idx] = 2;
          }
        }
      }

      for (let idx = 0; idx < totalPixels; idx++) {
        if (!edgeRing[idx]) continue;
        const off = idx * 4;
        const r = pixels[off];
        const g = pixels[off + 1];
        const b = pixels[off + 2];
        const dist = Math.hypot(r - bgR, g - bgG, b - bgB);
        if (dist <= HARD_DIST) {
          pixels[off + 3] = 0;
        } else if (dist < SOFT_DIST) {
          const t = (dist - HARD_DIST) / (SOFT_DIST - HARD_DIST);
          const alpha = Math.max(0, Math.min(255, Math.round(t * 255)));
          pixels[off + 3] = alpha;
          const safeT = Math.max(0.28, t);
          pixels[off] = Math.max(0, Math.min(255, Math.round((r - (1 - t) * bgR) / safeT)));
          pixels[off + 1] = Math.max(0, Math.min(255, Math.round((g - (1 - t) * bgG) / safeT)));
          pixels[off + 2] = Math.max(0, Math.min(255, Math.round((b - (1 - t) * bgB) / safeT)));
        }
      }
    }
  }

  // Encontra bounding box opaca para recortar sobras transparentes com margem proporcional.
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (pixels[(y * width + x) * 4 + 3] > 20) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  let croppedBuffer: Buffer;
  if (maxX > minX && maxY > minY) {
    const cropW = maxX - minX + 1;
    const cropH = maxY - minY + 1;
    const pad = Math.max(8, Math.round(Math.max(cropW, cropH) * 0.035));
    const innerMax = Math.max(64, MAX_OUTPUT_EDGE - pad * 2);
    croppedBuffer = await sharp(
      Buffer.from(pixels.buffer, pixels.byteOffset, pixels.byteLength),
      { raw: { width, height, channels: 4 } },
    )
      .extract({ left: minX, top: minY, width: cropW, height: cropH })
      .resize(innerMax, innerMax, { fit: "inside", withoutEnlargement: true })
      .extend({
        top: Math.min(pad, 24),
        bottom: Math.min(pad, 24),
        left: Math.min(pad, 24),
        right: Math.min(pad, 24),
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      })
      .webp({ quality: 90, alphaQuality: 100, effort: 4 })
      .toBuffer();
  } else {
    croppedBuffer = await sharp(
      Buffer.from(pixels.buffer, pixels.byteOffset, pixels.byteLength),
      { raw: { width, height, channels: 4 } },
    )
      .resize(MAX_OUTPUT_EDGE, MAX_OUTPUT_EDGE, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 90, alphaQuality: 100, effort: 4 })
      .toBuffer();
  }

  return croppedBuffer;
}

export async function stickerWebpToPng(webpBuffer: Buffer): Promise<Buffer> {
  return sharp(webpBuffer).png({ compressionLevel: 8 }).toBuffer();
}

export class StickerProviderError extends Error {
  readonly status: number;
  readonly code: "unavailable" | "rate-limit" | "filtered" | "provider";
  readonly retryAfter: string | null;

  constructor(
    status: number,
    code: "unavailable" | "rate-limit" | "filtered" | "provider",
    retryAfter: string | null = null,
  ) {
    super(`STICKER_${code.toUpperCase()}_${status}`);
    this.status = status;
    this.code = code;
    this.retryAfter = retryAfter;
  }
}

export interface StickerGenerationTarget {
  endpoint: string;
  apiKey: string;
  model?: string;
  protocol: "nvidia-nim" | "openai-images";
  fallbackEndpoint?: string;
}

export function detectImageProtocol(endpoint: string): "nvidia-nim" | "openai-images" {
  try {
    const parsed = new URL(endpoint);
    if (
      parsed.hostname === "ai.api.nvidia.com" ||
      parsed.pathname.includes("/v1/genai/")
    ) {
      return "nvidia-nim";
    }
  } catch {
    // Fallback para OpenAI images
  }
  return "openai-images";
}

const DATA_URI_BASE64_PREFIX = /^data:image\/[a-z0-9.+-]+;base64,/i;
const MAX_BASE64_CHARS = Math.ceil((MAX_RAW_IMAGE_BYTES * 4) / 3) + 256;

function decodeBase64Image(raw: string, requireDataUri: boolean): Buffer {
  if (requireDataUri && !DATA_URI_BASE64_PREFIX.test(raw)) {
    throw new StickerProviderError(502, "provider");
  }
  const cleanB64 = raw.replace(DATA_URI_BASE64_PREFIX, "");
  if (cleanB64.length === 0 || cleanB64.length > MAX_BASE64_CHARS) {
    throw new StickerProviderError(502, "provider");
  }
  const decoded = Buffer.from(cleanB64, "base64");
  if (decoded.length === 0 || decoded.length > MAX_RAW_IMAGE_BYTES || !isValidImageMagic(decoded)) {
    throw new StickerProviderError(502, "provider");
  }
  return decoded;
}

async function callSingleImageEndpoint(options: {
  endpoint: string;
  apiKey: string;
  model?: string;
  protocol: "nvidia-nim" | "openai-images";
  prompt: string;
  signal: AbortSignal;
}): Promise<Buffer> {
  const { endpoint, apiKey, model, protocol, prompt, signal } = options;

  let body: Record<string, unknown>;
  if (protocol === "nvidia-nim") {
    const isSchnell = /schnell/i.test(endpoint);
    body = isSchnell
      ? { prompt, width: 1024, height: 1024, steps: 4, seed: 0 }
      : { prompt, mode: "base", cfg_scale: 3.5, width: 1024, height: 1024, steps: 28, seed: 0 };
  } else {
    body = {
      ...(model ? { model } : {}),
      prompt,
      size: "1024x1024",
      n: 1,
      response_format: "b64_json",
    };
  }

  const response = await fetch(endpoint, {
    redirect: "error",
    method: "POST",
    headers: {
      ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    signal,
    body: JSON.stringify(body),
  });

  if (response.status === 429) {
    throw new StickerProviderError(429, "rate-limit", response.headers.get("retry-after"));
  }
  if (response.status === 503) {
    throw new StickerProviderError(503, "unavailable", response.headers.get("retry-after"));
  }
  if (!response.ok) {
    throw new StickerProviderError(response.status, "provider");
  }

  const payload = (await response.json()) as {
    artifacts?: { base64?: unknown; finishReason?: unknown }[];
    data?: { b64_json?: unknown; url?: unknown }[];
    image?: unknown;
  };

  if (payload.artifacts?.[0]?.finishReason === "CONTENT_FILTERED") {
    throw new StickerProviderError(422, "filtered");
  }

  const b64 =
    (typeof payload.artifacts?.[0]?.base64 === "string" && payload.artifacts[0].base64) ||
    (typeof payload.data?.[0]?.b64_json === "string" && payload.data[0].b64_json) ||
    (typeof payload.image === "string" && payload.image) ||
    null;

  if (b64) {
    return decodeBase64Image(b64, false);
  }

  const remoteUrl = typeof payload.data?.[0]?.url === "string" ? payload.data[0].url : null;
  if (remoteUrl?.startsWith("data:image/")) {
    return decodeBase64Image(remoteUrl, true);
  }
  if (remoteUrl) {
    const safeUrl = await validateAiEndpoint(remoteUrl);
    if (!safeUrl) throw new StickerProviderError(502, "provider");
    const imgRes = await fetch(safeUrl.toString(), { signal });
    if (!imgRes.ok) throw new StickerProviderError(502, "provider");
    const raw = Buffer.from(await imgRes.arrayBuffer());
    if (raw.length === 0 || raw.length > MAX_RAW_IMAGE_BYTES || !isValidImageMagic(raw)) {
      throw new StickerProviderError(502, "provider");
    }
    return raw;
  }

  throw new StickerProviderError(502, "provider");
}

export async function generateStickerImageBuffer(options: {
  target: StickerGenerationTarget;
  prompt: string;
  signal: AbortSignal;
}): Promise<Buffer> {
  const { target, prompt, signal } = options;
  try {
    return await callSingleImageEndpoint({
      endpoint: target.endpoint,
      apiKey: target.apiKey,
      model: target.model,
      protocol: target.protocol,
      prompt,
      signal: AbortSignal.any([signal, AbortSignal.timeout(30_000)]),
    });
  } catch (err) {
    if (
      target.fallbackEndpoint &&
      !signal.aborted &&
      !(err instanceof StickerProviderError && err.code === "filtered")
    ) {
      console.warn(
        `[stickers] Fallback para ${target.fallbackEndpoint} após falha em ${target.endpoint}`,
      );
      return await callSingleImageEndpoint({
        endpoint: target.fallbackEndpoint,
        apiKey: target.apiKey,
        model: target.model,
        protocol: detectImageProtocol(target.fallbackEndpoint),
        prompt,
        signal: AbortSignal.any([signal, AbortSignal.timeout(18_000)]),
      });
    }
    throw err;
  }
}
