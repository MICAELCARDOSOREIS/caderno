"use client";

import React, { useMemo, useState } from "react";
import { ArrowUpRight, Link2, Plus, X } from "lucide-react";
import { Badge, Button, Card, Checkbox } from "@/shared/ui";
import { useCaderno } from "@/shared/lib/caderno-store";

type LinkEntityType = "task" | "goal" | "idea" | "library";

interface SpaceItemsSectionProps {
  spaceId: string;
  spaceName: string;
}

export function SpaceItemsSection({
  spaceId,
  spaceName,
}: SpaceItemsSectionProps) {
  const {
    state,
    toggleTask,
    incrementGoal,
    updateTask,
    updateGoal,
    updateIdea,
    updateLibraryItem,
  } = useCaderno();

  const [entityType, setEntityType] = useState<LinkEntityType>("task");
  const [selectedItemId, setSelectedItemId] = useState("");

  const linkedTasks = useMemo(
    () => state.tasks.filter((t) => t.spaceId === spaceId),
    [state.tasks, spaceId]
  );
  const linkedGoals = useMemo(
    () => state.goals.filter((g) => g.spaceId === spaceId),
    [state.goals, spaceId]
  );
  const linkedIdeas = useMemo(
    () => state.ideas.filter((i) => i.spaceId === spaceId),
    [state.ideas, spaceId]
  );
  const linkedLibrary = useMemo(
    () => state.library.filter(l => !l.trashed && !l.archived).filter((l) => l.spaceId === spaceId),
    [state.library, spaceId]
  );

  const availableOptions = useMemo(() => {
    switch (entityType) {
      case "task":
        return state.tasks
          .filter((t) => t.spaceId !== spaceId)
          .map((t) => ({ id: t.id, label: `${t.title} (${t.time})` }));
      case "goal":
        return state.goals
          .filter((g) => g.spaceId !== spaceId)
          .map((g) => ({
            id: g.id,
            label: `${g.title} (${g.current}/${g.target})`,
          }));
      case "idea":
        return state.ideas
          .filter((i) => i.spaceId !== spaceId)
          .map((i) => ({ id: i.id, label: i.title }));
      case "library":
        return state.library.filter(l => !l.trashed && !l.archived)
          .filter((l) => l.spaceId !== spaceId)
          .map((l) => ({ id: l.id, label: `${l.title} (${l.type})` }));
    }
  }, [
    entityType,
    spaceId,
    state.tasks,
    state.goals,
    state.ideas,
    state.library,
  ]);

  const activeSelection =
    selectedItemId && availableOptions.some((o) => o.id === selectedItemId)
      ? selectedItemId
      : (availableOptions[0]?.id ?? "");

  const handleLinkItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSelection) return;
    switch (entityType) {
      case "task":
        updateTask(activeSelection, { spaceId });
        break;
      case "goal":
        updateGoal(activeSelection, { spaceId });
        break;
      case "idea":
        updateIdea(activeSelection, { spaceId });
        break;
      case "library":
        updateLibraryItem(activeSelection, { spaceId });
        break;
    }
    setSelectedItemId("");
  };

  const totalLinked =
    linkedTasks.length +
    linkedGoals.length +
    linkedIdeas.length +
    linkedLibrary.length;

  return (
    <Card className="p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-[var(--text-dark-primary)]">
            Contexto do espaço
          </h2>
          <p className="mt-0.5 text-xs text-[var(--text-dark-secondary)]">
            Tarefas, metas, ideias e links agrupados em {spaceName}.
          </p>
        </div>
        <span className="tabular-nums text-xs text-[var(--text-dark-secondary)]">
          {totalLinked} {totalLinked === 1 ? "item vinculado" : "itens vinculados"}
        </span>
      </div>

      <form
        onSubmit={handleLinkItem}
        className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center"
      >
        <label htmlFor="space-link-type" className="sr-only">
          Tipo de item para vincular
        </label>
        <select
          id="space-link-type"
          value={entityType}
          onChange={(e) => {
            setEntityType(e.target.value as LinkEntityType);
            setSelectedItemId("");
          }}
          className="rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3 py-2 text-xs text-[var(--text-dark-primary)] focus:border-white focus:outline-none"
        >
          <option value="task">Tarefa</option>
          <option value="goal">Meta</option>
          <option value="idea">Ideia</option>
          <option value="library">Biblioteca</option>
        </select>

        <label htmlFor="space-link-item" className="sr-only">
          Selecionar item para vincular
        </label>
        <select
          id="space-link-item"
          value={activeSelection}
          onChange={(e) => setSelectedItemId(e.target.value)}
          disabled={availableOptions.length === 0}
          className="min-w-0 flex-1 rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3 py-2 text-xs text-[var(--text-dark-primary)] focus:border-white focus:outline-none disabled:opacity-50"
        >
          {availableOptions.length === 0 ? (
            <option value="">Nenhum item disponível nesta categoria</option>
          ) : (
            availableOptions.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))
          )}
        </select>

        <Button
          type="submit"
          variant="secondary"
          size="sm"
          disabled={!activeSelection}
          className="gap-1.5"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Vincular ao espaço</span>
        </Button>
      </form>

      {totalLinked === 0 ? (
        <div className="mt-5 rounded-xl border border-dashed border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-4 py-6 text-center">
          <p className="text-xs text-[var(--text-dark-secondary)]">
            Nenhum item vinculado ainda. Use o seletor acima para reunir tarefas,
            metas, ideias ou links de {spaceName} aqui.
          </p>
        </div>
      ) : (
        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
          {linkedTasks.length > 0 && (
            <div className="rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] p-4">
              <p className="text-xs font-medium uppercase tracking-[0.06em] text-[var(--text-dark-secondary)]">
                Tarefas ({linkedTasks.length})
              </p>
              <ul className="mt-2.5 divide-y divide-[var(--surface-dark-border)]">
                {linkedTasks.map((task) => (
                  <li
                    key={task.id}
                    className="flex items-center justify-between gap-2 py-2"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <Checkbox
                        checked={task.completed}
                        onChange={() => toggleTask(task.id)}
                        label={`Concluir tarefa ${task.title}`}
                      />
                      <span
                        className={`truncate text-xs ${
                          task.completed
                            ? "text-[var(--role-done)] line-through"
                            : "text-[var(--text-dark-primary)]"
                        }`}
                      >
                        {task.title}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => updateTask(task.id, { spaceId: undefined })}
                      aria-label={`Desvincular tarefa ${task.title}`}
                      className="rounded-full p-1 text-[var(--text-dark-secondary)] hover:text-white cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {linkedGoals.length > 0 && (
            <div className="rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] p-4">
              <p className="text-xs font-medium uppercase tracking-[0.06em] text-[var(--text-dark-secondary)]">
                Metas ({linkedGoals.length})
              </p>
              <ul className="mt-2.5 divide-y divide-[var(--surface-dark-border)]">
                {linkedGoals.map((goal) => (
                  <li
                    key={goal.id}
                    className="flex items-center justify-between gap-2 py-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-[var(--text-dark-primary)]">
                        {goal.title}
                      </p>
                      <p className="tabular-nums text-[11px] text-[var(--text-dark-secondary)]">
                        {goal.current}/{goal.target} {goal.unitLabel}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {goal.current < goal.target && (
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => incrementGoal(goal.id)}
                          aria-label={`Avançar meta ${goal.title}`}
                        >
                          +1
                        </Button>
                      )}
                      <button
                        type="button"
                        onClick={() => updateGoal(goal.id, { spaceId: undefined })}
                        aria-label={`Desvincular meta ${goal.title}`}
                        className="rounded-full p-1 text-[var(--text-dark-secondary)] hover:text-white cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {linkedIdeas.length > 0 && (
            <div className="rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] p-4">
              <p className="text-xs font-medium uppercase tracking-[0.06em] text-[var(--text-dark-secondary)]">
                Ideias ({linkedIdeas.length})
              </p>
              <ul className="mt-2.5 divide-y divide-[var(--surface-dark-border)]">
                {linkedIdeas.map((idea) => (
                  <li
                    key={idea.id}
                    className="flex items-center justify-between gap-2 py-2"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <Badge role={idea.category}>
                        {idea.category === "work" ? "Trabalho" : "Pessoal"}
                      </Badge>
                      <span className="truncate text-xs text-[var(--text-dark-primary)]">
                        {idea.title}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => updateIdea(idea.id, { spaceId: undefined })}
                      aria-label={`Desvincular ideia ${idea.title}`}
                      className="rounded-full p-1 text-[var(--text-dark-secondary)] hover:text-white cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {linkedLibrary.length > 0 && (
            <div className="rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] p-4">
              <p className="text-xs font-medium uppercase tracking-[0.06em] text-[var(--text-dark-secondary)]">
                Biblioteca ({linkedLibrary.length})
              </p>
              <ul className="mt-2.5 divide-y divide-[var(--surface-dark-border)]">
                {linkedLibrary.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-2 py-2"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <Link2
                        className="h-3.5 w-3.5 shrink-0 text-[var(--text-dark-secondary)]"
                        aria-hidden="true"
                      />
                      <span className="truncate text-xs text-[var(--text-dark-primary)]">
                        {item.title}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      {item.url && (
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noreferrer"
                          aria-label={`Abrir link ${item.title}`}
                          className="rounded-full p-1 text-[var(--text-dark-secondary)] hover:text-white"
                        >
                          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          updateLibraryItem(item.id, { spaceId: undefined })
                        }
                        aria-label={`Desvincular material ${item.title}`}
                        className="rounded-full p-1 text-[var(--text-dark-secondary)] hover:text-white cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
