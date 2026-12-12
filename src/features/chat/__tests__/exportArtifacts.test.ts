import { describe, expect, it } from "vitest";
import {
  buildConversationPdfHtml,
  buildDocumentHtml,
  buildSlidesHtml,
  parseContentToSlides,
} from "../exportArtifacts";

describe("exportArtifacts (Slides & PDF)", () => {
  it("converte resposta estruturada em slides individuais", () => {
    const content = [
      "## Slide 1: Contexto",
      "- Objetivo principal",
      "- Prazo de 7 dias",
      "## Slide 2: Execução",
      "- Bloco diário às 19:00",
    ].join("\n");

    const slides = parseContentToSlides("Plano de estudos", content);
    expect(slides).toHaveLength(2);
    expect(slides[0].title).toBe("Slide 1: Contexto");
    expect(slides[0].bullets).toEqual(["Objetivo principal", "Prazo de 7 dias"]);
    expect(slides[1].title).toBe("Slide 2: Execução");
  });

  it("gera HTML autônomo de slides e documento PDF com escape seguro", () => {
    const slides = [{ title: "Capa <script>", bullets: ["Item 1"] }];
    const slidesHtml = buildSlidesHtml("Deck", slides);
    expect(slidesHtml).toContain("Capa &lt;script&gt;");
    expect(slidesHtml).toContain("@media print");

    const pdfHtml = buildConversationPdfHtml("Conversa Teste", [
      { id: "1", sender: "user", content: "Oi", timestamp: "10:00" },
      { id: "2", sender: "assistant", content: "Olá!", timestamp: "10:01" },
    ]);
    expect(pdfHtml).toContain("Conversa Teste");
    expect(pdfHtml).toContain("Caderno IA");
  });

  it("gera documento editorial HTML com suporte a títulos e tabelas Markdown", () => {
    const doc = [
      "## Resumo",
      "| Etapa | Prazo |",
      "| --- | --- |",
      "| Planejamento | Hoje |",
    ].join("\n");

    const html = buildDocumentHtml("Relatório Semanal", doc, "editorial");
    expect(html).toContain("Relatório Semanal");
    expect(html).toContain("<h2>Resumo</h2>");
    expect(html).toContain("<table><thead><tr>");
    expect(html).toContain("<td>Planejamento</td>");
  });
});
