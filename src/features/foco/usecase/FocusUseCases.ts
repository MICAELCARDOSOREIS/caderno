import { ValidationError } from "@/shared/model/errors/DomainErrors";
import type {
  FocusSessionRecord,
  FocusSessionState,
  GoalItem,
} from "@/shared/types/domain";
import type { IFocusDataSource } from "../model/IFocusDataSource";
import {
  BREAK_DURATION_THRESHOLD_MINUTES,
  FOCUS_CIRCLE_CENTER,
  FOCUS_CIRCLE_CIRCUMFERENCE,
  FOCUS_CIRCLE_RADIUS,
  MAX_FOCUS_DURATION_MINUTES,
  MIN_FOCUS_DURATION_MINUTES,
} from "../model/focusConstants";
import {
  formatTimerSeconds as formatSecondsPure,
  type FocusPriorityInput,
  type FocusSessionSummary,
  type FocusTimerCircleGeometry,
  type GoalFocusMetrics,
  type ValidatedFocusPriority,
} from "../model/focusTypes";
import type { IFocusUseCases } from "./IFocusUseCases";

/**
 * Implementação pura dos casos de uso de Foco.
 * Sem dependências de React, Next.js ou transporte HTTP.
 */
export class FocusUseCases implements IFocusUseCases {
  constructor(private readonly focusDataSource: IFocusDataSource) {}

  formatTimerSeconds(totalSeconds: number): string {
    return formatSecondsPure(totalSeconds);
  }

  validatePriority(input: FocusPriorityInput): ValidatedFocusPriority {
    const trimmedTitle = input.title.trim();
    if (!trimmedTitle) {
      throw new ValidationError("Informe um título para a prioridade de hoje.");
    }

    const normalizedGoalId = input.goalId?.trim();

    return {
      priorityTitle: trimmedTitle,
      priorityDescription: (input.description ?? "").trim(),
      goalId: normalizedGoalId ? normalizedGoalId : undefined,
    };
  }

  validateDurationMinutes(minutes: number): number {
    if (!Number.isFinite(minutes)) {
      throw new ValidationError(
        `A duração do bloco deve ficar entre ${MIN_FOCUS_DURATION_MINUTES} e ${MAX_FOCUS_DURATION_MINUTES} minutos.`,
      );
    }

    const rounded = Math.round(minutes);
    if (
      rounded < MIN_FOCUS_DURATION_MINUTES ||
      rounded > MAX_FOCUS_DURATION_MINUTES
    ) {
      throw new ValidationError(
        `A duração do bloco deve ficar entre ${MIN_FOCUS_DURATION_MINUTES} e ${MAX_FOCUS_DURATION_MINUTES} minutos.`,
      );
    }

    return rounded;
  }

  isBreakDuration(minutes: number): boolean {
    return minutes <= BREAK_DURATION_THRESHOLD_MINUTES;
  }

  computeTodaySummary(
    focus: FocusSessionState,
    todayISO: string,
    goals: GoalItem[] = [],
  ): FocusSessionSummary {
    const allSessions = focus.sessions ?? [];
    const todaySessions = allSessions.filter((session) => session.date === todayISO);
    const sessionsCount = todaySessions.length;
    const totalMinutes = todaySessions.reduce(
      (acc, session) => acc + session.minutes,
      0,
    );

    const linkedGoalId = focus.goalId?.trim() || undefined;
    const linkedGoal = linkedGoalId
      ? goals.find((goal) => goal.id === linkedGoalId)
      : undefined;
    const linkedMetrics = linkedGoalId
      ? this.computeGoalFocusMetrics(linkedGoalId, focus)
      : { sessionsCount: 0, totalMinutes: 0, isCurrentPriority: false };

    return {
      sessionsCount,
      totalMinutes,
      formattedSummary: `Hoje: ${sessionsCount} ${sessionsCount === 1 ? "bloco" : "blocos"} · ${totalMinutes} min`,
      linkedGoalId,
      linkedGoalTitle: linkedGoal?.title,
      linkedGoalSessionsCount: linkedMetrics.sessionsCount,
      linkedGoalMinutes: linkedMetrics.totalMinutes,
    };
  }

  computeGoalFocusMetrics(
    goalId: string,
    focus: FocusSessionState,
  ): GoalFocusMetrics {
    const linkedSessions = (focus.sessions ?? []).filter(
      (session) => session.goalId === goalId,
    );
    const totalMinutes = linkedSessions.reduce(
      (acc, session) => acc + session.minutes,
      0,
    );

    return {
      sessionsCount: linkedSessions.length,
      totalMinutes,
      isCurrentPriority: focus.goalId === goalId,
    };
  }

  computeCircleGeometry(progress: number): FocusTimerCircleGeometry {
    const safeProgress = Number.isFinite(progress)
      ? Math.min(1, Math.max(0, progress))
      : 0;
    const dashOffset = FOCUS_CIRCLE_CIRCUMFERENCE * (1 - safeProgress);
    const angleRadians = (-90 + 360 * safeProgress) * (Math.PI / 180);
    const dotX =
      FOCUS_CIRCLE_CENTER + FOCUS_CIRCLE_RADIUS * Math.cos(angleRadians);
    const dotY =
      FOCUS_CIRCLE_CENTER + FOCUS_CIRCLE_RADIUS * Math.sin(angleRadians);

    return {
      dashOffset,
      dotX,
      dotY,
      showDot: safeProgress > 0,
    };
  }

  async getFocusState(): Promise<FocusSessionState> {
    return this.focusDataSource.getFocusState();
  }

  async savePriority(input: FocusPriorityInput): Promise<FocusSessionState> {
    const validated = this.validatePriority(input);
    return this.focusDataSource.updatePriority(validated);
  }

  async saveDuration(minutes: number): Promise<FocusSessionState> {
    const validatedMinutes = this.validateDurationMinutes(minutes);
    return this.focusDataSource.updateDuration(validatedMinutes);
  }

  async recordCompletedSession(
    minutes: number,
    label: string,
    dateISO: string,
    goalId?: string,
  ): Promise<FocusSessionRecord> {
    const validatedMinutes = this.validateDurationMinutes(minutes);
    const trimmedDate = dateISO.trim();
    if (!trimmedDate) {
      throw new ValidationError("Informe a data da sessão de foco.");
    }

    const trimmedLabel = label.trim() || "Sessão de foco";
    const normalizedGoalId = goalId?.trim() || undefined;

    return this.focusDataSource.recordSession({
      date: trimmedDate,
      minutes: validatedMinutes,
      label: trimmedLabel,
      ...(normalizedGoalId ? { goalId: normalizedGoalId } : {}),
    });
  }
}
