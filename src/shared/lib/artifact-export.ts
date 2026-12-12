export interface SlideItem {
  title: string;
  bullets: string[];
}

export type ArtifactTheme = "editorial" | "studio";

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatInlineHtml(text: string): string {
  return escapeHtml(text)
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/==([^=]+)==/g, "<mark>$1</mark>")
    .replace(/`([^`]+)`/g, "<code>$1</code>");
}

export function formatTodayPtBr(): string {
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(new Date());
}

/**
 * Converte Markdown simples (títulos, listas, citações, tabelas e parágrafos)
 * em HTML semântico limpo para leitura, PDF e Word.
 */
export function markdownToCleanHtml(content: string): string {
  const lines = content.split(/\r?\n/);
  const out: string[] = [];
  let inList = false;
  let tableRows: string[][] = [];

  const flushList = () => {
    if (inList) {
      out.push("</ul>");
      inList = false;
    }
  };

  const flushTable = () => {
    if (tableRows.length === 0) return;
    const [header, ...body] = tableRows;
    const rows = body.filter(
      (row) => !row.every((cell) => /^:?-{2,}:?$/.test(cell.trim()))
    );
    out.push("<table><thead><tr>");
    for (const cell of header) {
      out.push(`<th>${formatInlineHtml(cell.trim())}</th>`);
    }
    out.push("</tr></thead><tbody>");
    for (const row of rows) {
      out.push("<tr>");
      for (const cell of row) {
        out.push(`<td>${formatInlineHtml(cell.trim())}</td>`);
      }
      out.push("</tr>");
    }
    out.push("</tbody></table>");
    tableRows = [];
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();

    if (trimmed.startsWith("|") && trimmed.endsWith("|")) {
      flushList();
      const cells = trimmed.slice(1, -1).split("|");
      tableRows.push(cells);
      continue;
    }
    flushTable();

    if (!trimmed) {
      flushList();
      continue;
    }

    const h3 = trimmed.match(/^###\s+(.*)$/);
    if (h3) {
      flushList();
      out.push(`<h3>${formatInlineHtml(h3[1])}</h3>`);
      continue;
    }

    const h2 = trimmed.match(/^##\s+(.*)$/);
    if (h2) {
      flushList();
      out.push(`<h2>${formatInlineHtml(h2[1])}</h2>`);
      continue;
    }

    const h1 = trimmed.match(/^#\s+(.*)$/);
    if (h1) {
      flushList();
      out.push(`<h1>${formatInlineHtml(h1[1])}</h1>`);
      continue;
    }

    const quote = trimmed.match(/^>\s+(.*)$/);
    if (quote) {
      flushList();
      out.push(`<blockquote>${formatInlineHtml(quote[1])}</blockquote>`);
      continue;
    }

    const listMatch =
      trimmed.match(/^[-*•]\s+(.*)$/) ?? trimmed.match(/^\d+\.\s+(.*)$/);
    if (listMatch) {
      if (!inList) {
        out.push("<ul>");
        inList = true;
      }
      out.push(`<li>${formatInlineHtml(listMatch[1])}</li>`);
      continue;
    }

    flushList();
    out.push(`<p>${formatInlineHtml(trimmed)}</p>`);
  }

  flushList();
  flushTable();
  return out.join("\n");
}

/**
 * Converte um texto estruturado em uma sequência de slides.
 */
export function parseContentToSlides(
  deckTitle: string,
  content: string
): SlideItem[] {
  const lines = content
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    return [{ title: deckTitle || "Apresentação", bullets: ["Sem conteúdo."] }];
  }

  const sections: SlideItem[] = [];
  let current: SlideItem | null = null;

  for (const line of lines) {
    const headingMatch =
      line.match(/^#{1,3}\s+(.*)$/) ??
      line.match(/^(?:Slide\s+\d+\s*[:\-–]\s*)(.*)$/i) ??
      line.match(/^\*\*([^*]{3,80})\*\*:?$/);

    if (headingMatch) {
      if (current) sections.push(current);
      current = {
        title: headingMatch[1].replace(/\*\*/g, "").trim(),
        bullets: [],
      };
      continue;
    }

    const cleanBullet = line
      .replace(/^[-*•]\s+/, "")
      .replace(/^\d+\.\s+/, "")
      .replace(/\*\*/g, "")
      .trim();

    if (!current) {
      const fallbackTitle =
        deckTitle && deckTitle !== "Nova conversa" ? deckTitle : "Visão geral";
      current = { title: fallbackTitle, bullets: [] };
    }
    current.bullets.push(cleanBullet);
  }

  if (current) sections.push(current);

  if (sections.length === 1 && sections[0].bullets.length > 5) {
    const all = sections[0].bullets;
    const chunked: SlideItem[] = [];
    for (let i = 0; i < all.length; i += 4) {
      chunked.push({
        title:
          i === 0
            ? sections[0].title
            : `${sections[0].title} (${Math.floor(i / 4) + 1})`,
        bullets: all.slice(i, i + 4),
      });
    }
    return chunked;
  }

  return sections;
}

/**
 * Gera um documento HTML editorial profissional (pronto para leitura, PDF ou .doc).
 */
export function buildDocumentHtml(
  title: string,
  content: string,
  theme: ArtifactTheme = "editorial"
): string {
  const safeTitle = escapeHtml(title || "Documento — Caderno.");
  const dateLabel = escapeHtml(formatTodayPtBr());
  const bodyHtml = markdownToCleanHtml(content);
  const isLight = theme === "editorial";

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${safeTitle}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      background: ${isLight ? "#F6F6F5" : "#121212"};
      color: ${isLight ? "#111111" : "#F5F5F5"};
      margin: 0;
      padding: 40px 20px;
      line-height: 1.65;
      -webkit-font-smoothing: antialiased;
    }
    .page {
      max-width: 760px;
      margin: 0 auto;
      background: ${isLight ? "#FFFFFF" : "#1A1A1A"};
      border: 1px solid ${isLight ? "#E4E4E2" : "#2A2A2A"};
      border-radius: 16px;
      padding: 56px 60px;
    }
    .doc-header {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      border-bottom: 1px solid ${isLight ? "#E4E4E2" : "#2A2A2A"};
      padding-bottom: 16px;
      margin-bottom: 32px;
      font-size: 12px;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      color: ${isLight ? "#5C5C5A" : "#979795"};
    }
    .doc-title {
      font-size: 30px;
      font-weight: 700;
      letter-spacing: -0.025em;
      line-height: 1.2;
      margin: 0 0 28px;
    }
    h1 { font-size: 22px; margin: 28px 0 12px; letter-spacing: -0.015em; }
    h2 { font-size: 18px; margin: 24px 0 10px; letter-spacing: -0.01em; }
    h3 { font-size: 15px; margin: 18px 0 8px; }
    p { margin: 0 0 14px; font-size: 15px; color: ${isLight ? "#222220" : "#E4E4E2"}; }
    ul { margin: 0 0 18px; padding-left: 20px; }
    li { margin-bottom: 8px; font-size: 15px; color: ${isLight ? "#222220" : "#E4E4E2"}; }
    blockquote {
      margin: 18px 0;
      padding: 12px 18px;
      border-left: 3px solid ${isLight ? "#111111" : "#E89B54"};
      background: ${isLight ? "#F6F6F5" : "#222222"};
      font-size: 14px;
      color: ${isLight ? "#444442" : "#D4D4D2"};
    }
    code {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 0.88em;
      background: ${isLight ? "#F2F2F0" : "#262626"};
      padding: 2px 6px;
      border-radius: 5px;
    }
    mark {
      background: #FEF08A;
      color: #111111;
      padding: 1px 4px;
      border-radius: 4px;
    }
    table { width: 100%; border-collapse: collapse; margin: 20px 0; font-size: 14px; }
    th, td {
      border: 1px solid ${isLight ? "#E4E4E2" : "#2A2A2A"};
      padding: 10px 12px;
      text-align: left;
    }
    th {
      background: ${isLight ? "#F6F6F5" : "#222222"};
      font-weight: 600;
      font-size: 12px;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
    @media print {
      body { background: #FFFFFF; color: #111111; padding: 0; }
      .page { border: none; border-radius: 0; padding: 0; max-width: 100%; background: #FFFFFF; }
      p, li { color: #111111; }
    }
  </style>
</head>
<body>
  <article class="page">
    <header class="doc-header">
      <span>Caderno.</span>
      <span>${dateLabel}</span>
    </header>
    <h1 class="doc-title">${safeTitle}</h1>
    ${bodyHtml}
  </article>
</body>
</html>`;
}

