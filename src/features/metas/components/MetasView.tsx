"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Sparkles } from "lucide-react";
import { AppShell } from "@/features/shell";
import { useCaderno } from "@/shared/lib/caderno-store";
import { Button, Card, Modal } from "@/shared/ui";
import type { GoalItem } from "@/shared/types/domain";
import { GOAL_ROLE_COLOR, getGoalPercentage } from "../constants";
import { GoalCard } from "./GoalCard";
import { NewGoalModal } from "./NewGoalModal";

type GoalsTab = "in_progress" | "completed";

export function MetasView() {
  const router = useRouter();
  const { state, addGoal, incrementGoal, updateGoal, deleteGoal } = useCaderno();
  const [activeTab, setActiveTab] = useState<GoalsTab>("in_progress");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<GoalItem | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editTarget, setEditTarget] = useState("1");
  const [editUnit, setEditUnit] = useState("");

  const startEdit = (goal: GoalItem) => {
    setEditingGoal(goal);
    setEditTitle(goal.title);
    setEditDesc(goal.description ?? "");
    setEditTarget(String(goal.target));
    setEditUnit(goal.unitLabel);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingGoal || !editTitle.trim()) return;
    const parsedTarget = Math.max(1, Number.parseInt(editTarget, 10) || 1);
    updateGoal(editingGoal.id, {
      title: editTitle.trim(),
      description: editDesc.trim(),
      target: parsedTarget,
      unitLabel: editUnit.trim() || editingGoal.unitLabel,
    });
    setEditingGoal(null);
  };

  const inProgressGoals = useMemo(
    () => state.goals.filter((goal) => goal.current < goal.target),
    [state.goals]
  );

  const completedGoals = useMemo(
    () => state.goals.filter((goal) => goal.current >= goal.target),
    [state.goals]
  );

  const topGoal = useMemo(() => {
    if (inProgressGoals.length === 0) return null;
    return inProgressGoals.reduce((best, current) =>
      getGoalPercentage(current) > getGoalPercentage(best) ? current : best
    );
  }, [inProgressGoals]);

  const visibleGoals =
    activeTab === "in_progress" ? inProgressGoals : completedGoals;

  return (
    <AppShell
      breadcrumb="Metas"
      primaryAction={
        <Button variant="primary" onClick={() => setModalOpen(true)}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Nova meta</span>
        </Button>
      }
    >
      <div className="space-y-6">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight text-[var(--text-dark-primary)] sm:text-4xl">
              Metas
            </h1>
            <p className="mt-2 text-sm text-[var(--text-dark-secondary)]">
              Transforme seus objetivos em etapas que você pode acompanhar.
            </p>
          </div>
          {inProgressGoals.length > 0 && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => {
                const summary = inProgressGoals
                  .slice(0, 5)
                  .map((g) => `${g.title} (${g.current}/${g.target} ${g.unitLabel})`)
                  .join(", ");
                const prompt = `Sugira passos práticos para destravar minhas metas em andamento: ${summary}.`;
                try {
                  sessionStorage.setItem("caderno-chat-prefill", prompt);
                } catch { /* Preferência opcional */ }
                router.push("/chat");
              }}
              className="gap-1.5 self-start sm:self-center"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sugerir passos com IA</span>
            </Button>
          )}
        </header>

        {/* Card Panorama das metas */}
        {state.goals.length > 0 && <Card className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div>
            <h2 className="text-lg font-semibold text-[var(--text-dark-primary)]">
              Panorama das metas
            </h2>
            <p className="mt-1 text-sm text-[var(--text-dark-secondary)]">
              {inProgressGoals.length}{" "}
              {inProgressGoals.length === 1
                ? "meta em andamento"
                : "metas em andamento"}
            </p>
          </div>

          {state.goals.length > 0 && <div className="min-w-0 flex-1 sm:mx-6">
            <p className="mb-2 text-sm tabular-nums">{completedGoals.length} de {state.goals.length} concluídas</p>
            <progress aria-label="Metas concluídas" className="h-2 w-full accent-white" max={state.goals.length} value={completedGoals.length} />
          </div>}
          <div className="sm:text-right">
            <p className="text-xs font-medium uppercase tracking-[0.06em] text-[var(--text-dark-secondary)]">
              MAIOR PROGRESSO
            </p>
            {topGoal ? (
              <p
                className="mt-1 text-sm font-medium tabular-nums"
                style={{ color: GOAL_ROLE_COLOR[topGoal.role] }}
              >
                {topGoal.title} · {getGoalPercentage(topGoal)}%
              </p>
            ) : (
              <p className="mt-1 text-sm text-[var(--text-dark-secondary)]">
                {completedGoals.length > 0
                  ? "Todas as metas concluídas · 100%"
                  : "Nenhuma meta em andamento"}
              </p>
            )}
          </div>
        </Card>}

        {/* Tabs Em andamento / Concluídas */}
        <div
          role="tablist"
          aria-label="Filtrar metas por status"
          className="flex items-center gap-2"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "in_progress"}
            onClick={() => setActiveTab("in_progress")}
            className={`rounded-full px-4 py-1.5 text-sm transition-colors cursor-pointer ${
              activeTab === "in_progress"
                ? "bg-[#f5f5f5] font-medium text-[#111111]"
                : "border border-[var(--surface-dark-border)] bg-[var(--surface-dark-elevated)] text-[var(--text-dark-secondary)] hover:text-white"
            }`}
          >
            Em andamento
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "completed"}
            onClick={() => setActiveTab("completed")}
            className={`rounded-full px-4 py-1.5 text-sm transition-colors cursor-pointer ${
              activeTab === "completed"
                ? "bg-[#f5f5f5] font-medium text-[#111111]"
                : "border border-[var(--surface-dark-border)] bg-[var(--surface-dark-elevated)] text-[var(--text-dark-secondary)] hover:text-white"
            }`}
          >
            Concluídas
          </button>
        </div>

        {/* Grid de cards de metas */}
        {visibleGoals.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {visibleGoals.map((goal) => (
              <GoalCard
                key={goal.id}
                goal={goal}
                onIncrement={incrementGoal}
                onEdit={startEdit}
                onDelete={deleteGoal}
              />
            ))}
          </div>
        ) : (
          <Card className="p-8 text-center">
            <p className="text-sm text-[var(--text-dark-secondary)]">
              {activeTab === "in_progress"
                ? "Nenhuma meta em andamento no momento."
                : "Nenhuma meta concluída ainda."}
            </p>
            {!state.goals.length && <Button className="mt-4" onClick={() => setModalOpen(true)}>Definir primeira meta</Button>}
          </Card>
        )}
      </div>

      <NewGoalModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onCreate={addGoal}
      />

      <Modal open={editingGoal !== null} onClose={() => setEditingGoal(null)} title="Editar meta">
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <label className="block text-sm">
            <span className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-[var(--text-dark-secondary)]">Título da meta</span>
            <input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} required className="w-full rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3 py-2.5 text-sm text-[var(--text-dark-primary)]" />
          </label>
          <label className="block text-sm">
            <span className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-[var(--text-dark-secondary)]">Descrição</span>
            <input value={editDesc} onChange={(e) => setEditDesc(e.target.value)} className="w-full rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3 py-2.5 text-sm text-[var(--text-dark-primary)]" />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm">
              <span className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-[var(--text-dark-secondary)]">Total</span>
              <input type="number" min={1} value={editTarget} onChange={(e) => setEditTarget(e.target.value)} required className="w-full rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3 py-2.5 text-sm text-[var(--text-dark-primary)]" />
            </label>
            <label className="block text-sm">
              <span className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-[var(--text-dark-secondary)]">Unidade</span>
              <input value={editUnit} onChange={(e) => setEditUnit(e.target.value)} required className="w-full rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3 py-2.5 text-sm text-[var(--text-dark-primary)]" />
            </label>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="secondary" onClick={() => setEditingGoal(null)}>Cancelar</Button>
            <Button type="submit" variant="primary">Salvar alterações</Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
