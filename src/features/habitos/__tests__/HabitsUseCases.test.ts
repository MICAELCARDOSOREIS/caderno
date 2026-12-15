import { DataSourceError, ValidationError } from "@/shared/model/errors/DomainErrors";
import type { HabitItem } from "@/shared/types/domain";
import { MemoryHabitsDataSource } from "../infra/MemoryHabitsDataSource";
import { calculateHabitsProgress, HabitsUseCases } from "../usecase/HabitsUseCases";

function makeHabit(overrides: Partial<HabitItem> = {}): HabitItem {
  return {
    id: "h-1",
    title: "Água 2L",
    description: "Beber dois litros por dia",
    frequency: "Diário",
    completedToday: false,
    dates: [],
    ...overrides,
  };
}

describe("HabitsUseCases", () => {
  it("calcula o resumo de progresso diário corretamente", () => {
    const useCases = new HabitsUseCases(new MemoryHabitsDataSource());

    expect(calculateHabitsProgress([])).toEqual({
      total: 0,
      completedCount: 0,
      remainingCount: 0,
      percentage: 0,
    });

    const sample = [
      makeHabit({ id: "h-1", completedToday: true }),
      makeHabit({ id: "h-2", completedToday: false }),
      makeHabit({ id: "h-3", completedToday: true }),
    ];

    expect(useCases.calculateProgress(sample)).toEqual({
      total: 3,
      completedCount: 2,
      remainingCount: 1,
      percentage: 67,
    });
  });

  it("prepara criação e edição normalizando campos e aplicando descrição padrão", () => {
    const useCases = new HabitsUseCases(new MemoryHabitsDataSource());

    const created = useCases.prepareCreateHabit({
      title: "  Meditar 10 min  ",
      description: "   ",
      frequency: "Semanal",
      goalId: " goal-1 ",
    });

    expect(created).toEqual({
      title: "Meditar 10 min",
      description: "Pequena meta acompanhada na sua rotina.",
      frequency: "Semanal",
      goalId: "goal-1",
    });

    const updated = useCases.prepareUpdateHabit({
      title: "  Meditar 15 min  ",
      description: "  Pela manhã  ",
      frequency: "Diário",
    });

    expect(updated).toEqual({
      title: "Meditar 15 min",
      description: "Pela manhã",
      frequency: "Diário",
    });
  });

  it("rejeita título vazio, frequência inválida, id inválido e data inválida com ValidationError", () => {
    const useCases = new HabitsUseCases(new MemoryHabitsDataSource());

    expect(() =>
      useCases.prepareCreateHabit({
        title: "   ",
        description: "Teste",
        frequency: "Diário",
      }),
    ).toThrow(ValidationError);

    expect(() =>
      useCases.prepareCreateHabit({
        title: "Ler",
        description: "",
        frequency: "Mensal" as HabitItem["frequency"],
      }),
    ).toThrow(ValidationError);

    expect(() =>
      useCases.prepareUpdateHabit({
        title: "",
        description: "",
        frequency: "Semanal",
      }),
    ).toThrow(ValidationError);

    expect(() => useCases.validateHabitId("   ")).toThrow(ValidationError);
    expect(() => useCases.validateDateISO("2026-02-31")).toThrow(ValidationError);
    expect(() => useCases.validateDateISO("12/12/2026")).toThrow(ValidationError);
  });

  it("calcula sequência diária e registros semanais nos últimos sete dias", () => {
    const useCases = new HabitsUseCases(new MemoryHabitsDataSource());

    const dailyDone = makeHabit({
      frequency: "Diário",
      completedToday: true,
      dates: ["2026-12-10", "2026-12-11", "2026-12-12"],
    });
    const dailyHistory = useCases.computeHistory(dailyDone, "2026-12-12");

    expect(dailyHistory.streak).toBe(3);
    expect(dailyHistory.statusLabel).toBe("Sequência de 3 dias");
    expect(dailyHistory.last7Days).toHaveLength(7);
    expect(dailyHistory.last7Days[6]).toMatchObject({
      iso: "2026-12-12",
      dayNumber: "12",
      completed: true,
    });

    const dailyPendingWithYesterday = makeHabit({
      frequency: "Diário",
      completedToday: false,
      dates: ["2026-12-11"],
    });
    const pendingHistory = useCases.computeHistory(
      dailyPendingWithYesterday,
      "2026-12-12",
    );
    expect(pendingHistory.streak).toBe(1);
    expect(pendingHistory.statusLabel).toBe("Sequência de 1 dia");

    const weeklyHabit = makeHabit({
      frequency: "Semanal",
      completedToday: true,
      dates: ["2026-12-01", "2026-12-08", "2026-12-12"],
    });
    const weeklyHistory = useCases.computeHistory(weeklyHabit, "2026-12-12");
    expect(weeklyHistory.weeklyCount).toBe(2);
    expect(weeklyHistory.statusLabel).toBe("2 registros nos últimos sete dias");
  });

  it("filtra hábitos por frequência, conclusão, meta vinculada e busca textual", () => {
    const useCases = new HabitsUseCases(new MemoryHabitsDataSource());
    const habits: HabitItem[] = [
      makeHabit({
        id: "h-1",
        title: "Água 2L",
        frequency: "Diário",
        completedToday: true,
        goalId: "g-1",
      }),
      makeHabit({
        id: "h-2",
        title: "Leitura técnica",
        description: "Capítulos de arquitetura",
        frequency: "Semanal",
        completedToday: false,
        goalId: "g-2",
      }),
    ];

    expect(useCases.filterHabits(habits, { frequency: "Semanal" })).toHaveLength(1);
    expect(useCases.filterHabits(habits, { completedToday: true })).toHaveLength(1);
    expect(useCases.filterHabits(habits, { goalId: "g-2" })).toHaveLength(1);
    expect(useCases.filterHabits(habits, { search: "arquitetura" })).toEqual([
      habits[1],
    ]);
  });

  it("executa ciclo completo no MemoryHabitsDataSource e traduz ausência para DataSourceError", async () => {
    const useCases = new HabitsUseCases(new MemoryHabitsDataSource());

    const created = await useCases.createHabit({
      title: "Alongamento",
      description: "5 minutos pela manhã",
      frequency: "Diário",
    });

    expect(created.id).toBe("habit-mem-1");
    expect(await useCases.listHabits()).toHaveLength(1);

    const checkedIn = await useCases.toggleHabit(created.id, "2026-12-12");
    expect(checkedIn.completedToday).toBe(true);
    expect(checkedIn.dates).toEqual(["2026-12-12"]);

    const unchecked = await useCases.toggleHabit(created.id, "2026-12-12");
    expect(unchecked.completedToday).toBe(false);
    expect(unchecked.dates).toEqual([]);

    const updated = await useCases.updateHabit(created.id, {
      title: "Alongamento completo",
      description: "10 minutos",
      frequency: "Semanal",
    });
    expect(updated.title).toBe("Alongamento completo");
    expect(updated.frequency).toBe("Semanal");

    await useCases.deleteHabit(created.id);
    expect(await useCases.listHabits()).toHaveLength(0);

    await expect(
      useCases.toggleHabit("inexistente", "2026-12-12"),
    ).rejects.toThrow(DataSourceError);
    await expect(useCases.deleteHabit("inexistente")).rejects.toThrow(
      DataSourceError,
    );
  });
});
