import type { LibraryItem } from "@/shared/types/domain";
export const fileUrl = (id: string) =>
  "/api/library/files?id=" + encodeURIComponent(id);
export async function pdfDocument(bytes: ArrayBuffer) {
  const pdf = await import("pdfjs-dist");
  pdf.GlobalWorkerOptions.workerSrc = "/api/library/worker";
  return pdf.getDocument({
    data: bytes,
    maxImageSize: 16000000,
  }).promise;
}
export async function attach(
  file: File,
  email: string,
): Promise<Partial<LibraryItem>> {
  if (file.size > 15 * 1024 ** 2 || !file.size)
    throw Error("Escolha um arquivo não vazio de até 15 MB.");
  let content = "",
    pages,
    truncated = false;
  const limit = 60000;
  if (/\.pdf$/i.test(file.name)) {
    const doc = await pdfDocument(await file.arrayBuffer());
    try {
      pages = doc.numPages;
      for (let n = 1; n <= pages; n++) {
        if (content.length >= limit || n > 200) {
          truncated = true;
          break;
        }
        const page = await doc.getPage(n);
        const text = await page.getTextContent();
        content +=
          "\n[p. " +
          n +
          "] " +
          text.items.map((i) => ("str" in i ? i.str : "")).join(" ");
        page.cleanup();
      }
    } finally {
      await doc.destroy();
    }
  } else if (/\.docx$/i.test(file.name)) {
    content = await docxText(await file.arrayBuffer());
  } else if (/\.(md|txt|markdown)$/i.test(file.name))
    content = await file.text();
  else throw Error("Use PDF, DOCX, Markdown ou TXT.");
  const res = await fetch("/api/library/files", {
    method: "POST",
    headers: { "X-Library-Account": encodeURIComponent(email) },
    body: file,
  });
  if (!res.ok)
    throw Error(
      res.status === 413
        ? "Limite de 150 MB por conta atingido."
        : "Não foi possível salvar o arquivo nesta conta.",
    );
  return {
    fileName: file.name,
    fileId: (await res.json()).id,
    content: content.slice(0, limit),
    pages,
    truncated: truncated || content.length > limit,
  };
}

export async function docxText(bytes: ArrayBuffer) {
  const { unzipSync, strFromU8 } = await import("fflate");
  const part = unzipSync(new Uint8Array(bytes), {
    filter: (e) => e.name === "word/document.xml" && e.originalSize < 8000000,
  })["word/document.xml"];
  if (!part) throw Error("DOCX inválido ou muito grande.");
  const xml = new DOMParser().parseFromString(
    strFromU8(part),
    "application/xml",
  );
  const content = Array.from(
    xml.getElementsByTagNameNS("*", "p"),
    (p) => p.textContent,
  ).join("\n");
  if (!content.trim()) throw Error("DOCX sem texto legível.");
  return content;
}

export async function loadDocumentText(item: LibraryItem, signal: AbortSignal) {
  if (!item.fileId || (item.content !== undefined && !item.truncated)) return item.content ?? "";
  const response = await fetch(fileUrl(item.fileId), { signal });
  if (!response.ok) throw Error();
  if (/\.docx$/i.test(item.fileName || "")) return docxText(await response.arrayBuffer());
  return response.text();
}
