import { describe, expect, it } from "vitest";
import { diagramSchema, newDiagram, pageSchema, studioText } from "./studio";
import { connections, records } from "./knowledge";
import type { CadernoState } from "../types/domain";

const baseState: CadernoState = {
  user: { name: "Micael", email: "micael@example.com", authenticated: true },
  tasks: [
    {
      id: "t1",
      title: "Revisar catálogo de arquitetura",
      subtitle: "Validar interfaces",
      category: "work",
      date: "2026-12-14",
      time: "14:00",
      completed: false,
      spaceId: "s1",
      goalId: "g1",
    },
  ],
  focus: { priorityTitle: "Estúdio", priorityDescription: "", durationMinutes: 25 },
  habits: [],
  ideas: [
    {
      id: "i1",
      title: "Catálogo modular",
      content: "Separar entidades e casos de uso",
      category: "work",
      pinned: false,
      draft: false,
      dateLabel: "Hoje",
    },
  ],
  goals: [
    {
      id: "g1",
      title: "Publicar estudo",
      description: "Concluir capítulos",
      badgeLabel: "Projeto",
      role: "work",
      current: 2,
      target: 5,
      unitLabel: "etapas",
      spaceId: "s1",
    },
  ],
  spaces: [{ id: "s1", slug: "arquitetura", name: "Arquitetura", icon: "projetos", notes: [{ id: "n1", text: "Nota base", completed: false }] }],
  library: [
    {
      id: "l1",
      title: "Mapa do catálogo",
      type: "Documento",
      subtitle: "Mapa mental",
      addedLabel: "Hoje",
      spaceId: "s1",
      tags: ["catalogo", "arquitetura"],
      studio: newDiagram([{ title: "View", items: ["Tela"], relation: "ação", reverse: "estado" }, { title: "Model", items: ["Dados"] }]),
    },
    {
      id: "l2",
      title: "Item arquivado",
      type: "Documento",
      subtitle: "",
      addedLabel: "Hoje",
      archived: true,
    },
    {
      id: "l3",
      title: "Item na lixeira",
      type: "Documento",
      subtitle: "",
      addedLabel: "Hoje",
      trashed: true,
    },
  ],
  conversations: [],
  links: [{ from: "lib:l1", to: "idea:i1" }],
};

describe("Estúdio de mapas e páginas", () => {
  it("gera diagrama com sentidos de ida e volta e exporta texto legível", () => {
    const diagram = newDiagram([
      { title: "View", items: ["Mostra tela"], relation: "ação", reverse: "estado" },
      { title: "Model", items: ["Guarda estado"], relation: "", reverse: "implementa" },
      { title: "Infra", items: ["Consulta dados"] },
    ]);
    expect(diagramSchema.safeParse(diagram).success).toBe(true);
    expect(diagram.nodes).toHaveLength(3);
    expect(diagram.nodes.map((n) => n.color)).toEqual(["marrom", "azul", "vermelho"]);
    expect(diagram.edges.map((e) => e.label)).toEqual(["ação", "estado", "implementa"]);
    const text = studioText(diagram);
    expect(text).toContain("## View");
    expect(text).toContain("View → Model · ação");
    expect(text).toContain("Model → View · estado");
    expect(text).toContain("Infra → Model · implementa");
  });

  it("valida páginas em blocos e bloqueia imagens fora do padrão seguro", () => {
    const valid = pageSchema.safeParse({
      kind: "page",
      icon: "Caderno",
      cover: "Grade",
      columns: true,
      blocks: [
        { id: "b1", type: "título", text: "Resumo" },
        { id: "b2", type: "tarefa", text: "Revisar", done: true },
        { id: "b3", type: "tabela", text: "", cells: [["Item", "Status"], ["Mapa", "OK"]] },
        { id: "b4", type: "imagem", text: "Capa", image: "data:image/png;base64,AAAA" },
      ],
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      const rendered = studioText(valid.data);
      expect(rendered).toContain("## Resumo");
      expect(rendered).toContain("- [x] Revisar");
      expect(rendered).toContain("Item | Status");
    }

    const invalidSvgImage = pageSchema.safeParse({
      kind: "page",
      icon: "Caderno",
      cover: "Papel",
      columns: false,
      blocks: [{ id: "b1", type: "imagem", text: "X", image: "data:image/svg+xml;base64,PHN2Zz4=" }],
    });
    expect(invalidSvgImage.success).toBe(false);
  });
});

describe("Grafo de conhecimento", () => {
  it("ignora itens arquivados ou na lixeira e ordena vínculos manuais, diretos e sugestões", () => {
    const list = records(baseState);
    expect(list.some((n) => n.key === "lib:l2" || n.key === "lib:l3")).toBe(false);
    const center = list.find((n) => n.key === "lib:l1")!;
    expect(center.kind).toBe("Mapa");

    const related = connections(list, baseState.links, center);
    const manual = related.find((r) => r.node.key === "idea:i1");
    const direct = related.find((r) => r.node.key === "space:s1");
    const suggestion = related.find((r) => r.node.key === "task:t1");

    expect(manual).toMatchObject({ manual: true, weight: 3 });
    expect(direct).toMatchObject({ direct: true, manual: false, weight: 2 });
    expect(suggestion?.manual).toBe(false);
    expect(suggestion?.direct).toBe(false);
    expect(suggestion?.weight).toBe(1);
    expect(suggestion?.common).toContain("catalogo");
    expect(related[0].node.key).toBe("idea:i1");
  });
});
