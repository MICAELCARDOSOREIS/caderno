"use client";

import React, { useMemo, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { AppShell } from "@/features/shell";
import { useCaderno } from "@/shared/lib/caderno-store";
import { getTodayISO } from "@/shared/lib/date";
import type { AgendaTask, TaskCategory } from "@/shared/types/domain";
import { Badge, Button, Card, Checkbox, Modal } from "@/shared/ui";
import {
  addDays,
  formatFullDatePtBr,
  formatWeekRange,
  getWeekDays,
  getWeekStartMonday,
} from "./date-utils";
import { NewTaskModal } from "./NewTaskModal";

type CategoryFilter = "all" | TaskCategory;

const FILTER_OPTIONS: Array<{ value: CategoryFilter; label: string }> = [
  { value: "all", label: "Tudo" },
  { value: "work", label: "Trabalho" },
  { value: "personal", label: "Pessoal" },
];

export function AgendaView() {
  const { state, toggleTask, updateTask, deleteTask } = useCaderno();
  const [selectedDate, setSelectedDate] = useState<string>(getTodayISO());
  const [weekStart, setWeekStart] = useState<string>(() =>
    getWeekStartMonday(getTodayISO())
  );
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>("all");
  const [newTaskOpen, setNewTaskOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<AgendaTask | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editSubtitle, setEditSubtitle] = useState("");
  const [editTime, setEditTime] = useState("09:00");
  const [editDate, setEditDate] = useState(getTodayISO());
  const [editCategory, setEditCategory] = useState<TaskCategory>("work");

  const startEditTask = (task: AgendaTask) => {
    setEditingTask(task);
    setEditTitle(task.title);
    setEditSubtitle(task.subtitle);
    setEditTime(task.time);
    setEditDate(task.date);
    setEditCategory(task.category);
  };

  const handleSaveEditTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTask || !editTitle.trim()) return;
    updateTask(editingTask.id, {
      title: editTitle.trim(),
      subtitle: editSubtitle.trim(),
      time: editTime,
      date: editDate,
      category: editCategory,
    });
    setEditingTask(null);
  };

  const weekDays = useMemo(() => getWeekDays(weekStart), [weekStart]);
  const weekRangeLabel = useMemo(
    () => formatWeekRange(weekStart),
    [weekStart]
  );
  const selectedDateTitle = useMemo(
    () => formatFullDatePtBr(selectedDate),
    [selectedDate]
  );

  const dayTasks = useMemo(() => {
    return state.tasks
      .filter((task) => task.date === selectedDate)
      .sort((a, b) => a.time.localeCompare(b.time));
  }, [state.tasks, selectedDate]);

  const filteredTasks = useMemo(() => {
    if (categoryFilter === "all") return dayTasks;
    return dayTasks.filter((task) => task.category === categoryFilter);
  }, [dayTasks, categoryFilter]);

  const summary = useMemo(() => {
    const total = dayTasks.length;
    const completed = dayTasks.filter((t) => t.completed).length;
    const pendingTasks = dayTasks.filter((t) => !t.completed);
    const pendingWork = pendingTasks.filter(
      (t) => t.category === "work"
    ).length;
    const pendingPersonal = pendingTasks.filter(
      (t) => t.category === "personal"
    ).length;
    return {
      total,
      completed,
      pendingTotal: pendingTasks.length,
      pendingWork,
      pendingPersonal,
    };
  }, [dayTasks]);

  function handlePreviousWeek() {
    setWeekStart((prev) => addDays(prev, -7));
    setSelectedDate((prev) => addDays(prev, -7));
  }

  function handleNextWeek() {
    setWeekStart((prev) => addDays(prev, 7));
    setSelectedDate((prev) => addDays(prev, 7));
  }

  function handleGoToday() {
    setWeekStart(getWeekStartMonday(getTodayISO()));
    setSelectedDate(getTodayISO());
  }

  function getFilterPillClass(value: CategoryFilter, active: boolean): string {
    if (value === "all") {
      return active
        ? "bg-[#f5f5f5] text-[#111111] font-medium"
        : "bg-[var(--surface-dark-elevated)] text-[var(--text-dark-secondary)] hover:text-white";
    }
    if (value === "work") {
      return active
        ? "bg-[var(--role-work)] text-[#111111] font-medium"
        : "bg-[var(--role-work-bg)] text-[var(--role-work)] border border-[var(--role-work)]/25 hover:border-[var(--role-work)]/50";
    }
    return active
      ? "bg-[var(--role-personal)] text-[#111111] font-medium"
      : "bg-[var(--role-personal-bg)] text-[var(--role-personal)] border border-[var(--role-personal)]/25 hover:border-[var(--role-personal)]/50";
  }

  return (
    <AppShell
      breadcrumb="Agenda"
      primaryAction={
        <Button variant="primary" onClick={() => setNewTaskOpen(true)}>
          <Plus className="h-4 w-4" />
          Nova tarefa
        </Button>
      }
    >
      <div className="space-y-6">
        {/* Cabeçalho */}
        <header>
          <h1 className="text-3xl font-semibold tracking-tight text-[var(--text-dark-primary)] sm:text-4xl">
            Agenda
          </h1>
          <p className="mt-1.5 text-sm text-[var(--text-dark-secondary)]">
            Seus compromissos de trabalho e da vida pessoal, em um só lugar.
          </p>
        </header>

        {/* Seletor semanal */}
        <Card className="p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-medium text-[var(--text-dark-primary)]">
              {weekRangeLabel}
            </h2>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={handlePreviousWeek}
              >
                &lt; Anterior
              </Button>
              <Button variant="secondary" size="sm" onClick={handleGoToday}>
                Hoje
              </Button>
              <Button variant="secondary" size="sm" onClick={handleNextWeek}>
                Próxima &gt;
              </Button>
            </div>
          </div>

          <div
            role="group"
            aria-label="Dias da semana"
            className="mt-4 grid grid-cols-7 gap-1 sm:gap-2.5"
          >
            {weekDays.map((day) => {
              const selected = day.iso === selectedDate;
              return (
                <button
                  key={day.iso}
                  type="button"
                  onClick={() => setSelectedDate(day.iso)}
                  aria-pressed={selected}
                  aria-label={`${day.weekdayShort} ${day.dayNumber}${day.isToday ? " Hoje" : ""}`}
                  className={`flex min-h-14 sm:min-h-[76px] flex-col items-center justify-center rounded-lg border px-0 py-1.5 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
                    selected
                      ? "border-white bg-[#f5f5f5] text-[#111111]"
                      : "border-[var(--surface-dark-border)] bg-[var(--surface-dark-elevated)] text-[var(--text-dark-primary)] hover:bg-[#2a2a2a]"
                  }`}
                >
                  <span
                    className={`text-xs ${
                      selected
                        ? "text-[#5c5c5a]"
                        : "text-[var(--text-dark-secondary)]"
                    }`}
                  >
                    {day.weekdayShort}
                  </span>
                  <span className="mt-0.5 text-lg font-semibold tabular-nums">
                    {day.dayNumber}
                  </span>
                  {day.isToday ? (
                    <span
                      className={`mt-0.5 text-xs font-medium ${
                        selected
                          ? "text-[#111111]"
                          : "text-[var(--text-dark-secondary)]"
                      }`}
                    >
                      Hoje
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </Card>

        {/* Grid principal */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_320px]">
          {/* Card esquerdo: Lista do dia */}
          <Card className="p-5 sm:p-6">
            <h2 className="text-xl font-semibold text-[var(--text-dark-primary)]">
              {selectedDateTitle}
            </h2>

            <div
              role="group"
              aria-label="Filtrar compromissos por categoria"
              className="mt-4 flex flex-wrap items-center gap-2"
            >
              {FILTER_OPTIONS.map((opt) => {
                const active = categoryFilter === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setCategoryFilter(opt.value)}
                    className={`rounded-full px-3.5 py-1 text-xs transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${getFilterPillClass(
                      opt.value,
                      active
                    )}`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {/* Tabela de compromissos */}
            <div className="mt-5">
              <div className="grid grid-cols-[68px_1fr_56px] items-center border-b border-[var(--surface-dark-border)] pb-2.5 text-xs text-[var(--text-dark-secondary)]">
                <span>Horário</span>
                <span>Compromisso</span>
                <span className="text-right">Status</span>
              </div>

              {filteredTasks.length === 0 ? (
                <div className="py-10 text-center text-sm text-[var(--text-dark-secondary)]">
                  Nenhum compromisso para este filtro.
                </div>
              ) : (
                <ul className="divide-y divide-[var(--surface-dark-border)]">
                  {filteredTasks.map((task) => {
                    const isWork = task.category === "work";
                    const timeColor = task.completed
                      ? "text-[var(--role-done)]"
                      : isWork
                        ? "text-[var(--role-work)]"
                        : "text-[var(--role-personal)]";
                    const subtitleColor = task.completed
                      ? "text-[var(--role-done)]"
                      : isWork
                        ? "text-[var(--role-work)]"
                        : "text-[var(--role-personal)]";
                    const categoryLabel = isWork ? "Trabalho" : "Pessoal";

                    return (
                      <li
                        key={task.id}
                        className="grid grid-cols-[68px_1fr_auto] items-center gap-2 py-4"
                      >
                        <span
                          className={`text-sm tabular-nums ${timeColor}`}
                        >
                          {task.time}
                        </span>

                        <div className="min-w-0 pr-2">
                          <p
                            className={`text-sm ${
                              task.completed
                                ? "line-through text-[var(--role-done)]"
                                : "font-medium text-[var(--text-dark-primary)]"
                            }`}
                          >
                            {task.title}
                          </p>
                          <p className={`mt-0.5 text-xs ${subtitleColor}`}>
                            {task.completed ? "Concluída" : categoryLabel} •{" "}
                            {task.subtitle}
                          </p>
                        </div>

                        <div className="flex items-center justify-end gap-2">
                          <Checkbox
                            checked={task.completed}
                            onChange={() => toggleTask(task.id)}
                            label={`Marcar "${task.title}" como ${
                              task.completed ? "pendente" : "concluída"
                            }`}
                          />
                          <button
                            type="button"
                            onClick={() => startEditTask(task)}
                            aria-label={`Editar tarefa ${task.title}`}
                            title="Editar tarefa"
                            className="grid h-8 w-8 place-items-center rounded-lg text-[var(--text-dark-muted)] transition-colors hover:bg-[var(--surface-dark-elevated)] hover:text-white cursor-pointer"
                          >
                            <Pencil className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteTask(task.id)}
                            aria-label={`Excluir tarefa ${task.title}`}
                            title="Excluir tarefa"
                            className="grid h-8 w-8 place-items-center rounded-lg text-[var(--text-dark-muted)] transition-colors hover:bg-[var(--surface-dark-elevated)] hover:text-[var(--role-urgent)] cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </Card>

          {/* Card direito: Resumo do dia */}
          <Card className="self-start p-5 sm:p-6">
            <h2 className="text-lg font-semibold text-[var(--text-dark-primary)]">
              Resumo do dia
            </h2>
            <p className="mt-1.5 text-sm text-[var(--text-dark-secondary)] tabular-nums">
              {summary.completed} de {summary.total} itens concluídos
            </p>

            {/* Barra de progresso segmentada */}
            <div
              role="progressbar" aria-valuenow={Math.round(100 * summary.completed / (summary.total || 1))}
              aria-label="Progresso do dia"
              className="mt-3 flex items-center gap-1.5"
            >
              {summary.total === 0 ? (
                <div className="h-1.5 flex-1 rounded-full bg-[var(--surface-dark-elevated)]" />
              ) : (
                Array.from({ length: summary.total }, (_, index) => {
                  const filled = index < summary.completed;
                  return (
                    <div
                      key={index}
                      className={`h-1.5 flex-1 rounded-full transition-colors ${
                        filled
                          ? "bg-[var(--text-dark-secondary)]"
                          : "bg-[var(--surface-dark-elevated)]"
                      }`}
                    />
                  );
                })
              )}
            </div>

            <div className="my-5 border-t border-[var(--surface-dark-border)]" />

            <div>
              <h3 className="text-sm font-semibold text-[var(--text-dark-primary)] tabular-nums">
                {summary.pendingTotal}{" "}
                {summary.pendingTotal === 1 ? "pendência" : "pendências"}
              </h3>

              <div className="mt-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <Badge role="work">Trabalho</Badge>
                  <span className="text-sm font-medium text-[var(--text-dark-primary)] tabular-nums">
                    {summary.pendingWork}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <Badge role="personal">Pessoal</Badge>
                  <span className="text-sm font-medium text-[var(--text-dark-primary)] tabular-nums">
                    {summary.pendingPersonal}
                  </span>
                </div>
              </div>
            </div>
          </Card>
        </div>
      </div>

      <NewTaskModal
        open={newTaskOpen}
        onClose={() => setNewTaskOpen(false)}
        defaultDate={selectedDate}
      />

      <Modal open={editingTask !== null} onClose={() => setEditingTask(null)} title="Editar tarefa">
        <form onSubmit={handleSaveEditTask} className="space-y-4">
          <label className="block text-sm">
            <span className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-[var(--text-dark-secondary)]">Título</span>
            <input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} required className="w-full rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3 py-2.5 text-sm text-[var(--text-dark-primary)]" />
          </label>
          <label className="block text-sm">
            <span className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-[var(--text-dark-secondary)]">Detalhes</span>
            <input value={editSubtitle} onChange={(e) => setEditSubtitle(e.target.value)} className="w-full rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3 py-2.5 text-sm text-[var(--text-dark-primary)]" />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm">
              <span className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-[var(--text-dark-secondary)]">Data</span>
              <input type="date" value={editDate} onChange={(e) => setEditDate(e.target.value)} required className="w-full rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3 py-2.5 text-sm text-[var(--text-dark-primary)]" />
            </label>
            <label className="block text-sm">
              <span className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-[var(--text-dark-secondary)]">Horário</span>
              <input type="time" value={editTime} onChange={(e) => setEditTime(e.target.value)} required className="w-full rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3 py-2.5 text-sm text-[var(--text-dark-primary)]" />
            </label>
          </div>
          <label className="block text-sm">
            <span className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-[var(--text-dark-secondary)]">
              Categoria
            </span>
            <select
              value={editCategory}
              onChange={(e) => setEditCategory(e.target.value as TaskCategory)}
              className="w-full rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3 py-2.5 text-sm text-[var(--text-dark-primary)]"
            >
              <option value="work">Trabalho</option>
              <option value="personal">Pessoal</option>
            </select>
          </label>
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="secondary" onClick={() => setEditingTask(null)}>Cancelar</Button>
            <Button type="submit" variant="primary">Salvar alterações</Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
