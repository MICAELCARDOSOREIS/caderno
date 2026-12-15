"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useCaderno } from "@/shared/lib/caderno-store";
import { getSavedChatModel } from "@/shared/lib/chat-models";
import { getTodayISO } from "@/shared/lib/date";
import { DomainError } from "@/shared/model/errors/DomainErrors";
import type { GoalItem } from "@/shared/types/domain";
import { todayUseCases as defaultTodayUseCases } from "../di/container";
import type { PlannedBlock, ProposedNextStep } from "../model/todayTypes";
import type { ITodayUseCases } from "../usecase/ITodayUseCases";

const saoPauloClock = new Intl.DateTimeFormat("pt-BR", {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "America/Sao_Paulo",
});

export interface TodayPlanViewModelState {
  today: string;
  proposed: ProposedNextStep;
  localPlan: PlannedBlock[];
  schedule: PlannedBlock[];
  isRanked: boolean;
  highlightedGoal: GoalItem | undefined;
  hasContent: boolean;
  prompt: string;
  preview: { prompt: string; text: string } | undefined;
  busy: boolean;
  notice: string;
  error: string | null;
}

export interface TodayPlanViewModelActions {
  moveProposedTaskToToday: () => void;
  generateAiPlan: (model?: string) => Promise<boolean>;
  prioritizeWithAi: (model?: string) => Promise<boolean>;
  resetRanking: () => void;
  applyProposedSchedule: () => boolean;
  getPrefillPrompt: () => string;
  clearError: () => void;
}

function getDomainErrorMessage(err: unknown, fallback: string): string {
  return err instanceof DomainError ? err.message : fallback;
}

/**
 * ViewModel do bloco de planejamento inteligente da feature Hoje.
 */
export function useTodayPlanViewModel(
  useCases: ITodayUseCases = defaultTodayUseCases,
): [TodayPlanViewModelState, TodayPlanViewModelActions] {
  const { state, updateTask } = useCaderno();
  const [now, setNow] = useState(() => new Date());
  const [preview, setPreview] = useState<{ prompt: string; text: string }>();
  const [busy, setBusy] = useState(false);
  const [ranking, setRanking] = useState<{ key: string; blocks: PlannedBlock[] }>();
  const [notice, setNotice] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(timer);
  }, []);

  const today = getTodayISO(now);
  const nowTime = saoPauloClock.format(now);

  const planContext = useMemo(
    () =>
      useCases.buildDayPlanContext(
        {
          tasks: state.tasks,
          habits: state.habits,
          goals: state.goals,
          library: state.library,
          focus: state.focus,
        },
        today,
        nowTime,
      ),
    [useCases, state.tasks, state.habits, state.goals, state.library, state.focus, today, nowTime],
  );

  const localPlanKey = useMemo(
    () => JSON.stringify(planContext.localPlan),
    [planContext.localPlan],
  );

  const rankedBlocks =
    ranking?.key === localPlanKey ? ranking.blocks : undefined;
  const schedule = rankedBlocks ?? planContext.localPlan;
  const isRanked = Boolean(rankedBlocks);

  const moveProposedTaskToToday = useCallback(() => {
    const { task, slot } = planContext.proposed;
    if (!task || !slot) return;
    updateTask(task.id, { date: today, time: slot });
  }, [planContext.proposed, today, updateTask]);

  const generateAiPlan = useCallback(
    async (model?: string): Promise<boolean> => {
      setBusy(true);
      setError(null);
      try {
        const resolvedModel = model ?? getSavedChatModel(state.user.email);
        const result = await useCases.suggestDayPlan({
          task: planContext.proposed.task,
          overdueCount: planContext.proposed.count,
          goal: planContext.highlightedGoal,
          model: resolvedModel,
        });
        setPreview(result);
        return true;
      } catch (err) {
        const message = getDomainErrorMessage(
          err,
          "Não foi possível gerar o plano. Tente novamente mais tarde.",
        );
        setError(message);
        setPreview({ prompt: planContext.prompt, text: message });
        return false;
      } finally {
        setBusy(false);
      }
    },
    [
      useCases,
      state.user.email,
      planContext.proposed.task,
      planContext.proposed.count,
      planContext.highlightedGoal,
      planContext.prompt,
    ],
  );

  const prioritizeWithAi = useCallback(
    async (model?: string): Promise<boolean> => {
      setBusy(true);
      setNotice("");
      setError(null);
      try {
        const resolvedModel = model ?? getSavedChatModel(state.user.email);
        const reordered = await useCases.prioritizeWeekPlan({
          blocks: planContext.localPlan,
          model: resolvedModel,
        });
        setRanking({ key: localPlanKey, blocks: reordered });
        return true;
      } catch (err) {
        const message = getDomainErrorMessage(
          err,
          "A IA não devolveu uma ordem válida. Mantivemos os horários locais.",
        );
        setError(message);
        setNotice(message);
        return false;
      } finally {
        setBusy(false);
      }
    },
    [useCases, state.user.email, planContext.localPlan, localPlanKey],
  );

  const resetRanking = useCallback(() => {
    setRanking(undefined);
  }, []);

  const applyProposedSchedule = useCallback((): boolean => {
    const instant = new Date();
    const instantPlan = useCases.buildWeekPlan(
      state.tasks,
      getTodayISO(instant),
      saoPauloClock.format(instant),
    );
    if (JSON.stringify(instantPlan) !== localPlanKey) {
      setNow(instant);
      setRanking(undefined);
      setNotice("Horários atualizados. Confira a nova proposta.");
      return false;
    }
    schedule.forEach(({ task, date, time }) => {
      updateTask(task.id, { date, time });
    });
    return true;
  }, [useCases, state.tasks, localPlanKey, schedule, updateTask]);

  const getPrefillPrompt = useCallback(
    () => planContext.prompt,
    [planContext.prompt],
  );

  const clearError = useCallback(() => setError(null), []);

  return [
    {
      today,
      proposed: planContext.proposed,
      localPlan: planContext.localPlan,
      schedule,
      isRanked,
      highlightedGoal: planContext.highlightedGoal,
      hasContent: Boolean(planContext.proposed.task || planContext.highlightedGoal),
      prompt: planContext.prompt,
      preview,
      busy,
      notice,
      error,
    },
    {
      moveProposedTaskToToday,
      generateAiPlan,
      prioritizeWithAi,
      resetRanking,
      applyProposedSchedule,
      getPrefillPrompt,
      clearError,
    },
  ];
}
