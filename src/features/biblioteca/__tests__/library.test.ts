import { describe, it, expect } from "vitest";
import { matches, catalog, duplicate } from "../library";
import { excerpts } from "../Study";
const doc = {
  title: "Gestão",
  subtitle: "Livro",
  type: "Documento" as const,
  id: "1",
  addedLabel: "hoje",
  content: "Conteúdo privado",
  url: "https://exemplo.org/abc",
};
describe("Catálogo", () => {
  it("procura trechos, etiquetas, domínios e títulos normalizados", () => {
    expect(matches({ ...doc, tags: ["saúde"] }, "conteudo saude exemplo")).toBe(
      true,
    );
    expect(duplicate(doc, { title: " gestao " })).toBe(true);
    expect(catalog.safeParse([{ ...doc, url: "javascript:x" }]).success).toBe(
      false,
    );
  });
  it("seleciona trechos relevantes dentro do limite do Chat", () => {
    const text = excerpts(
      [{ ...doc, content: "a".repeat(40000) + "conceito final" }],
      "conceito",
    );
    expect(text).toContain("conceito final");
    expect(text.length).toBeLessThanOrEqual(18000);
  });
});
