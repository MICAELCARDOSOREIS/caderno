import type { CadernoState, GoalItem } from "@/shared/types/domain";

function addDaysISO(isoDate: string, days: number): string {
  const base = new Date(`${isoDate}T12:00:00Z`);
  base.setUTCDate(base.getUTCDate() + days);
  return base.toISOString().slice(0, 10);
}

/**
 * Ajusta o progresso de uma meta vinculada respeitando os limites [0, target].
 */
export function adjustGoalProgress(
  goals: GoalItem[],
  goalId: string | undefined,
  delta: number
): GoalItem[] {
  if (!goalId || delta === 0) return goals;
  return goals.map((goal) => {
    if (goal.id !== goalId) return goal;
    const next = Math.max(0, Math.min(goal.target, goal.current + delta));
    return next === goal.current ? goal : { ...goal, current: next };
  });
}

/**
 * Alterna a conclusão de uma tarefa, gera próxima recorrência quando aplicável
 * e sincroniza o progresso de eventual meta vinculada.
 */
export function toggleTaskInState(
  prev: CadernoState,
  taskId: string
): CadernoState {
  const target = prev.tasks.find((t) => t.id === taskId);
  if (!target) return prev;

  const nextCompleted = !target.completed;
  const updated = prev.tasks.map((t) =>
    t.id === taskId ? { ...t, completed: nextCompleted } : t
  );

  if (
    nextCompleted &&
    (target.recurrence === "daily" || target.recurrence === "weekly" || target.recurrence === "monthly")
  ) {
    let nextDate = addDaysISO(
      target.date,
      target.recurrence === "daily" ? 1 : 7
    );
    const monthDay = target.monthDay ?? Number(target.date.slice(-2));
    if (target.recurrence === "monthly") {
      const end = new Date(target.date + "T12:00:00Z");
      end.setUTCMonth(end.getUTCMonth() + 2, 0);
      end.setUTCDate(Math.min(monthDay, end.getUTCDate()));
      nextDate = end.toISOString().slice(0,10);
    }
    const alreadyExists = updated.some(
      (t) =>
        t.date === nextDate &&
        t.time === target.time &&
        t.title === target.title
    );
    if (!alreadyExists) {
      updated.push({
        ...target,
        id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        date: nextDate,
        monthDay: target.recurrence === "monthly" ? monthDay : undefined,
        inProgress: false,
        completed: false,
        subtasks: target.subtasks?.map((s) => ({ ...s, completed: false })),
      });
      updated.sort((a, b) => a.time.localeCompare(b.time));
    }
  }

  const goals = adjustGoalProgress(
    prev.goals,
    target.goalId,
    nextCompleted ? 1 : -1
  );

  return { ...prev, tasks: updated, goals };
}

/**
 * Alterna o check-in diário de um hábito e sincroniza eventual meta vinculada.
 */
export function toggleHabitInState(
  prev: CadernoState,
  habitId: string,
  today: string
): CadernoState {
  const habit = prev.habits.find((h) => h.id === habitId);
  if (!habit) return prev;

  const dates = habit.dates ?? (habit.completedToday ? [today] : []);
  const wasDone = dates.includes(today);
  const nextDone = !wasDone;

  const habits = prev.habits.map((h) => {
    if (h.id !== habitId) return h;
    return {
      ...h,
      completedToday: nextDone,
      dates: wasDone ? dates.filter((d) => d !== today) : [...dates, today],
    };
  });

  const goals = adjustGoalProgress(
    prev.goals,
    habit.goalId,
    nextDone ? 1 : -1
  );

  return { ...prev, habits, goals };
}

/**
 * Registra uma sessão de foco concluída e incrementa a meta vinculada ao Foco do Dia.
 */
export function recordFocusSessionInState(
  prev: CadernoState,
  minutes: number,
  label: string,
  today: string,
  id = `focus-${Date.now()}`
): CadernoState {
  if (prev.focus.sessions?.some(session => session.id === id)) return prev;
  const goalId = prev.focus.goalId;
  const session = {
    id,
    date: today,
    minutes: Math.max(1, Math.round(minutes)),
    label: label.trim() || "Sessão de foco",
    ...(goalId ? { goalId } : {}),
  };

  const goals = adjustGoalProgress(prev.goals, goalId, 1);

  return {
    ...prev,
    focus: {
      ...prev.focus,
      sessions: [session, ...(prev.focus.sessions ?? [])].slice(0, 100),
    },
    goals,
  };
}

/**
 * Reagenda todas as tarefas pendentes da data informada para o dia seguinte.
 */
export function movePendingTasksToTomorrowInState(
  prev: CadernoState,
  today: string
): { nextState: CadernoState; movedCount: number } {
  const tomorrow = addDaysISO(today, 1);
  let movedCount = 0;

  const tasks = prev.tasks.map((task) => {
    if (task.date === today && !task.completed) {
      movedCount += 1;
      return { ...task, date: tomorrow };
    }
    return task;
  });

  if (movedCount === 0) {
    return { nextState: prev, movedCount: 0 };
  }

  return {
    nextState: {
      ...prev,
      tasks: tasks.sort((a, b) => a.time.localeCompare(b.time)),
    },
    movedCount,
  };
}
