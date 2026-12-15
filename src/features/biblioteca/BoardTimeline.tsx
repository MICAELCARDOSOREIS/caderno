"use client";

import {
  ArrowLeft,
  ArrowRight,
  CalendarRange,
  CheckCircle2,
  Circle,
  Clock,
  Ellipsis,
  Lock,
  Plus,
  Trash2,
} from "lucide-react";
import type { BoardTimelineData, TimelineMilestone } from "@/shared/lib/studio";
import type { LibraryItem } from "@/shared/types/domain";
import type { Point } from "./mapGeometry";
import s from "./board.module.css";

export type TimelineLibraryItem = LibraryItem & { studio: BoardTimelineData };

export function isTimelineItem(item: LibraryItem): item is TimelineLibraryItem {
  return item.studio?.kind === "timeline";
}

export function timelineSize(item: TimelineLibraryItem) {
  const count = Math.max(2, item.studio.milestones.length);
  return {
    w: Math.max(580, Math.min(1100, count * 204 + 32)),
    h: 214,
  };
}

const STATUS_CYCLE: TimelineMilestone["status"][] = ["planejado", "andamento", "concluido"];
const STATUS_META: Record<
  TimelineMilestone["status"],
  { label: string; tone: "work" | "focus" | "done" }
> = {
  planejado: { label: "Planejado", tone: "work" },
  andamento: { label: "Em andamento", tone: "focus" },
  concluido: { label: "Concluído", tone: "done" },
};

type Props = {
  item: TimelineLibraryItem;
  point: Point;
  tool: "select" | "marquee" | "pan" | "link" | "pen" | "highlighter";
  selected: boolean;
  onSelect: (additive: boolean) => void;
  onActivateLink: () => void;
  onRename: (title: string) => void;
  onChange: (next: BoardTimelineData) => void;
  onMoveKey: (dx: number, dy: number) => void;
  onOptions: () => void;
};

export function BoardTimeline({
  item,
  point,
  tool,
  selected,
  onSelect,
  onActivateLink,
  onRename,
  onChange,
  onMoveKey,
  onOptions,
}: Props) {
  const locked = Boolean(item.layout?.locked);
  const { milestones } = item.studio;
  const dims = timelineSize(item);

  function addMilestone() {
    const next: TimelineMilestone = {
      id: crypto.randomUUID(),
      period: `Etapa ${milestones.length + 1}`,
      title: "Novo marco",
      status: "planejado",
      tone: "work",
    };
    onChange({ ...item.studio, milestones: [...milestones, next] });
  }

  function updateMilestone(id: string, patch: Partial<TimelineMilestone>) {
    onChange({
      ...item.studio,
      milestones: milestones.map(m => (m.id === id ? { ...m, ...patch } : m)),
    });
  }

  function removeMilestone(id: string) {
    onChange({
      ...item.studio,
      milestones: milestones.filter(m => m.id !== id),
    });
  }

  function reorderMilestone(idx: number, dir: -1 | 1) {
    const target = idx + dir;
    if (target < 0 || target >= milestones.length) return;
    const copy = [...milestones];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    onChange({ ...item.studio, milestones: copy });
  }

  return (
    <article
      className={s.widgetCard}
      data-card={item.id}
      data-timeline={item.id}
      data-selected={selected}
      data-locked={locked}
      aria-label={`Linha do tempo: ${item.title || "Sem título"}`}
      style={{ left: point.x, top: point.y, width: dims.w }}
      onKeyDown={e => {
        if (!e.shiftKey || locked || tool !== "select") return;
        if ((e.target as HTMLElement).closest("input,textarea,select")) return;
        const dx = Number(e.key === "ArrowRight") - Number(e.key === "ArrowLeft");
        const dy = Number(e.key === "ArrowDown") - Number(e.key === "ArrowUp");
        if (!dx && !dy) return;
        e.preventDefault();
        onMoveKey(dx * 20, dy * 20);
      }}
    >
      <header
        className={s.widgetHead}
        data-grip=""
        onClick={e => {
          if ((e.target as HTMLElement).closest("input,button")) return;
          if (tool === "link") onActivateLink();
          else if (tool === "select") onSelect(e.shiftKey);
        }}
      >
        <CalendarRange size={15} aria-hidden="true" className={s.widgetIconHabit} />
        <input
          aria-label="Título da linha do tempo"
          value={item.title}
          maxLength={120}
          readOnly={locked}
          placeholder="Roadmap"
          onChange={e => {
            if (!locked) onRename(e.target.value);
          }}
          onBlur={() => {
            if (!locked && !item.title.trim()) onRename("Roadmap");
          }}
        />
        {locked && <Lock size={13} aria-label="Linha do tempo travada" />}
        {!locked && (
          <button
            type="button"
            aria-label="Adicionar marco na linha do tempo"
            title="Adicionar marco"
            onClick={addMilestone}
          >
            <Plus size={15} aria-hidden="true" />
          </button>
        )}
        <button
          type="button"
          data-options=""
          aria-label={`Mais opções de ${item.title || "Roadmap"}`}
          onClick={onOptions}
        >
          <Ellipsis size={16} aria-hidden="true" />
        </button>
      </header>

      <div
        className={s.timelineTrack}
        data-editor=""
        onClick={e => {
          if (tool === "link") {
            e.stopPropagation();
            onActivateLink();
          }
        }}
      >
        <div className={s.timelineRail} aria-hidden="true" />
        {milestones.map((m, idx) => {
          const meta = STATUS_META[m.status];
          const StatusIcon =
            m.status === "concluido" ? CheckCircle2 : m.status === "andamento" ? Clock : Circle;
          return (
            <div key={m.id} className={s.timelineNode}>
              <button
                type="button"
                className={s.timelineStatusBtn}
                disabled={locked}
                aria-label={`Status de ${m.title || "marco"}: ${meta.label}`}
                title={`${meta.label} (clique para alternar)`}
                style={{ color: `var(--role-${meta.tone})` }}
                onClick={() => {
                  const nextStatus =
                    STATUS_CYCLE[(STATUS_CYCLE.indexOf(m.status) + 1) % STATUS_CYCLE.length];
                  updateMilestone(m.id, {
                    status: nextStatus,
                    tone: STATUS_META[nextStatus].tone,
                  });
                }}
              >
                <StatusIcon size={16} aria-hidden="true" />
              </button>

              <div className={s.timelineCard}>
                <input
                  className={s.timelinePeriod}
                  aria-label={`Período do marco ${idx + 1}`}
                  value={m.period}
                  readOnly={locked}
                  onChange={e => updateMilestone(m.id, { period: e.target.value })}
                />
                <input
                  className={s.timelineTitle}
                  aria-label={`Título do marco ${idx + 1}`}
                  value={m.title}
                  readOnly={locked}
                  onChange={e => updateMilestone(m.id, { title: e.target.value })}
                />
                <div className={s.timelineFoot}>
                  <span style={{ color: `var(--role-${meta.tone})` }}>{meta.label}</span>
                  {!locked && (
                    <div className={s.timelineActions}>
                      <button
                        type="button"
                        aria-label={`Mover marco ${m.title} para a esquerda`}
                        disabled={idx === 0}
                        onClick={() => reorderMilestone(idx, -1)}
                      >
                        <ArrowLeft size={11} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Mover marco ${m.title} para a direita`}
                        disabled={idx === milestones.length - 1}
                        onClick={() => reorderMilestone(idx, 1)}
                      >
                        <ArrowRight size={11} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Remover marco ${m.title}`}
                        onClick={() => removeMilestone(m.id)}
                      >
                        <Trash2 size={11} aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </article>
  );
}
