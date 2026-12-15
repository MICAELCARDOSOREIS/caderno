import type { ChatMessage } from "@/shared/types/domain";
import {
  formatTodayPtBr,
  markdownToCleanHtml,
} from "@/shared/lib/artifact-export";

export {
  buildDocumentHtml,
  buildSlidesHtml,
  downloadTextFile,
  markdownToCleanHtml,
  parseContentToSlides,
  printHtmlAsPdf,
  type ArtifactTheme,
  type SlideItem,
} from "@/shared/lib/artifact-export";

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Gera HTML editorial limpo de uma conversa para exportação em PDF via impressão.
 */
export function buildConversationPdfHtml(
  title: string,
  messages: ChatMessage[]
): string {
  const safeTitle = escapeHtml(title || "Conversa — Caderno.");
  const rows = messages
    .map(
      (msg) => `
      <article class="msg ${msg.sender}">
        <header>
          <strong>${msg.sender === "user" ? "Você" : "Caderno IA"}</strong>
          <span>${escapeHtml(msg.timestamp)}</span>
        </header>
        <div class="body">${markdownToCleanHtml(msg.content)}</div>
      </article>`
    )
    .join("\n");

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <title>${safeTitle}</title>
  <style>
    body { font-family: Inter, system-ui, sans-serif; color: #111111; margin: 40px; line-height: 1.55; }
    h1 { font-size: 24px; margin-bottom: 4px; letter-spacing: -0.02em; }
    .sub { color: #5C5C5A; font-size: 12px; margin-bottom: 28px; }
    .msg { border: 1px solid #E4E4E2; border-radius: 12px; padding: 14px 18px; margin-bottom: 14px; page-break-inside: avoid; }
    .msg.user { background: #F6F6F5; }
    header { display: flex; justify-content: space-between; font-size: 12px; color: #5C5C5A; margin-bottom: 8px; }
    .body p { font-size: 14px; margin: 0 0 8px; }
    .body p:last-child { margin-bottom: 0; }
    .body ul { margin: 6px 0 8px; padding-left: 18px; font-size: 14px; }
  </style>
</head>
<body>
  <h1>${safeTitle}</h1>
  <p class="sub">Exportado do Caderno. · ${escapeHtml(formatTodayPtBr())}</p>
  ${rows}
</body>
</html>`;
}
