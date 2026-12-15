import {
  DataSourceError,
  ValidationError,
} from "@/shared/model/errors/DomainErrors";
import type {
  AgendaTask,
  CustomSpace,
  GoalItem,
  IdeaItem,
  LibraryItem,
} from "@/shared/types/domain";
import { MemorySpacesDataSource } from "../infra/MemorySpacesDataSource";
import { SpacesUseCases } from "../usecase/SpacesUseCases";

function makeSpace(overrides: Partial<CustomSpace> = {}): CustomSpace {
  return {
    id: "space-1",
    slug: "estudos-ia",
    name: "Estudos IA",
    icon: "ideias",
    notes: [],
    ...overrides,
  };
}

describe("SpacesUseCases", () => {
  it("resolve espaço por slug ignorando espaços em branco", () => {
    const useCases = new SpacesUseCases(new MemorySpacesDataSource());
    const spaces = [makeSpace()];

    expect(useCases.resolveSpaceBySlug(spaces, "estudos-ia")?.id).toBe("space-1");
    expect(useCases.resolveSpaceBySlug(spaces, "  estudos-ia  ")?.id).toBe(
      "space-1",
    );
    expect(useCases.resolveSpaceBySlug(spaces, "inexistente")).toBeNull();
    expect(useCases.resolveSpaceBySlug(spaces, "   ")).toBeNull();
  });

  it("agrega tarefas, metas, ideias e biblioteca vinculados, ignorando biblioteca arquivada ou na lixeira", () => {
    const useCases = new SpacesUseCases(new MemorySpacesDataSource());
    const space = makeSpace({ id: "space-1", icon: "projetos" });

    const tasks: AgendaTask[] = [
      {
        id: "t-1",
        title: "Revisar arquitetura",
        subtitle: "",
        category: "work",
        date: "2026-12-15",
        time: "09:00",
        completed: false,
        spaceId: "space-1",
      },
      {
        id: "t-2",
        title: "Outra tarefa",
        subtitle: "",
        category: "personal",
        date: "2026-12-15",
        time: "14:00",
        completed: true,
      },
    ];
    const goals: GoalItem[] = [
      {
        id: "g-1",
        title: "Concluir módulo",
        description: "",
        badgeLabel: "Projeto",
        role: "work",
        current: 1,
        target: 4,
        unitLabel: "etapas",
        spaceId: "space-1",
      },
    ];
    const ideas: IdeaItem[] = [
      {
        id: "i-1",
        title: "Separar camadas",
        content: "MVVM",
        category: "work",
        pinned: false,
        draft: false,
        dateLabel: "Hoje",
        spaceId: "space-1",
      },
    ];
    const library: LibraryItem[] = [
      {
        id: "l-1",
        type: "Documento",
        title: "ADR-008",
        subtitle: "Arquitetura",
        addedLabel: "Hoje",
        spaceId: "space-1",
      },
      {
        id: "l-2",
        type: "Link",
        title: "Arquivado",
        subtitle: "",
        addedLabel: "Ontem",
        spaceId: "space-1",
        archived: true,
      },
      {
        id: "l-3",
        type: "Livro",
        title: "Na lixeira",
        subtitle: "",
        addedLabel: "Ontem",
        spaceId: "space-1",
        trashed: true,
      },
    ];

    const snapshot = { tasks, goals, ideas, library };
    const linked = useCases.getLinkedItems("space-1", snapshot);

    expect(linked.tasks).toHaveLength(1);
    expect(linked.goals).toHaveLength(1);
    expect(linked.ideas).toHaveLength(1);
    expect(linked.library).toHaveLength(1);
    expect(linked.library[0].id).toBe("l-1");

    const summary = useCases.computeSpaceSummary(
      [
        { id: "n-1", text: "Anotação 1", completed: true },
        { id: "n-2", text: "Anotação 2", completed: false },
      ],
      linked,
    );

    expect(summary).toEqual({
      totalNotes: 2,
      completedNotes: 1,
      pendingNotes: 1,
      tasksCount: 1,
      goalsCount: 1,
      ideasCount: 1,
      libraryCount: 1,
      totalLinked: 4,
    });

    const availableTasks = useCases.getAvailableLinkOptions(
      "space-1",
      "task",
      snapshot,
    );
    expect(availableTasks).toEqual([
      { id: "t-2", label: "Outra tarefa (14:00)" },
    ]);

    const shortcuts = useCases.buildRelatedShortcuts(space, snapshot);
    expect(shortcuts[0]).toMatchObject({
      href: "/agenda",
      countLabel: "1 neste espaço",
      highlighted: true,
    });

    const branches = useCases.buildMindMapBranches(
      [{ id: "n-1", text: "Item concluído", completed: true }],
      linked,
    );
    expect(branches.map((b) => b.title)).toEqual([
      "Anotações",
      "Agenda",
      "Ideias",
      "Metas",
      "Biblioteca",
    ]);
    expect(branches[0].items).toEqual(["✓ Item concluído"]);
  });

  it("cria, alterna, edita, filtra e remove notas validando entradas com ValidationError", () => {
    const useCases = new SpacesUseCases(new MemorySpacesDataSource());

    expect(() => useCases.createNote([], "   ")).toThrow(ValidationError);

    const created = useCases.createNote([], "  Ler artigo técnico  ");
    expect(created).toHaveLength(1);
    expect(created[0].text).toBe("Ler artigo técnico");
    expect(created[0].completed).toBe(false);

    const noteId = created[0].id;
    expect(() => useCases.editNote(created, noteId, "  ")).toThrow(
      ValidationError,
    );
    expect(() => useCases.editNote(created, "inexistente", "Texto")).toThrow(
      ValidationError,
    );
    expect(() => useCases.removeNote(created, "")).toThrow(ValidationError);

    const edited = useCases.editNote(created, noteId, "  Ler ADR-008  ");
    expect(edited[0].text).toBe("Ler ADR-008");

    const toggled = useCases.toggleNote(edited, noteId);
    expect(toggled[0].completed).toBe(true);

    expect(useCases.filterNotes(toggled, "pending")).toHaveLength(0);
    expect(useCases.filterNotes(toggled, "done")).toHaveLength(1);
    expect(useCases.clearCompletedNotes(toggled)).toHaveLength(0);

    const remaining = useCases.removeNote(toggled, noteId);
    expect(remaining).toHaveLength(0);
  });

  it("importa e exporta notas em formato Markdown", () => {
    const useCases = new SpacesUseCases(new MemorySpacesDataSource());
    const space = makeSpace({ name: "Leituras", slug: "leituras", icon: "leitura" });

    const { nextNotes, importedCount } = useCases.importMarkdownNotes(
      [{ id: "existing", text: "Nota antiga", completed: false }],
      "# Título\n- [x] Capítulo 1\n- [ ] Capítulo 2\n* Resumo final\n\n",
    );

    expect(importedCount).toBe(3);
    expect(nextNotes.map((n) => ({ text: n.text, completed: n.completed }))).toEqual([
      { text: "Capítulo 1", completed: true },
      { text: "Capítulo 2", completed: false },
      { text: "Resumo final", completed: false },
      { text: "Nota antiga", completed: false },
    ]);

    const exported = useCases.buildMarkdownExport(space, nextNotes);
    expect(exported.filename).toBe("leituras.md");
    expect(exported.content).toContain("# Leituras");
    expect(exported.content).toContain("- [x] Capítulo 1");
    expect(exported.content).toContain("- [ ] Capítulo 2");
  });

  it("valida atualização de ícone e nome e executa fluxo completo no MemorySpacesDataSource", async () => {
    const dataSource = new MemorySpacesDataSource([makeSpace()]);
    const useCases = new SpacesUseCases(dataSource);

    await expect(
      useCases.updateSpaceIcon("estudos-ia", "invalido" as never),
    ).rejects.toThrow(ValidationError);
    await expect(
      useCases.updateSpaceName("estudos-ia", "   "),
    ).rejects.toThrow(ValidationError);

    const notesAfterAdd = await useCases.addSpaceNote(
      "estudos-ia",
      "Estudar agentes",
    );
    expect(notesAfterAdd).toHaveLength(1);

    const noteId = notesAfterAdd[0].id;
    const notesAfterToggle = await useCases.toggleSpaceNote(
      "estudos-ia",
      noteId,
    );
    expect(notesAfterToggle[0].completed).toBe(true);

    const notesAfterEdit = await useCases.editSpaceNote(
      "estudos-ia",
      noteId,
      "Estudar agentes autônomos",
    );
    expect(notesAfterEdit[0].text).toBe("Estudar agentes autônomos");

    const notesAfterClear =
      await useCases.clearCompletedSpaceNotes("estudos-ia");
    expect(notesAfterClear).toHaveLength(0);

    const updatedIcon = await useCases.updateSpaceIcon("estudos-ia", "metas");
    expect(updatedIcon.icon).toBe("metas");

    const updatedName = await useCases.updateSpaceName(
      "estudos-ia",
      "  Pesquisa IA  ",
    );
    expect(updatedName.name).toBe("Pesquisa IA");

    await useCases.deleteSpace("estudos-ia");
    expect(await useCases.listSpaces()).toHaveLength(0);

    await expect(
      useCases.addSpaceNote("inexistente", "Nota"),
    ).rejects.toThrow(DataSourceError);
  });
});
