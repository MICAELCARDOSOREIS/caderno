import { jsPDF } from "jspdf";
import type { ChatMessage } from "@/shared/types/domain";
import { formatTodayPtBr, type SlideItem } from "./artifact-export";

/**
 * Remove emojis e símbolos fora da faixa Latin-1/Windows-1252 suportada pelas fontes padrão do PDF,
 * evitando glifos corrompidos na geração vetorial.
 */
function sanitizePdfText(text: string): string {
  return text
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE00}-\u{FE0F}\u{200D}]/gu, "")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\s{2,}/g, " ")
    .trim();
}

/**
 * Gera e baixa diretamente um arquivo .pdf com diagramação acadêmica/TCC (A4, margens ABNT 30/20mm).
 */
export function downloadDocumentPdf(
  title: string,
  content: string,
  filename = "documento-caderno.pdf"
): void {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = 210;
  const pageHeight = 297;
  const marginTop = 30;
  const marginBottom = 22;
  const marginLeft = 30;
  const marginRight = 20;
  const contentWidth = pageWidth - marginLeft - marginRight; // 160 mm
  const maxY = pageHeight - marginBottom;

  let y = marginTop;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > maxY) {
      doc.addPage();
      y = marginTop;
    }
  };

  // Cabeçalho inicial discreto
  doc.setFont("times", "normal");
  doc.setFontSize(9);
  doc.setTextColor(100, 100, 98);
  doc.text("CADERNO.", marginLeft, 20);
  doc.text(sanitizePdfText(formatTodayPtBr().toUpperCase()), pageWidth - marginRight, 20, {
    align: "right",
  });
  doc.setDrawColor(210, 210, 206);
  doc.setLineWidth(0.3);
  doc.line(marginLeft, 23, pageWidth - marginRight, 23);

  // Título principal estilo TCC
  const cleanTitle = sanitizePdfText(title || "Documento");
  doc.setFont("times", "bold");
  doc.setFontSize(16);
  doc.setTextColor(17, 17, 17);
  const titleLines = doc.splitTextToSize(cleanTitle, contentWidth) as string[];
  doc.text(titleLines, marginLeft, y + 2);
  y += titleLines.length * 7 + 8;

  const lines = content.split(/\r?\n/);

  // Sumário automático estilo TCC quando o documento tem 3 ou mais seções
  const tocEntries = lines
    .map((line) => line.trim().match(/^(#{1,2})\s+(.*)$/))
    .filter((m): m is RegExpMatchArray => m !== null)
    .map((m) => ({ level: m[1].length, text: sanitizePdfText(m[2]) }))
    .filter((e) => e.text.length > 0);

  if (tocEntries.length >= 3) {
    doc.setFont("times", "bold");
    doc.setFontSize(11);
    doc.setTextColor(17, 17, 17);
    doc.text("SUMÁRIO", marginLeft, y);
    y += 6;
    doc.setFont("times", "normal");
    doc.setFontSize(10.5);
    doc.setTextColor(55, 55, 53);
    for (const entry of tocEntries) {
      ensureSpace(6);
      const indent = entry.level === 2 ? marginLeft + 5 : marginLeft;
      doc.text(entry.text, indent, y);
      y += 5.2;
    }
    doc.setDrawColor(225, 225, 221);
    doc.setLineWidth(0.2);
    doc.line(marginLeft, y + 1, pageWidth - marginRight, y + 1);
    y += 7;
  }

  let tableRows: string[][] = [];

  const flushTable = () => {
    if (tableRows.length === 0) return;
    const [header, ...body] = tableRows;
    const rows = body.filter(
      (row) => !row.every((cell) => /^:?-{2,}:?$/.test(cell.trim()))
    );
    const colCount = Math.max(1, header.length);
    const colWidth = contentWidth / colCount;
    const allRows = [header, ...rows];

    y += 2;
    allRows.forEach((row, rIdx) => {
      const isHeader = rIdx === 0;
      doc.setFont("times", isHeader ? "bold" : "normal");
      doc.setFontSize(10);

      const cellWrapped = row.map((cell) =>
        doc.splitTextToSize(sanitizePdfText(cell), colWidth - 4) as string[]
      );
      const maxLines = Math.max(1, ...cellWrapped.map((l) => l.length));
      const rowHeight = maxLines * 4.8 + 4;

      ensureSpace(rowHeight);

      if (isHeader) {
        doc.setFillColor(242, 242, 240);
        doc.rect(marginLeft, y, contentWidth, rowHeight, "F");
      }

      doc.setDrawColor(200, 200, 196);
      doc.setLineWidth(0.2);
      for (let c = 0; c < colCount; c++) {
        const x = marginLeft + c * colWidth;
        doc.rect(x, y, colWidth, rowHeight);
        doc.setTextColor(17, 17, 17);
        const textLines = cellWrapped[c] ?? [""];
        doc.text(textLines, x + 2, y + 4.8);
      }

      y += rowHeight;
    });
    y += 5;
    tableRows = [];
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();

    if (trimmed.startsWith("|") && trimmed.endsWith("|")) {
      tableRows.push(trimmed.slice(1, -1).split("|"));
      continue;
    }
    flushTable();

    if (!trimmed) {
      y += 3;
      continue;
    }

    const h1 = trimmed.match(/^#\s+(.*)$/);
    const h2 = trimmed.match(/^##\s+(.*)$/);
    const h3 = trimmed.match(/^###\s+(.*)$/);
    if (h1 || h2 || h3) {
      const headingText = sanitizePdfText((h1 ?? h2 ?? h3)![1]);
      if (!headingText) continue;
      const fontSize = h1 ? 14 : h2 ? 13 : 12;
      y += 4;
      doc.setFont("times", "bold");
      doc.setFontSize(fontSize);
      doc.setTextColor(17, 17, 17);
      const wrapped = doc.splitTextToSize(headingText, contentWidth) as string[];
      ensureSpace(wrapped.length * 6 + 6);
      doc.text(wrapped, marginLeft, y);
      y += wrapped.length * 5.8 + 2.5;
      continue;
    }

    const quoteMatch = trimmed.match(/^>\s+(.*)$/);
    if (quoteMatch) {
      const quoteText = sanitizePdfText(quoteMatch[1]);
      if (!quoteText) continue;
      // Citação longa estilo ABNT (recuo de 4cm à esquerda, fonte 10pt)
      const quoteLeft = marginLeft + 25;
      const quoteWidth = pageWidth - quoteLeft - marginRight;
      doc.setFont("times", "normal");
      doc.setFontSize(10);
      doc.setTextColor(65, 65, 63);
      const wrapped = doc.splitTextToSize(quoteText, quoteWidth) as string[];
      ensureSpace(wrapped.length * 4.8 + 4);
      doc.setDrawColor(160, 160, 156);
      doc.setLineWidth(0.6);
      doc.line(quoteLeft - 3, y - 3, quoteLeft - 3, y + wrapped.length * 4.5);
      doc.text(wrapped, quoteLeft, y);
      y += wrapped.length * 4.8 + 4;
      continue;
    }

    const bulletMatch = trimmed.match(/^[-*•]\s+(.*)$/);
    const numMatch = trimmed.match(/^(\d+\.)\s+(.*)$/);
    if (bulletMatch || numMatch) {
      const marker = bulletMatch ? "•" : numMatch![1];
      const body = sanitizePdfText((bulletMatch ?? numMatch)![bulletMatch ? 1 : 2]);
      if (!body) continue;
      doc.setFont("times", "normal");
      doc.setFontSize(12);
      doc.setTextColor(25, 25, 25);
      const wrapped = doc.splitTextToSize(body, contentWidth - 8) as string[];
      ensureSpace(wrapped.length * 5.8 + 2);
      doc.text(marker, marginLeft + 2, y);
      doc.text(wrapped, marginLeft + 8, y);
      y += wrapped.length * 5.8 + 1.8;
      continue;
    }

    const paragraph = sanitizePdfText(trimmed);
    if (!paragraph) continue;
    doc.setFont("times", "normal");
    doc.setFontSize(12);
    doc.setTextColor(25, 25, 25);
    const wrapped = doc.splitTextToSize(paragraph, contentWidth) as string[];
    ensureSpace(wrapped.length * 6 + 2);
    doc.text(wrapped, marginLeft, y);
    y += wrapped.length * 6 + 2.5;
  }

  flushTable();

  // Numeração de páginas estilo ABNT (canto superior direito)
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont("times", "normal");
    doc.setFontSize(10);
    doc.setTextColor(110, 110, 108);
    doc.text(String(i), pageWidth - marginRight, 14, { align: "right" });
  }

  doc.save(filename);
}

/**
 * Gera e baixa diretamente um arquivo .pdf em formato paisagem (1 slide por página).
 */
export function downloadSlidesPdf(
  title: string,
  slides: SlideItem[],
  filename = "apresentacao-caderno.pdf"
): void {
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const pageWidth = 297;
  const pageHeight = 210;
  const marginX = 28;
  const contentWidth = pageWidth - marginX * 2;
  const safeDeckTitle = sanitizePdfText(title || "Apresentação");

  slides.forEach((slide, idx) => {
    if (idx > 0) doc.addPage();

    // Barra superior sutil
    doc.setFillColor(17, 17, 17);
    doc.rect(0, 0, pageWidth, 2, "F");

    // Cabeçalho do slide
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(110, 110, 108);
    doc.text("CADERNO.", marginX, 20);
    doc.text(
      `${String(idx + 1).padStart(2, "0")} / ${String(slides.length).padStart(2, "0")}`,
      pageWidth - marginX,
      20,
      { align: "right" }
    );
    doc.setDrawColor(228, 228, 226);
    doc.setLineWidth(0.3);
    doc.line(marginX, 24, pageWidth - marginX, 24);

    // Título do slide
    const slideTitle = sanitizePdfText(slide.title);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(24);
    doc.setTextColor(17, 17, 17);
    const titleLines = doc.splitTextToSize(slideTitle, contentWidth) as string[];
    let y = 52;
    doc.text(titleLines, marginX, y);
    y += titleLines.length * 10 + 10;

    // Tópicos
    doc.setFont("helvetica", "normal");
    doc.setFontSize(14);
    doc.setTextColor(50, 50, 48);
    for (const bullet of slide.bullets) {
      const cleanBullet = sanitizePdfText(bullet);
      if (!cleanBullet) continue;
      const wrapped = doc.splitTextToSize(cleanBullet, contentWidth - 8) as string[];
      if (y + wrapped.length * 7 > pageHeight - 28) break;
      doc.setDrawColor(190, 190, 186);
      doc.setLineWidth(0.8);
      doc.line(marginX, y - 4, marginX, y + (wrapped.length - 1) * 7 + 1);
      doc.text(wrapped, marginX + 5, y);
      y += wrapped.length * 7 + 6;
    }

    // Rodapé limpo
    doc.setDrawColor(228, 228, 226);
    doc.setLineWidth(0.3);
    doc.line(marginX, pageHeight - 20, pageWidth - marginX, pageHeight - 20);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(122, 122, 120);
    doc.text(safeDeckTitle, marginX, pageHeight - 13);
  });

  doc.save(filename);
}

/**
 * Exporta uma conversa inteira diretamente como .pdf estilo editorial limpo.
 */
export function downloadConversationPdf(
  title: string,
  messages: ChatMessage[],
  filename = "conversa-caderno.pdf"
): void {
  const formatted = messages
    .map(
      (m) =>
        `## ${m.sender === "user" ? "Você" : "Caderno IA"} (${m.timestamp})\n\n${m.content}`
    )
    .join("\n\n");
  downloadDocumentPdf(title || "Conversa", formatted, filename);
}
