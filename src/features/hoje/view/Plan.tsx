"use client";

import { useRouter } from "next/navigation";
import { Sparkles } from "lucide-react";
import { Button } from "@/shared/ui";
import { useTodayPlanViewModel } from "../viewmodel/useTodayPlanViewModel";

export function Plan() {
  const router = useRouter();
  const [
    {
      proposed,
      localPlan,
      schedule,
      isRanked,
      highlightedGoal,
      hasContent,
      prompt,
      preview,
      busy,
      notice,
    },
    {
      moveProposedTaskToToday,
      generateAiPlan,
      prioritizeWithAi,
      resetRanking,
      applyProposedSchedule,
      getPrefillPrompt,
    },
  ] = useTodayPlanViewModel();

  if (!hasContent) return null;

  const { task, count, slot } = proposed;

  async function handleGenerate() {
    if (
      !confirm(
        "Enviar ao provedor de IA a prioridade, a quantidade de atrasos e a meta exibida para sugerir um plano?",
      )
    ) {
      return;
    }
    await generateAiPlan();
  }

  async function handlePrioritize() {
    if (
      !confirm(
        "Enviar os títulos, urgências, prazos e horários livres dos blocos listados ao provedor de IA?",
      )
    ) {
      return;
    }
    await prioritizeWithAi();
  }

  function handleAnalyzeInChat() {
    sessionStorage.setItem("caderno-chat-prefill", getPrefillPrompt());
    router.push("/chat");
  }

  function handleApplySchedule() {
    if (!confirm("Mover as tarefas listadas para os horários propostos?")) return;
    applyProposedSchedule();
  }

  return (
    <section
      aria-label="Plano sugerido"
      className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] p-5"
    >
      <div className="min-w-0 flex-1 basis-60 break-words">
        <h2 className="text-xs font-medium text-[var(--text-dark-secondary)]">
          {count ? `${count} em atraso` : "Próximo passo"}
        </h2>
        {task && (
          <p className="mt-1 font-medium">
            {task.time} · {task.title}
          </p>
        )}
        {highlightedGoal && (
          <p className="mt-1 text-sm">
            Faltam {highlightedGoal.target - highlightedGoal.current}{" "}
            {highlightedGoal.unitLabel} para {highlightedGoal.title}.
          </p>
        )}
        {count > 0 && !slot && (
          <p className="text-sm">Nenhum horário livre até as 21h.</p>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        {slot && (
          <Button size="sm" onClick={moveProposedTaskToToday}>
            Mover para hoje às {slot}
          </Button>
        )}
        <Button
          size="sm"
          variant="secondary"
          className="gap-2"
          disabled={busy}
          onClick={handleGenerate}
        >
          <Sparkles size={14} aria-hidden />
          {busy ? "Gerando…" : "Sugerir plano com IA"}
        </Button>
        <Button size="sm" variant="ghost" onClick={handleAnalyzeInChat}>
          Planejar no Chat
        </Button>
      </div>
      {schedule.length > 0 && (
        <details className="basis-full text-sm">
          <summary className="cursor-pointer py-2">
            Reorganizar atrasos · próximos 7 dias
          </summary>
          <p className="text-xs">
            Blocos de 30 minutos das 8h às 21h. Urgências primeiro.{" "}
            {count - schedule.length} sem horário.
          </p>
          {localPlan.length > 1 && localPlan.length <= 10 && (
            <Button
              size="sm"
              variant="secondary"
              disabled={busy}
              onClick={isRanked ? resetRanking : handlePrioritize}
            >
              {isRanked ? "Voltar à ordem local" : "Priorizar com IA"}
            </Button>
          )}
          {localPlan.length > 10 && (
            <p>Para priorizar com IA, reduza a lista a até dez atrasos.</p>
          )}
          <p role="status">
            {isRanked
              ? "Ordem sugerida pela IA. Confira antes de aplicar."
              : notice}
          </p>
          <ul className="my-3 max-h-56 overflow-auto">
            {schedule.map(({ task: scheduledTask, date, time }) => (
              <li className="break-words py-1" key={scheduledTask.id}>
                {date.slice(8)}/{date.slice(5, 7)} às {time} ·{" "}
                {scheduledTask.title}
              </li>
            ))}
          </ul>
          <Button size="sm" disabled={busy} onClick={handleApplySchedule}>
            Aplicar horários
          </Button>
        </details>
      )}
      {preview?.prompt === prompt && (
        <p
          role="status"
          className="basis-full whitespace-pre-wrap break-words border-t border-[var(--surface-dark-border)] pt-3 text-sm"
        >
          {preview.text}
        </p>
      )}
    </section>
  );
}
