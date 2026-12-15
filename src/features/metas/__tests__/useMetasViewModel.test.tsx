import React from "react";
import { act, renderHook } from "@testing-library/react";
import { CadernoProvider } from "@/shared/lib/caderno-store";
import { ValidationError } from "@/shared/model/errors/DomainErrors";
import { MemoryGoalsDataSource } from "../infra/MemoryGoalsDataSource";
import { GoalsUseCases } from "../usecase/GoalsUseCases";
import type { IGoalsUseCases } from "../usecase/IGoalsUseCases";
import { useMetasViewModel } from "../viewmodel/useMetasViewModel";

function createWrapper() {
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return <CadernoProvider>{children}</CadernoProvider>;
  };
}

describe("useMetasViewModel", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("expõe estado inicial, resumo e alternância entre tabs", () => {
    const { result } = renderHook(() => useMetasViewModel(), {
      wrapper: createWrapper(),
    });

    expect(result.current[0].activeTab).toBe("in_progress");
    expect(result.current[0].inProgressGoals).toHaveLength(3);
    expect(result.current[0].completedGoals).toHaveLength(0);
    expect(result.current[0].summary.topGoal?.title).toBe(
      "Completar 10 sessões de foco",
    );
    expect(result.current[0].summary.topGoalPercentage).toBe(60);
    expect(result.current[0].error).toBeNull();

    act(() => {
      result.current[1].setActiveTab("completed");
    });

    expect(result.current[0].activeTab).toBe("completed");
    expect(result.current[0].visibleGoals).toHaveLength(0);
  });

  it("cria, atualiza, incrementa, alterna status e exclui meta com tratamento de DomainError", () => {
    const { result } = renderHook(() => useMetasViewModel(), {
      wrapper: createWrapper(),
    });

    let invalidCreated = true;
    act(() => {
      invalidCreated = result.current[1].createGoalFromForm({
        title: "   ",
        description: "",
        categoryIndex: 0,
        target: "4",
        unitLabel: "etapas",
      });
    });

    expect(invalidCreated).toBe(false);
    expect(result.current[0].formError).toBe("Informe um título para a meta.");

    let validCreated = false;
    act(() => {
      validCreated = result.current[1].createGoalFromForm({
        title: "Validar MVVM",
        description: "Testar hook isolado",
        categoryIndex: 1,
        target: "2",
        unitLabel: "sessões",
      });
    });

    expect(validCreated).toBe(true);
    expect(result.current[0].formError).toBeNull();
    const createdGoal = result.current[0].goals.find(
      (g) => g.title === "Validar MVVM",
    );
    expect(createdGoal).toBeDefined();

    act(() => {
      result.current[1].incrementGoal(createdGoal!.id);
    });
    expect(
      result.current[0].percentagesByGoalId[createdGoal!.id],
    ).toBe(50);

    let updated = false;
    act(() => {
      updated = result.current[1].updateGoalFromForm(
        createdGoal!.id,
        {
          title: "Validar MVVM Sofisticado",
          description: "Atualizado",
          target: "4",
          unitLabel: "etapas",
        },
        "sessões",
      );
    });
    expect(updated).toBe(true);
    expect(
      result.current[0].goals.find((g) => g.id === createdGoal!.id)?.title,
    ).toBe("Validar MVVM Sofisticado");

    const currentGoal = result.current[0].goals.find(
      (g) => g.id === createdGoal!.id,
    )!;
    act(() => {
      result.current[1].toggleGoalStatus(currentGoal);
    });
    expect(
      result.current[0].completedGoals.some((g) => g.id === createdGoal!.id),
    ).toBe(true);

    act(() => {
      result.current[1].deleteGoal(createdGoal!.id);
    });
    expect(
      result.current[0].goals.some((g) => g.id === createdGoal!.id),
    ).toBe(false);
  });

  it("permite injeção de UseCase customizado nos testes e captura DomainError", () => {
    const baseUseCases = new GoalsUseCases(new MemoryGoalsDataSource());
    const spyUseCases: IGoalsUseCases = {
      getPercentage: (g) => baseUseCases.getPercentage(g),
      isCompleted: (g) => baseUseCases.isCompleted(g),
      prepareCreateGoal: () => {
        throw new ValidationError("Erro simulado pelo fake.");
      },
      prepareUpdateGoal: (i, u) => baseUseCases.prepareUpdateGoal(i, u),
      validateDirectCreate: (i) => baseUseCases.validateDirectCreate(i),
      validateDirectPatch: (p) => baseUseCases.validateDirectPatch(p),
      computeLinkedMetrics: (g, s) => baseUseCases.computeLinkedMetrics(g, s),
      computeSummary: (gs) => baseUseCases.computeSummary(gs),
      filterGoals: (gs, f) => baseUseCases.filterGoals(gs, f),
      groupGoals: (s, f) => baseUseCases.groupGoals(s, f),
      buildAiCoachingPrompt: (gs) => baseUseCases.buildAiCoachingPrompt(gs),
      listGoals: () => baseUseCases.listGoals(),
      createGoal: (i) => baseUseCases.createGoal(i),
      updateGoal: (id, i, u) => baseUseCases.updateGoal(id, i, u),
      incrementGoal: (id) => baseUseCases.incrementGoal(id),
      deleteGoal: (id) => baseUseCases.deleteGoal(id),
    };

    const { result } = renderHook(() => useMetasViewModel(spyUseCases), {
      wrapper: createWrapper(),
    });

    let prepared = null;
    act(() => {
      prepared = result.current[1].buildCreateGoalInput({
        title: "Teste",
        description: "",
        categoryIndex: 0,
        target: "2",
        unitLabel: "etapas",
      });
    });

    expect(prepared).toBeNull();
    expect(result.current[0].formError).toBe("Erro simulado pelo fake.");
    expect(result.current[1].getAiCoachingPrompt()).toContain(
      "Sugira passos práticos para destravar minhas metas em andamento:",
    );
  });
});
