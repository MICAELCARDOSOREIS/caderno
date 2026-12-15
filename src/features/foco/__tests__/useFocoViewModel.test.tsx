import React from "react";
import { act, renderHook } from "@testing-library/react";
import { CadernoProvider } from "@/shared/lib/caderno-store";
import { ValidationError } from "@/shared/model/errors/DomainErrors";
import { MemoryFocusDataSource } from "../infra/MemoryFocusDataSource";
import { FocusUseCases } from "../usecase/FocusUseCases";
import type { IFocusUseCases } from "../usecase/IFocusUseCases";
import { useFocoViewModel } from "../viewmodel/useFocoViewModel";

function createWrapper() {
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return <CadernoProvider>{children}</CadernoProvider>;
  };
}

describe("useFocoViewModel", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("expõe estado inicial de foco, resumo diário e controla ciclo do cronômetro", () => {
    const { result } = renderHook(() => useFocoViewModel(), {
      wrapper: createWrapper(),
    });

    expect(result.current[0].priorityTitle).toBe("Revisar proposta de arquitetura");
    expect(result.current[0].durationMinutes).toBe(25);
    expect(result.current[0].isBreak).toBe(false);
    expect(result.current[0].timer.status).toBe("idle");
    expect(result.current[0].timer.formattedTime).toBe("25:00");
    expect(result.current[0].todaySummary.formattedSummary).toBe(
      "Hoje: 0 blocos · 0 min",
    );

    act(() => {
      result.current[1].handlePrimaryTimerAction();
    });
    expect(result.current[0].timer.status).toBe("running");

    act(() => {
      jest.advanceTimersByTime(3000);
    });
    expect(result.current[0].timer.formattedTime).toBe("24:57");

    act(() => {
      result.current[1].handlePrimaryTimerAction();
    });
    expect(result.current[0].timer.status).toBe("paused");

    act(() => {
      result.current[1].handlePrimaryTimerAction();
    });
    expect(result.current[0].timer.status).toBe("running");

    act(() => {
      result.current[1].resetTimer();
    });
    expect(result.current[0].timer.status).toBe("idle");
    expect(result.current[0].timer.formattedTime).toBe("25:00");
  });

  it("atualiza duração e prioridade validando regras de domínio", () => {
    const { result } = renderHook(() => useFocoViewModel(), {
      wrapper: createWrapper(),
    });

    let invalidDuration = true;
    act(() => {
      invalidDuration = result.current[1].selectDuration(0);
    });
    expect(invalidDuration).toBe(false);
    expect(result.current[0].error).toContain("A duração do bloco deve ficar entre");

    act(() => {
      result.current[1].clearError();
    });
    expect(result.current[0].error).toBeNull();

    let validDuration = false;
    act(() => {
      validDuration = result.current[1].selectDuration(5);
    });
    expect(validDuration).toBe(true);
    expect(result.current[0].durationMinutes).toBe(5);
    expect(result.current[0].isBreak).toBe(true);
    expect(result.current[0].timer.formattedTime).toBe("05:00");

    let invalidPriority = true;
    act(() => {
      invalidPriority = result.current[1].savePriority({
        title: "   ",
        description: "Sem título",
      });
    });
    expect(invalidPriority).toBe(false);
    expect(result.current[0].priorityError).toBe(
      "Informe um título para a prioridade de hoje.",
    );

    let validPriority = false;
    act(() => {
      validPriority = result.current[1].savePriority({
        title: "  Implementar MVVM Sofisticado  ",
        description: "  Validar feature foco ",
      });
    });
    expect(validPriority).toBe(true);
    expect(result.current[0].priorityError).toBeNull();
    expect(result.current[0].priorityTitle).toBe("Implementar MVVM Sofisticado");
    expect(result.current[0].priorityDescription).toBe("Validar feature foco");
  });

  it("permite injeção de IFocusUseCases customizado e traduz DomainError para priorityError", () => {
    const baseUseCases = new FocusUseCases(new MemoryFocusDataSource());
    const fakeUseCases: IFocusUseCases = {
      formatTimerSeconds: (s) => baseUseCases.formatTimerSeconds(s),
      validatePriority: () => {
        throw new ValidationError("Erro simulado na prioridade.");
      },
      validateDurationMinutes: (m) => baseUseCases.validateDurationMinutes(m),
      isBreakDuration: (m) => baseUseCases.isBreakDuration(m),
      computeTodaySummary: (f, d, g) => baseUseCases.computeTodaySummary(f, d, g),
      computeGoalFocusMetrics: (id, f) =>
        baseUseCases.computeGoalFocusMetrics(id, f),
      computeCircleGeometry: (p) => baseUseCases.computeCircleGeometry(p),
      getFocusState: () => baseUseCases.getFocusState(),
      savePriority: (i) => baseUseCases.savePriority(i),
      saveDuration: (m) => baseUseCases.saveDuration(m),
      recordCompletedSession: (m, l, d, g) =>
        baseUseCases.recordCompletedSession(m, l, d, g),
    };

    const { result } = renderHook(() => useFocoViewModel(fakeUseCases), {
      wrapper: createWrapper(),
    });

    let saved = true;
    act(() => {
      saved = result.current[1].savePriority({
        title: "Qualquer título",
        description: "",
      });
    });

    expect(saved).toBe(false);
    expect(result.current[0].priorityError).toBe("Erro simulado na prioridade.");
  });

  it("conecta foco a tarefa pendente da Agenda via applyFocusTarget", () => {
    const { result } = renderHook(() => useFocoViewModel(), {
      wrapper: createWrapper(),
    });

    const taskTarget = result.current[0].focusTargets.find((t) => t.kind === "task");
    expect(taskTarget).toBeDefined();

    act(() => {
      result.current[1].applyFocusTarget(taskTarget!.key);
      result.current[1].setCompleteTaskOnFinish(true);
    });

    expect(result.current[0].selectedTargetKey).toBe(taskTarget!.key);
    expect(result.current[0].priorityTitle).toBe(taskTarget!.title);
    expect(result.current[0].completeTaskOnFinish).toBe(true);
  });
});
