import { DataSourceError, ValidationError } from "@/shared/model/errors/DomainErrors";
import type { IdeaItem } from "@/shared/types/domain";
import { MemoryIdeasDataSource } from "../infra/MemoryIdeasDataSource";
import { IdeasUseCases } from "../usecase/IdeasUseCases";

function makeIdea(overrides: Partial<IdeaItem> = {}): IdeaItem {
  return {
    id: "idea-1",
    title: "Arquitetura limpa para Ideias",
    content: "Separar regras de negócio do componente React.",
    category: "work",
    pinned: false,
    draft: false,
    dateLabel: "15 dez",
    ...overrides,
  };
}

describe("IdeasUseCases", () => {
  it("valida criação e edição de ideias normalizando campos e rejeitando inválidos com ValidationError", () => {
    const useCases = new IdeasUseCases(new MemoryIdeasDataSource());

    const created = useCases.prepareCreateIdea({
      title: "  Nova ideia útil  ",
      content: "  Descrição detalhada  ",
      category: "personal",
      pinned: true,
      draft: false,
      spaceId: "  space-1 ",
      tags: [" #Foco ", "foco", "Planejamento"],
    });

    expect(created).toEqual({
      title: "Nova ideia útil",
      content: "Descrição detalhada",
      category: "personal",
      pinned: true,
      draft: false,
      spaceId: "space-1",
    });

    expect(() =>
      useCases.prepareCreateIdea({
        title: "   ",
        content: "Sem título",
        category: "work",
      }),
    ).toThrow(ValidationError);

    expect(() =>
      useCases.prepareUpdateIdea({
        title: "",
      }),
    ).toThrow(ValidationError);

    expect(
      useCases.prepareUpdateIdea({
        title: "  Título revisado ",
        draft: true,
      }),
    ).toEqual({
      title: "Título revisado",
      draft: true,
    });
  });

  it("valida e normaliza tags rejeitando formatos inválidos ou excesso com ValidationError", () => {
    const useCases = new IdeasUseCases(new MemoryIdeasDataSource());

    expect(useCases.validateTags([" #Produto ", "produto", "UX-UI"])).toEqual([
      "produto",
      "ux-ui",
    ]);

    expect(() => useCases.validateTags(["   "])).toThrow(ValidationError);
    expect(() => useCases.validateTags(["tag inválida!"])).toThrow(ValidationError);
    expect(() => useCases.validateTags(["a".repeat(31)])).toThrow(ValidationError);
    expect(() =>
      useCases.validateTags(Array.from({ length: 11 }, (_, i) => `tag-${i}`)),
    ).toThrow(ValidationError);
  });

  it("filtra sem acentos, agrupa em Fixada/Recentes e ordena ideias", () => {
    const useCases = new IdeasUseCases(new MemoryIdeasDataSource());
    const idea1 = makeIdea({ id: "i-1", title: "Revisão semanal", content: "Lista de ações", pinned: true });
    const idea2 = makeIdea({ id: "i-2", title: "Leituras de férias", content: "Livros técnicos", draft: true });
    const idea3 = makeIdea({ id: "i-3", title: "Anotação rápida", content: "Sem pressa" });

    const bySearch = useCases.filterIdeas([idea1, idea2, idea3], {
      query: "revisao",
    });
    expect(bySearch).toEqual([idea1]);

    const sortedAlpha = useCases.filterIdeas([idea1, idea2, idea3], {
      sortBy: "title_asc",
    });
    expect(sortedAlpha.map((item) => item.id)).toEqual(["i-3", "i-2", "i-1"]);

    const groupedAll = useCases.groupIdeas([idea1, idea2, idea3], {
      filter: "all",
    });
    expect(groupedAll.pinned).toEqual([idea1]);
    expect(groupedAll.recent).toEqual([idea2, idea3]);

    const groupedDrafts = useCases.groupIdeas([idea1, idea2, idea3], {
      filter: "drafts",
    });
    expect(groupedDrafts.pinned).toEqual([]);
    expect(groupedDrafts.recent).toEqual([idea2]);
  });

  it("prepara importação Markdown e rejeita arquivos sem título válido", () => {
    const useCases = new IdeasUseCases(new MemoryIdeasDataSource());

    const imported = useCases.prepareMarkdownImport({
      fileName: "notas.md",
      rawText: "# Ideia do Markdown\n\nPrimeiro parágrafo\nSegundo parágrafo",
    });
    expect(imported).toEqual({
      title: "Ideia do Markdown",
      content: "Primeiro parágrafo\nSegundo parágrafo",
      category: "personal",
      pinned: false,
      draft: false,
    });

    expect(() =>
      useCases.prepareMarkdownImport({
        fileName: ".md",
        rawText: "Sem heading",
      }),
    ).toThrow(ValidationError);
  });

  it("promove ideia para tarefa e meta validando invariantes com ValidationError", () => {
    const useCases = new IdeasUseCases(new MemoryIdeasDataSource());
    const idea = makeIdea({
      title: "Lançar protótipo",
      content: "Publicar versão inicial para testes internos.",
      category: "work",
      spaceId: "space-proj",
    });

    expect(
      useCases.promoteToTask({
        idea,
        date: "2026-12-16",
        time: "14:30",
      }),
    ).toEqual({
      title: "Lançar protótipo",
      subtitle: "Publicar versão inicial para testes internos.",
      category: "work",
      date: "2026-12-16",
      time: "14:30",
      spaceId: "space-proj",
    });

    expect(() =>
      useCases.promoteToTask({
        idea,
        date: "16/12/2026",
      }),
    ).toThrow(ValidationError);

    expect(
      useCases.promoteToGoal({
        idea,
        target: 5,
        unitLabel: "entregas",
      }),
    ).toEqual({
      title: "Lançar protótipo",
      description: "Publicar versão inicial para testes internos.",
      badgeLabel: "Projeto",
      role: "work",
      current: 0,
      target: 5,
      unitLabel: "entregas",
      spaceId: "space-proj",
    });

    expect(() =>
      useCases.promoteToGoal({
        idea,
        target: 0,
      }),
    ).toThrow(ValidationError);
  });

  it("executa ciclo completo no MemoryIdeasDataSource e lança DataSourceError quando ausente", async () => {
    const useCases = new IdeasUseCases(new MemoryIdeasDataSource());

    const created = await useCases.createIdea({
      title: "Ideia em memória",
      content: "Conteúdo inicial",
      category: "personal",
    });
    expect(created.id).toBe("idea-mem-1");
    expect(await useCases.listIdeas()).toHaveLength(1);

    const pinned = await useCases.togglePinIdea(created.id);
    expect(pinned.pinned).toBe(true);

    const updated = await useCases.updateIdea(created.id, {
      title: "Ideia atualizada",
      draft: true,
    });
    expect(updated.title).toBe("Ideia atualizada");
    expect(updated.draft).toBe(true);

    await useCases.deleteIdea(created.id);
    expect(await useCases.listIdeas()).toHaveLength(0);

    await expect(useCases.deleteIdea("inexistente")).rejects.toThrow(
      DataSourceError,
    );
  });
});
