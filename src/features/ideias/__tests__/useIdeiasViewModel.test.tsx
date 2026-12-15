import React from "react";
import { act, renderHook } from "@testing-library/react";
import { CadernoProvider } from "@/shared/lib/caderno-store";
import { ValidationError } from "@/shared/model/errors/DomainErrors";
import { MemoryIdeasDataSource } from "../infra/MemoryIdeasDataSource";
import { IdeasUseCases } from "../usecase/IdeasUseCases";
import type { IIdeasUseCases } from "../usecase/IIdeasUseCases";
import { useIdeiasViewModel } from "../viewmodel/useIdeiasViewModel";

function createWrapper() {
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return <CadernoProvider>{children}</CadernoProvider>;
  };
}

describe("useIdeiasViewModel", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  it("expõe estado inicial, filtros, busca sem acentos e ordenação", () => {
    const { result } = renderHook(() => useIdeiasViewModel(), {
      wrapper: createWrapper(),
    });

    expect(result.current[0].filter).toBe("all");
    expect(result.current[0].pinnedIdeas).toHaveLength(1);
    expect(result.current[0].recentIdeas.length).toBeGreaterThanOrEqual(3);
    expect(result.current[0].error).toBeNull();

    act(() => {
      result.current[1].setFilter("pinned");
    });
    expect(result.current[0].pinnedIdeas).toHaveLength(1);
    expect(result.current[0].recentIdeas).toHaveLength(0);

    act(() => {
      result.current[1].setFilter("all");
      result.current[1].setQuery("revisao");
    });
    expect(result.current[0].filteredIdeas).toHaveLength(1);
    expect(result.current[0].filteredIdeas[0].title).toBe("Roteiro de revisão");
  });

  it("cria, edita, fixa/desafixa, promove e exclui ideia com tratamento de DomainError", () => {
    const { result } = renderHook(() => useIdeiasViewModel(), {
      wrapper: createWrapper(),
    });

    let invalidCreated = true;
    act(() => {
      invalidCreated = result.current[1].createIdea({
        title: "   ",
        content: "Conteúdo sem título",
        category: "work",
      });
    });

    expect(invalidCreated).toBe(false);
    expect(result.current[0].formError).toBe("Informe um título para a ideia.");

    let validCreated = false;
    act(() => {
      validCreated = result.current[1].createIdea({
        title: "Estudar arquitetura MVVM",
        content: "Organizar camadas puras e ViewModel",
        category: "work",
        pinned: false,
        draft: false,
      });
    });

    expect(validCreated).toBe(true);
    expect(result.current[0].formError).toBeNull();

    const created = result.current[0].ideas.find(
      (item) => item.title === "Estudar arquitetura MVVM",
    );
    expect(created).toBeDefined();

    act(() => {
      result.current[1].selectIdea(created!.id);
    });
    expect(result.current[0].selectedIdea?.id).toBe(created!.id);

    act(() => {
      result.current[1].togglePinIdea(created!.id);
    });
    expect(
      result.current[0].ideas.find((item) => item.id === created!.id)?.pinned,
    ).toBe(true);

    let updated = false;
    act(() => {
      updated = result.current[1].updateIdea(created!.id, {
        title: "Estudar MVVM Sofisticado",
        draft: true,
      });
    });
    expect(updated).toBe(true);
    expect(
      result.current[0].ideas.find((item) => item.id === created!.id)?.title,
    ).toBe("Estudar MVVM Sofisticado");

    let promotedTask = false;
    let promotedGoal = false;
    act(() => {
      promotedTask = result.current[1].promoteIdeaToTask({
        idea: result.current[0].ideas.find((item) => item.id === created!.id)!,
        date: "2026-12-20",
      });
      promotedGoal = result.current[1].promoteIdeaToGoal({
        idea: result.current[0].ideas.find((item) => item.id === created!.id)!,
        target: 3,
      });
    });
    expect(promotedTask).toBe(true);
    expect(promotedGoal).toBe(true);

    act(() => {
      result.current[1].deleteIdea(created!.id);
    });
    expect(
      result.current[0].ideas.some((item) => item.id === created!.id),
    ).toBe(false);
    expect(result.current[0].selectedIdeaId).toBeNull();
  });

  it("permite injeção de UseCase customizado nos testes e captura DomainError", async () => {
    const base = new IdeasUseCases(new MemoryIdeasDataSource());
    const spyUseCases: IIdeasUseCases = {
      validateTags: (tags) => base.validateTags(tags),
      prepareCreateIdea: () => {
        throw new ValidationError("Erro simulado na criação.");
      },
      prepareUpdateIdea: (input) => base.prepareUpdateIdea(input),
      prepareMarkdownImport: (input) => base.prepareMarkdownImport(input),
      filterIdeas: (ideas, options) => base.filterIdeas(ideas, options),
      groupIdeas: (ideas, options) => base.groupIdeas(ideas, options),
      promoteToTask: (input) => base.promoteToTask(input),
      promoteToGoal: (input) => base.promoteToGoal(input),
      listIdeas: () => base.listIdeas(),
      createIdea: (input) => base.createIdea(input),
      updateIdea: (id, input) => base.updateIdea(id, input),
      togglePinIdea: (id) => base.togglePinIdea(id),
      deleteIdea: (id) => base.deleteIdea(id),
    };

    const { result } = renderHook(() => useIdeiasViewModel(spyUseCases), {
      wrapper: createWrapper(),
    });

    let created = true;
    act(() => {
      created = result.current[1].createIdea({
        title: "Teste",
        content: "",
        category: "personal",
      });
    });

    expect(created).toBe(false);
    expect(result.current[0].formError).toBe("Erro simulado na criação.");
    expect(result.current[0].error).toBe("Erro simulado na criação.");

    const fakeFile = {
      name: "rascunho.md",
      text: async () => "# Nota importada\n\nCorpo do texto.",
    } as unknown as File;

    let imported = false;
    await act(async () => {
      imported = await result.current[1].importMarkdownFile(fakeFile);
    });

    expect(imported).toBe(true);
    expect(
      result.current[0].ideas.some((item) => item.title === "Nota importada"),
    ).toBe(true);
  });
});