/**
 * Gera um arquivo HTML autônomo de slides com design editorial e navegação por teclado.
 */
export function buildSlidesHtml(
  title: string,
  slides: SlideItem[],
  theme: ArtifactTheme = "editorial"
): string {
  const safeTitle = escapeHtml(title || "Apresentação — Caderno.");
  const isLight = theme === "editorial";

  const slidesMarkup = slides
    .map((slide, index) => {
      const pct = Math.round(((index + 1) / slides.length) * 100);
      const num = String(index + 1).padStart(2, "0");
      const total = String(slides.length).padStart(2, "0");
      return `
      <section class="slide ${index === 0 ? "active" : ""}" data-index="${index}">
        <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
        <header class="slide-meta">
          <span>Caderno.</span>
          <span class="num">${num} / ${total}</span>
        </header>
        <div class="slide-body">
          <h1>${escapeHtml(slide.title)}</h1>
          ${
            slide.bullets.length > 0
              ? `<ul>${slide.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join("")}</ul>`
              : ""
          }
        </div>
        <footer class="slide-footer">${safeTitle}</footer>
      </section>`;
    })
    .join("\n");

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${safeTitle}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: Inter, system-ui, -apple-system, sans-serif;
      background: ${isLight ? "#EFEFED" : "#121212"};
      color: ${isLight ? "#111111" : "#F5F5F5"};
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 24px;
    }
    .deck { width: 100%; max-width: 980px; }
    .slide {
      display: none;
      position: relative;
      overflow: hidden;
      background: ${isLight ? "#FFFFFF" : "#1A1A1A"};
      border: 1px solid ${isLight ? "#E4E4E2" : "#2A2A2A"};
      border-radius: 16px;
      padding: 56px 64px 40px;
      min-height: 540px;
      flex-direction: column;
      justify-content: space-between;
    }
    .slide.active { display: flex; }
    .progress-track {
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      height: 3px;
      background: ${isLight ? "#E4E4E2" : "#2A2A2A"};
    }
    .progress-fill {
      height: 100%;
      background: ${isLight ? "#111111" : "#F5F5F5"};
    }
    .slide-meta {
      display: flex;
      justify-content: space-between;
      font-size: 12px;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: ${isLight ? "#5C5C5A" : "#979795"};
    }
    .num { font-variant-numeric: tabular-nums; }
    .slide-body { flex: 1; display: flex; flex-direction: column; justify-content: center; padding: 24px 0; }
    h1 { font-size: 38px; font-weight: 700; line-height: 1.15; margin-bottom: 28px; letter-spacing: -0.03em; }
    ul { list-style: none; display: grid; gap: 14px; }
    li {
      font-size: 19px;
      line-height: 1.5;
      color: ${isLight ? "#333331" : "#D4D4D2"};
      padding-left: 18px;
      border-left: 2px solid ${isLight ? "#D0D0CC" : "#3A3A3A"};
    }
    .slide-footer {
      font-size: 12px;
      color: #7A7A78;
      border-top: 1px solid ${isLight ? "#E4E4E2" : "#2A2A2A"};
      padding-top: 14px;
    }
    .controls {
      margin-top: 18px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      color: ${isLight ? "#5C5C5A" : "#B5B5B2"};
      font-size: 13px;
    }
    button {
      background: ${isLight ? "#FFFFFF" : "#222222"};
      color: ${isLight ? "#111111" : "#F5F5F5"};
      border: 1px solid ${isLight ? "#D4D4D0" : "#2A2A2A"};
      border-radius: 999px;
      padding: 8px 18px;
      cursor: pointer;
      font-size: 13px;
      font-weight: 500;
    }
    button:hover { opacity: 0.85; }
    @media print {
      body { background: #FFFFFF; color: #111111; padding: 0; display: block; }
      .controls { display: none; }
      .slide {
        display: flex !important;
        background: #FFFFFF;
        color: #111111;
        border: none;
        border-radius: 0;
        min-height: 92vh;
        page-break-after: always;
      }
      li { color: #222222; border-left-color: #CCCCCC; }
    }
  </style>
</head>
<body>
  <main class="deck">
    ${slidesMarkup}
    <div class="controls">
      <button type="button" onclick="move(-1)">← Anterior</button>
      <span>Use ← e → para navegar</span>
      <button type="button" onclick="move(1)">Próximo →</button>
    </div>
  </main>
  <script>
    let current = 0;
    const slides = Array.from(document.querySelectorAll(".slide"));
    function show(idx) {
      current = Math.max(0, Math.min(slides.length - 1, idx));
      slides.forEach((s, i) => s.classList.toggle("active", i === current));
    }
    function move(delta) { show(current + delta); }
    window.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight" || e.key === " ") move(1);
      if (e.key === "ArrowLeft") move(-1);
    });
  </script>
</body>
</html>`;
}

/**
 * Abre a caixa de diálogo de impressão/PDF do navegador usando um iframe oculto.
 */
export function printHtmlAsPdf(html: string): void {
  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc) {
    iframe.remove();
    return;
  }

  doc.open();
  doc.write(html);
  doc.close();

  window.setTimeout(() => {
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    window.setTimeout(() => iframe.remove(), 1000);
  }, 150);
}

export function downloadTextFile(
  filename: string,
  content: string,
  mimeType: string
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
