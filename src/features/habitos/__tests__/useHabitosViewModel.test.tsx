import React from "react";
import { act, renderHook } from "@testing-library/react";
import { CadernoProvider } from "@/shared/lib/caderno-store";
import { ValidationError } from "@/shared/model/errors/DomainErrors";
import { MemoryHabitsDataSource } from "../infra/MemoryHabitsDataSource";
import { HabitsUseCases } from "../usecase/HabitsUseCases";
import type { IHabitsUseCases } from "../usecase/IHabitsUseCases";
import { useHabitosViewModel } from "../viewmodel/useHabitosViewModel";

function createWrapper() {
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return <CadernoProvider>{children}</CadernoProvider>;
  };
}

describe("useHabitosViewModel", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("expõe hábitos iniciais do seed, progresso, histórico e filtro", () => {
    const { result } = renderHook(() => useHabitosViewModel(), {
      wrapper: createWrapper(),
    });

    expect(result.current[0].habits).toHaveLength(2);
    expect(result.current[0].progress).toEqual({
      total: 2,
      completedCount: 1,
      remainingCount: 1,
      percentage: 50,
    });
    expect(result.current[0].error).toBeNull();
    expect(result.current[0].formError).toBeNull();

    const firstHabit = result.current[0].habits[0];
    expect(result.current[0].historyByHabitId[firstHabit.id]).toBeDefined();

    act(() => {
      result.current[1].setFilter({ completedToday: false });
    });

    expect(result.current[0].filteredHabits).toHaveLength(1);
    expect(result.current[0].filteredHabits[0].title).toBe("Leitura 20 min");
  });

  it("cria, alterna check-in, edita e exclui hábito com validação de domínio", () => {
    const { result } = renderHook(() => useHabitosViewModel(), {
      wrapper: createWrapper(),
    });

    let invalidCreated = true;
    act(() => {
      invalidCreated = result.current[1].createHabit({
        title: "   ",
        description: "",
        frequency: "Diário",
      });
    });

    expect(invalidCreated).toBe(false);
    expect(result.current[0].formError).toBe("Informe um título para o hábito.");

    let validCreated = false;
    act(() => {
      validCreated = result.current[1].createHabit({
        title: "Caminhar 15 min",
        description: "Ao ar livre",
        frequency: "Diário",
      });
    });

    expect(validCreated).toBe(true);
    expect(result.current[0].formError).toBeNull();

    const created = result.current[0].habits.find(
      (h) => h.title === "Caminhar 15 min",
    );
    expect(created).toBeDefined();

    act(() => {
      result.current[1].toggleHabit(created!.id);
    });
    expect(
      result.current[0].habits.find((h) => h.id === created!.id)?.completedToday,
    ).toBe(true);
    expect(result.current[0].progress.percentage).toBe(67);

    let invalidUpdated = true;
    act(() => {
      invalidUpdated = result.current[1].updateHabit(created!.id, {
        title: "  ",
        description: "Teste",
        frequency: "Diário",
      });
    });
    expect(invalidUpdated).toBe(false);
    expect(result.current[0].formError).toBe("Informe um título para o hábito.");

    let validUpdated = false;
    act(() => {
      validUpdated = result.current[1].updateHabit(created!.id, {
        title: "Caminhar 20 min",
        description: "Ritmo leve",
        frequency: "Semanal",
      });
    });
    expect(validUpdated).toBe(true);
    expect(
      result.current[0].habits.find((h) => h.id === created!.id),
    ).toMatchObject({
      title: "Caminhar 20 min",
      description: "Ritmo leve",
      frequency: "Semanal",
    });

    act(() => {
      result.current[1].deleteHabit(created!.id);
    });
    expect(
      result.current[0].habits.some((h) => h.id === created!.id),
    ).toBe(false);
  });

  it("permite injeção de UseCase customizado e converte DomainError em erro de UI", () => {
    const base = new HabitsUseCases(new MemoryHabitsDataSource());
    const fakeUseCases: IHabitsUseCases = {
      calculateProgress: (habits) => base.calculateProgress(habits),
      prepareCreateHabit: () => {
        throw new ValidationError("Erro simulado na criação.");
      },
      prepareUpdateHabit: (input) => base.prepareUpdateHabit(input),
      validateDirectCreate: (input) => base.validateDirectCreate(input),
      validateDirectPatch: (patch) => base.validateDirectPatch(patch),
      validateHabitId: (habitId) => {
        if (habitId === "erro") {
          throw new ValidationError("Erro simulado no identificador.");
        }
        return base.validateHabitId(habitId);
      },
      validateDateISO: (dateISO) => base.validateDateISO(dateISO),
      computeHistory: (habit, todayISO, daysCount) =>
        base.computeHistory(habit, todayISO, daysCount),
      filterHabits: (habits, filter) => base.filterHabits(habits, filter),
      listHabits: () => base.listHabits(),
      createHabit: (input) => base.createHabit(input),
      updateHabit: (habitId, input) => base.updateHabit(habitId, input),
      toggleHabit: (habitId, todayISO) => base.toggleHabit(habitId, todayISO),
      deleteHabit: (habitId) => base.deleteHabit(habitId),
    };

    const { result } = renderHook(() => useHabitosViewModel(fakeUseCases), {
      wrapper: createWrapper(),
    });

    let created = true;
    act(() => {
      created = result.current[1].createHabit({
        title: "Teste",
        description: "",
        frequency: "Diário",
      });
    });

    expect(created).toBe(false);
    expect(result.current[0].formError).toBe("Erro simulado na criação.");

    let toggled = true;
    act(() => {
      toggled = result.current[1].toggleHabit("erro");
    });

    expect(toggled).toBe(false);
    expect(result.current[0].error).toBe("Erro simulado no identificador.");
  });
});
