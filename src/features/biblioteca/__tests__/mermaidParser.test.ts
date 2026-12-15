import { DEFAULT_MERMAID_CODE, parseMermaid } from "../usecase/mermaidParser";

describe("mermaidParser", () => {
  it("interpreta flowchart com formas, setas e rótulos", () => {
    const parsed = parseMermaid(DEFAULT_MERMAID_CODE);
    expect(parsed.error).toBeUndefined();
    expect(parsed.kind).toBe("flowchart");
    expect(parsed.direction).toBe("LR");
    expect(parsed.nodes).toHaveLength(5);
    expect(parsed.nodes.find(n => n.id === "B")?.shape).toBe("diamond");
    expect(parsed.nodes.find(n => n.id === "E")?.shape).toBe("circle");
    expect(parsed.edges.find(e => e.from === "B" && e.to === "C")?.label).toBe("Sim");
  });

  it("interpreta sequenceDiagram com participantes e mensagens", () => {
    const parsed = parseMermaid(`sequenceDiagram
      participant U as Usuário
      participant C as Caderno
      U->>C: Salvar nota
      C-->>U: Confirmado`);
    expect(parsed.error).toBeUndefined();
    expect(parsed.kind).toBe("sequence");
    expect(parsed.participants).toHaveLength(2);
    expect(parsed.messages).toHaveLength(2);
    expect(parsed.messages?.[1].dashed).toBe(true);
  });

  it("interpreta mindmap indentado com raízes e filhos", () => {
    const parsed = parseMermaid(`mindmap
      root(Projeto)
        Pesquisa
          Entrevistas
        Entrega`);
    expect(parsed.error).toBeUndefined();
    expect(parsed.kind).toBe("mindmap");
    expect(parsed.nodes).toHaveLength(4);
    expect(parsed.edges).toHaveLength(3);
  });

  it("retorna mensagem orientativa quando o código está vazio", () => {
    const parsed = parseMermaid("   \n  ");
    expect(parsed.error).toBeTruthy();
  });
});
