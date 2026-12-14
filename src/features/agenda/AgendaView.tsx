"use client";
import { Board } from "./Board";
import { GoogleCalendar } from "./GoogleCalendar";

import React, { useMemo, useState } from "react";
import { ListChecks, Pencil, Plus, Trash2, X } from "lucide-react";
import { AppShell } from "@/features/shell";
import { useCaderno } from "@/shared/lib/caderno-store";
import { getTodayISO } from "@/shared/lib/date";
import type { AgendaTask, TaskCategory, TaskRecurrence } from "@/shared/types/domain";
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
  const { state, toggleTask, updateTask, deleteTask, addTaskSubtask, toggleTaskSubtask, deleteTaskSubtask } = useCaderno();
  const [expandedTaskId, setExpandedTaskId] = useState<string | null>(null);
  const [subtaskDraft, setSubtaskDraft] = useState("");
  const [selectedDate, setSelectedDate] = useState<string>(getTodayISO());
  const [weekStart, setWeekStart] = useState<string>(() =>
    getWeekStartMonday(getTodayISO())
  );
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>("all");
  const [viewMode, setViewMode] = useState<"week" | "month">("week");
  const [newTaskOpen, setNewTaskOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<AgendaTask | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editSubtitle, setEditSubtitle] = useState("");
  const [editTime, setEditTime] = useState("09:00");
  const [editDate, setEditDate] = useState(getTodayISO());
  const [editCategory, setEditCategory] = useState<TaskCategory>("work");
  const [editRecurrence, setEditRecurrence] = useState<TaskRecurrence>("none");
  const [editUrgent, setEditUrgent] = useState(false);

  React.useEffect(() => {
    const key = "caderno-find-task";
    function locate() {
      const id = sessionStorage.getItem(key);
      if (!id) return;
      const task = state.tasks.find(t => t.id === id);
      if (!task) return;
      setSelectedDate(task.date);
      setWeekStart(getWeekStartMonday(task.date));
      setCategoryFilter("all");
      setViewMode("week");
      setExpandedTaskId(task.id);
      sessionStorage.removeItem(key);
    }
    locate();
    window.addEventListener(key, locate);
    return () => window.removeEventListener(key, locate);
  }, [state.tasks]);

  const startEditTask = (task: AgendaTask) => {
    setEditingTask(task);
    setEditTitle(task.title);
    setEditSubtitle(task.subtitle);
    setEditTime(task.time);
    setEditDate(task.date);
    setEditCategory(task.category);
    setEditRecurrence(task.recurrence ?? "none");
    setEditUrgent(Boolean(task.urgent));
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
      recurrence: editRecurrence,
      monthDay: editDate === editingTask.date && editRecurrence === "monthly" ? editingTask.monthDay : undefined,
      urgent: editUrgent,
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

  const touch = React.useRef<[number,number] | null>(null);
  function handlePreviousWeek() {
    if (viewMode === "month") {
      const d = new Date(`${selectedDate}T12:00:00Z`);
      d.setUTCMonth(d.getUTCMonth() - 1, 1);
      const iso = d.toISOString().slice(0, 10);
      setSelectedDate(iso);
      setWeekStart(getWeekStartMonday(iso));
      return;
    }
    setWeekStart((prev) => addDays(prev, -7));
    setSelectedDate((prev) => addDays(prev, -7));
  }

  function handleNextWeek() {
    if (viewMode === "month") {
      const d = new Date(`${selectedDate}T12:00:00Z`);
      d.setUTCMonth(d.getUTCMonth() + 1, 1);
      const iso = d.toISOString().slice(0, 10);
      setSelectedDate(iso);
      setWeekStart(getWeekStartMonday(iso));
      return;
    }
    setWeekStart((prev) => addDays(prev, 7));
    setSelectedDate((prev) => addDays(prev, 7));
  }

  const monthLabel = useMemo(() => {
    const d = new Date(`${selectedDate}T12:00:00Z`);
    const label = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" }).format(d);
    return label.charAt(0).toUpperCase() + label.slice(1);
  }, [selectedDate]);

  const monthDays = useMemo(() => {
    const base = new Date(`${selectedDate}T12:00:00Z`);
    const year = base.getUTCFullYear();
    const month = base.getUTCMonth();
    const first = new Date(Date.UTC(year, month, 1, 12));
    const offset = (first.getUTCDay() + 6) % 7;
    const gridStart = new Date(first);
    gridStart.setUTCDate(first.getUTCDate() - offset);
    const todayIso = getTodayISO();
    return Array.from({ length: 42 }, (_, idx) => {
      const cell = new Date(gridStart);
      cell.setUTCDate(gridStart.getUTCDate() + idx);
      const iso = cell.toISOString().slice(0, 10);
      return {
        iso,
        dayNumber: cell.getUTCDate(),
        inMonth: cell.getUTCMonth() === month,
        isToday: iso === todayIso,
      };
    });
  }, [selectedDate]);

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
        <GoogleCalendar key={selectedDate} day={selectedDate} />

        <Board start={weekStart} />
        {/* Seletor semanal / mensal */}
        <div className="touch-pan-y touch-pinch-zoom" onTouchStart={e => {
          touch.current = e.touches.length === 1 ? [e.touches[0].clientX,e.touches[0].clientY] : null;
        }} onTouchEnd={e => {
          const origin = touch.current;
          touch.current = null;
          if (!origin) return;
          const dx = e.changedTouches[0].clientX - origin[0];
          const dy = e.changedTouches[0].clientY - origin[1];
          if (Math.abs(dx) > Math.max(70,2*Math.abs(dy))) {
            if (dx < 0) handleNextWeek(); else handlePreviousWeek();
          }
        }}>
        <Card className="p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-medium text-[var(--text-dark-primary)]">
              {viewMode === "month" ? monthLabel : weekRangeLabel}
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex rounded-full border border-[var(--surface-dark-border)] p-0.5 text-xs" role="group" aria-label="Alternar visão da agenda">
                <button
                  type="button"
                  aria-pressed={viewMode === "week"}
                  onClick={() => setViewMode("week")}
                  className={`rounded-full px-3 py-1 transition-colors cursor-pointer ${viewMode === "week" ? "bg-[#f5f5f5] font-medium text-[#111111]" : "text-[var(--text-dark-secondary)] hover:text-white"}`}
                >
                  Semana
                </button>
                <button
                  type="button"
                  aria-pressed={viewMode === "month"}
                  onClick={() => setViewMode("month")}
                  className={`rounded-full px-3 py-1 transition-colors cursor-pointer ${viewMode === "month" ? "bg-[#f5f5f5] font-medium text-[#111111]" : "text-[var(--text-dark-secondary)] hover:text-white"}`}
                >
                  Mês
                </button>
              </div>
              <div className="flex items-center gap-1 [&>button]:px-2">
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
          </div>

          {viewMode === "week" ? (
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
                        ? "text-inherit"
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
                          ? "text-inherit"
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
          ) : (
            <div className="mt-4 space-y-2" role="group" aria-label="Calendário mensal">
              <label className="mb-3 flex flex-wrap items-center gap-2 text-sm">Ir para
                <input type="month" className="min-w-0 rounded-lg bg-[var(--surface-dark-elevated)] p-2" value={selectedDate.slice(0,7)} onChange={e => {
                  if (!e.target.value) return;
                  const first = e.target.value + "-01";
                  setSelectedDate(first);
                  setWeekStart(getWeekStartMonday(first));
                }}/>
              </label>
              <div className="grid grid-cols-7 gap-1 text-center text-xs text-[var(--text-dark-secondary)]">
                {["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"].map((wd) => (
                  <span key={wd} className="py-1">{wd}</span>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
                {monthDays.map((day) => {
                  const selected = day.iso === selectedDate;
                  const dayItems = state.tasks.filter((t) => t.date === day.iso);
                  const hasUrgent = dayItems.some((t) => t.urgent && !t.completed);
                  return (
                    <button
                      key={day.iso}
                      type="button"
                      onClick={() => {
                        setSelectedDate(day.iso);
                        setWeekStart(getWeekStartMonday(day.iso));
                      }}
                      aria-pressed={selected}
                      aria-label={`${day.dayNumber} (${dayItems.length} tarefas)`}
                      className={`flex min-h-12 flex-col items-center justify-center rounded-lg border p-1 transition-colors cursor-pointer ${
                        selected
                          ? "border-white bg-[#f5f5f5] text-[#111111]"
                          : day.inMonth
                            ? "border-[var(--surface-dark-border)] bg-[var(--surface-dark-elevated)] text-[var(--text-dark-primary)] hover:bg-[#2a2a2a]"
                            : "border-transparent bg-transparent text-[var(--text-dark-muted)] opacity-50 hover:opacity-80"
                      }`}
                    >
                      <span className="tabular-nums text-xs font-medium">{day.dayNumber}</span>
                      {dayItems.length > 0 && (
                        <span
                          aria-hidden="true"
                          style={{ backgroundColor: hasUrgent ? "var(--role-urgent)" : selected ? "#dddddd" : "var(--role-work)" }}
                          className={`mt-1 min-w-4 rounded-full px-1 text-[10px] ${selected && !hasUrgent ? "text-[#111111]" : "text-[var(--month-count)]"}`}
                        >{dayItems.length}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </Card>
        </div>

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
                      : task.urgent
                        ? "text-[var(--role-urgent)]"
                        : isWork
                          ? "text-[var(--role-work)]"
                          : "text-[var(--role-personal)]";
                    const subtitleColor = task.completed
                      ? "text-[var(--role-done)]"
                      : task.urgent
                        ? "text-[var(--role-urgent)]"
                        : isWork
                          ? "text-[var(--role-work)]"
                          : "text-[var(--role-personal)]";
                    const categoryLabel = isWork ? "Trabalho" : "Pessoal";

                    const subtasks = task.subtasks ?? [];
                    const subtasksDone = subtasks.filter((s) => s.completed).length;
                    const expanded = expandedTaskId === task.id;

                    return (
                      <li
                        key={task.id}
                        className="py-4"
                      >
                        <div className="grid grid-cols-[68px_1fr_auto] items-center gap-2">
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
                              {task.urgent && !task.completed ? " · Urgente" : ""}
                              {task.recurrence === "daily" ? " · Diária" : task.recurrence === "weekly" ? " · Semanal" : task.recurrence === "monthly" ? " · Mensal" : ""}
                              {subtasks.length > 0 ? ` · ${subtasksDone}/${subtasks.length} etapas` : ""}
                              {task.goalId ? (() => {
                                const g = state.goals.find((item) => item.id === task.goalId);
                                return g ? ` · Meta: ${g.title}` : "";
                              })() : ""}
                            </p>
                          </div>

                          <div className="flex items-center justify-end gap-1.5">
                            <Checkbox
                              checked={task.completed}
                              onChange={() => toggleTask(task.id)}
                              label={`Marcar "${task.title}" como ${
                                task.completed ? "pendente" : "concluída"
                              }`}
                            />
                            <button
                              type="button"
                              onClick={() => { setExpandedTaskId(expanded ? null : task.id); setSubtaskDraft(""); }}
                              aria-label={`Subtarefas de ${task.title}`}
                              aria-expanded={expanded}
                              title="Subtarefas"
                              className={`grid h-8 w-8 place-items-center rounded-lg transition-colors hover:bg-[var(--surface-dark-elevated)] hover:text-white cursor-pointer ${expanded || subtasks.length > 0 ? "text-[var(--text-dark-primary)]" : "text-[var(--text-dark-muted)]"}`}
                            >
                              <ListChecks className="h-4 w-4" aria-hidden="true" />
                            </button>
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
                        </div>

                        {expanded && (
                          <div className="mt-3 ml-[76px] space-y-2 rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] p-3">
                            {subtasks.length > 0 && (
                              <ul className="space-y-1.5">
                                {subtasks.map((sub) => (
                                  <li key={sub.id} className="flex items-center justify-between gap-2 text-xs">
                                    <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2">
                                      <input
                                        type="checkbox"
                                        checked={sub.completed}
                                        onChange={() => toggleTaskSubtask(task.id, sub.id)}
                                        className="size-3.5 accent-white"
                                      />
                                      <span className={sub.completed ? "line-through text-[var(--role-done)]" : "text-[var(--text-dark-primary)]"}>
                                        {sub.title}
                                      </span>
                                    </label>
                                    <button
                                      type="button"
                                      onClick={() => deleteTaskSubtask(task.id, sub.id)}
                                      aria-label={`Remover subtarefa ${sub.title}`}
                                      className="rounded p-0.5 text-[var(--text-dark-muted)] hover:text-[var(--role-urgent)] cursor-pointer"
                                    >
                                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                                    </button>
                                  </li>
                                ))}
                              </ul>
                            )}
                            <form
                              onSubmit={(e) => {
                                e.preventDefault();
                                if (!subtaskDraft.trim()) return;
                                addTaskSubtask(task.id, subtaskDraft);
                                setSubtaskDraft("");
                              }}
                              className="flex items-center gap-2"
                            >
                              <input
                                type="text"
                                value={subtaskDraft}
                                onChange={(e) => setSubtaskDraft(e.target.value)}
                                placeholder="Nova subtarefa…"
                                aria-label={`Adicionar subtarefa em ${task.title}`}
                                className="min-w-0 flex-1 rounded-lg border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] px-2.5 py-1.5 text-xs text-[var(--text-dark-primary)] placeholder:text-[var(--text-dark-secondary)] focus:outline-none"
                              />
                              <button
                                type="submit"
                                className="rounded-lg bg-[var(--surface-dark-elevated)] px-2.5 py-1.5 text-xs font-medium text-white hover:opacity-90 cursor-pointer"
                              >
                                Adicionar
                              </button>
                            </form>
                          </div>
                        )}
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
          <div className="grid grid-cols-2 gap-3">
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
            <label className="block text-sm">
              <span className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-[var(--text-dark-secondary)]">
                Repetição
              </span>
              <select
                value={editRecurrence}
                onChange={(e) => setEditRecurrence(e.target.value as TaskRecurrence)}
                className="w-full rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3 py-2.5 text-sm text-[var(--text-dark-primary)]"
              >
                <option value="none">Não repetir</option>
                <option value="daily">Diária</option>
                <option value="weekly">Semanal</option>
            <option value="monthly">Mensal</option>
              </select>
            </label>
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-xs text-[var(--text-dark-primary)]">
            <input
              type="checkbox"
              checked={editUrgent}
              onChange={(e) => setEditUrgent(e.target.checked)}
              className="size-4 accent-[var(--role-urgent)]"
            />
            <span>Marcar como urgente</span>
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
