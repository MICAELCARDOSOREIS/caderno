import React from "react";
import { act, renderHook } from "@testing-library/react";
import { CadernoProvider } from "@/shared/lib/caderno-store";
import { INITIAL_CADERNO_STATE } from "@/shared/lib/seed";
import { ValidationError } from "@/shared/model/errors/DomainErrors";
import type { CadernoState } from "@/shared/types/domain";
import { MemorySpacesDataSource } from "../infra/MemorySpacesDataSource";
import { SpacesUseCases } from "../usecase/SpacesUseCases";
import type { ISpacesUseCases } from "../usecase/ISpacesUseCases";
import { useEspacoViewModel } from "../viewmodel/useEspacoViewModel";

function createWrapper(initialState?: CadernoState) {
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return (
      <CadernoProvider initialState={initialState}>{children}</CadernoProvider>
    );
  };
}

describe("useEspacoViewModel", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("retorna espaço nulo quando slug não existe", () => {
    const { result } = renderHook(() => useEspacoViewModel("inexistente"), {
      wrapper: createWrapper(),
    });

    expect(result.current[0].space).toBeNull();
    expect(result.current[0].notes).toEqual([]);
    expect(result.current[0].totalLinked).toBe(0);
    expect(result.current[1].buildMarkdownExport()).toBeNull();
  });

  it("gerencia notas, filtros, markdown e ícone capturando ValidationError", () => {
    const initialState: CadernoState = {
      ...INITIAL_CADERNO_STATE,
      spaces: [
        {
          id: "space-vm",
          slug: "arquitetura",
          name: "Arquitetura",
          icon: "projetos",
          notes: [],
        },
      ],
    };

    const { result } = renderHook(() => useEspacoViewModel("arquitetura"), {
      wrapper: createWrapper(initialState),
    });

    expect(result.current[0].space?.name).toBe("Arquitetura");
    expect(result.current[0].meta?.label).toBe("Projetos");

    let emptyAdded = true;
    act(() => {
      emptyAdded = result.current[1].addNote("   ");
    });
    expect(emptyAdded).toBe(false);
    expect(result.current[0].noteError).toBe("Informe o texto da anotação.");

    let added = false;
    act(() => {
      added = result.current[1].addNote("Definir contratos");
    });
    expect(added).toBe(true);
    expect(result.current[0].noteError).toBeNull();
    expect(result.current[0].notes).toHaveLength(1);

    const noteId = result.current[0].notes[0].id;

    let invalidEdit = true;
    act(() => {
      invalidEdit = result.current[1].editNote(noteId, "");
    });
    expect(invalidEdit).toBe(false);
    expect(result.current[0].noteError).toBe("Informe o texto da anotação.");

    act(() => {
      result.current[1].editNote(noteId, "Definir contratos puros");
    });
    expect(result.current[0].notes[0].text).toBe("Definir contratos puros");

    act(() => {
      result.current[1].toggleNote(noteId);
    });
    expect(result.current[0].completedCount).toBe(1);

    act(() => {
      result.current[1].setNoteFilter("pending");
    });
    expect(result.current[0].visibleNotes).toHaveLength(0);

    act(() => {
      result.current[1].setNoteFilter("done");
    });
    expect(result.current[0].visibleNotes).toHaveLength(1);

    let importedCount = 0;
    act(() => {
      importedCount = result.current[1].importMarkdown("- [ ] Nova via md");
    });
    expect(importedCount).toBe(1);
    expect(result.current[0].notes).toHaveLength(2);

    const exported = result.current[1].buildMarkdownExport();
    expect(exported?.filename).toBe("arquitetura.md");
    expect(exported?.content).toContain("Nova via md");

    act(() => {
      result.current[1].clearCompletedNotes();
    });
    expect(result.current[0].notes).toHaveLength(1);

    act(() => {
      result.current[1].changeSpaceIcon("leitura");
    });
    expect(result.current[0].space?.icon).toBe("leitura");

    act(() => {
      result.current[1].removeNote(result.current[0].notes[0].id);
    });
    expect(result.current[0].notes).toHaveLength(0);
  });

  it("vincula, interage e desvincula itens relacionados ao espaço", () => {
    const initialState: CadernoState = {
      ...INITIAL_CADERNO_STATE,
      spaces: [
        {
          id: "space-links",
          slug: "foco-total",
          name: "Foco Total",
          icon: "metas",
        },
      ],
    };

    const { result } = renderHook(() => useEspacoViewModel("foco-total"), {
      wrapper: createWrapper(initialState),
    });

    const firstTaskOption = result.current[0].availableLinkOptions[0];
    expect(firstTaskOption).toBeDefined();

    act(() => {
      result.current[1].linkItem("task", firstTaskOption.id);
    });
    expect(result.current[0].linkedItems.tasks).toHaveLength(1);
    expect(result.current[0].totalLinked).toBe(1);

    const initialCompleted = result.current[0].linkedItems.tasks[0].completed;
    act(() => {
      result.current[1].toggleLinkedTask(firstTaskOption.id);
    });
    expect(result.current[0].linkedItems.tasks[0].completed).toBe(
      !initialCompleted,
    );

    act(() => {
      result.current[1].unlinkItem("task", firstTaskOption.id);
    });
    expect(result.current[0].totalLinked).toBe(0);

    act(() => {
      result.current[1].setLinkEntityType("goal");
    });
    const firstGoalOption = result.current[0].availableLinkOptions[0];
    expect(firstGoalOption).toBeDefined();

    act(() => {
      result.current[1].linkItem("goal", firstGoalOption.id);
    });
    expect(result.current[0].linkedItems.goals).toHaveLength(1);

    const beforeProgress = result.current[0].linkedItems.goals[0].current;
    act(() => {
      result.current[1].incrementLinkedGoal(firstGoalOption.id);
    });
    expect(result.current[0].linkedItems.goals[0].current).toBe(
      beforeProgress + 1,
    );

    act(() => {
      result.current[1].deleteSpace();
    });
    expect(result.current[0].space).toBeNull();
  });

  it("aceita injeção de UseCase customizado nos testes e propaga DomainError", () => {
    const base = new SpacesUseCases(new MemorySpacesDataSource());
    const fakeUseCases: ISpacesUseCases = {
      resolveSpaceBySlug: (spaces, slug) => base.resolveSpaceBySlug(spaces, slug),
      getSpaceMetadata: (icon) => base.getSpaceMetadata(icon),
      getLinkedItems: (id, snap) => base.getLinkedItems(id, snap),
      getAvailableLinkOptions: (id, type, snap) =>
        base.getAvailableLinkOptions(id, type, snap),
      computeSpaceSummary: (notes, linked) =>
        base.computeSpaceSummary(notes, linked),
      buildRelatedShortcuts: (space, snap) =>
        base.buildRelatedShortcuts(space, snap),
      buildMindMapBranches: (notes, linked) =>
        base.buildMindMapBranches(notes, linked),
      validateNoteText: (text) => base.validateNoteText(text),
      validateSpaceIcon: (icon) => base.validateSpaceIcon(icon),
      validateSpaceName: (name) => base.validateSpaceName(name),
      createNote: () => {
        throw new ValidationError("Erro simulado no UseCase.");
      },
      toggleNote: (notes, id) => base.toggleNote(notes, id),
      editNote: (notes, id, text) => base.editNote(notes, id, text),
      removeNote: (notes, id) => base.removeNote(notes, id),
      clearCompletedNotes: (notes) => base.clearCompletedNotes(notes),
      filterNotes: (notes, filter) => base.filterNotes(notes, filter),
      parseMarkdownNotes: (raw) => base.parseMarkdownNotes(raw),
      importMarkdownNotes: (notes, raw) => base.importMarkdownNotes(notes, raw),
      buildMarkdownExport: (space, notes) =>
        base.buildMarkdownExport(space, notes),
      listSpaces: () => base.listSpaces(),
      getSpaceBySlug: (slug) => base.getSpaceBySlug(slug),
      addSpaceNote: (slug, text) => base.addSpaceNote(slug, text),
      toggleSpaceNote: (slug, id) => base.toggleSpaceNote(slug, id),
      editSpaceNote: (slug, id, text) => base.editSpaceNote(slug, id, text),
      removeSpaceNote: (slug, id) => base.removeSpaceNote(slug, id),
      clearCompletedSpaceNotes: (slug) => base.clearCompletedSpaceNotes(slug),
      updateSpaceIcon: (slug, icon) => base.updateSpaceIcon(slug, icon),
      updateSpaceName: (slug, name) => base.updateSpaceName(slug, name),
      deleteSpace: (slug) => base.deleteSpace(slug),
    };

    const initialState: CadernoState = {
      ...INITIAL_CADERNO_STATE,
      spaces: [
        {
          id: "space-fake",
          slug: "fake",
          name: "Fake",
          icon: "ideias",
        },
      ],
    };

    const { result } = renderHook(
      () => useEspacoViewModel("fake", fakeUseCases),
      { wrapper: createWrapper(initialState) },
    );

    let added = true;
    act(() => {
      added = result.current[1].addNote("Qualquer nota");
    });

    expect(added).toBe(false);
    expect(result.current[0].noteError).toBe("Erro simulado no UseCase.");
    expect(result.current[0].error).toBe("Erro simulado no UseCase.");
  });
});
