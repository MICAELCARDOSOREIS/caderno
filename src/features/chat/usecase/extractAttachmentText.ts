const TEXT_EXTENSION_RE = /\.(md|txt|csv|json|js|ts|tsx|py|html|css|log)$/i;
const PDF_EXTENSION_RE = /\.pdf$/i;
const IMAGE_MIME_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);
const IMAGE_EXTENSION_RE = /\.(png|jpe?g|webp)$/i;
const MAX_ATTACHMENT_TEXT = 1200;
const MAX_PDF_PAGES = 5;
const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

export interface ExtractedAttachmentText {
  text: string;
  notice?: string;
}

export function isSupportedImageFile(file: File): boolean {
  return IMAGE_MIME_TYPES.has(file.type.toLowerCase()) || IMAGE_EXTENSION_RE.test(file.name);
}

function resolveImageMime(file: File): string {
  const mime = file.type.toLowerCase();
  if (IMAGE_MIME_TYPES.has(mime)) return mime;
  if (/\.png$/i.test(file.name)) return "image/png";
  if (/\.webp$/i.test(file.name)) return "image/webp";
  return "image/jpeg";
}

export async function readImageAsDataUrl(file: File): Promise<string | null> {
  if (!isSupportedImageFile(file) || file.size > MAX_IMAGE_BYTES) {
    return null;
  }
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return `data:${resolveImageMime(file)};base64,${btoa(binary)}`;
}

async function extractPdfText(file: File): Promise<ExtractedAttachmentText> {
  let doc: { numPages: number; getPage: (n: number) => Promise<{ getTextContent: () => Promise<{ items: unknown[] }> }>; destroy?: () => Promise<void> } | null = null;
  try {
    const bytes = await file.arrayBuffer();
    const pdf = await import("pdfjs-dist");
    pdf.GlobalWorkerOptions.workerSrc = "/api/library/worker";
    doc = await pdf.getDocument({
      data: bytes,
      maxImageSize: 16_000_000,
    }).promise;

    const totalPages = Math.min(doc.numPages, MAX_PDF_PAGES);
    const chunks: string[] = [];
    for (let pageNumber = 1; pageNumber <= totalPages; pageNumber += 1) {
      const page = await doc.getPage(pageNumber);
      const content = await page.getTextContent();
      const pageText = content.items
        .map((item) =>
          item && typeof item === "object" && "str" in item && typeof (item as { str?: unknown }).str === "string"
            ? (item as { str: string }).str
            : "",
        )
        .filter(Boolean)
        .join(" ");
      if (pageText.trim()) {
        chunks.push(pageText.trim());
      }
      if (chunks.join("\n").length >= MAX_ATTACHMENT_TEXT) {
        break;
      }
    }

    const combined = chunks.join("\n").replace(/\s+/g, " ").trim().slice(0, MAX_ATTACHMENT_TEXT);
    if (!combined) {
      return { text: "", notice: "PDF sem texto extraível" };
    }
    return { text: combined };
  } catch {
    return { text: "", notice: "PDF sem texto extraível" };
  } finally {
    await doc?.destroy?.().catch(() => {});
  }
}

/**
 * Extrai até 1200 caracteres de arquivos de texto/código ou PDFs selecionados no Chat.
 */
export async function extractAttachmentText(file: File): Promise<ExtractedAttachmentText> {
  if (file.type.startsWith("text/") || TEXT_EXTENSION_RE.test(file.name)) {
    const text = (await file.text()).slice(0, MAX_ATTACHMENT_TEXT).trim();
    return { text };
  }
  if (file.type === "application/pdf" || PDF_EXTENSION_RE.test(file.name)) {
    return extractPdfText(file);
  }
  return { text: "" };
}
