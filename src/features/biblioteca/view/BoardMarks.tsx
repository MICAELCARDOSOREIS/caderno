"use client";

import { ArrowRight, Check, Circle, Diamond, RectangleHorizontal, Type } from "lucide-react";
import type { BoardMark } from "@/shared/lib/studio";
import type { LibraryItem } from "@/shared/types/domain";
import { Button, Modal } from "@/shared/ui";
import s from "../board.module.css";
import { DEFAULT_BOARD_MARK } from "../model/boardConstants";
import type { MarkDraft } from "../model/libraryTypes";

export type { MarkDraft };

export const shapes = [
  ["retângulo", RectangleHorizontal, "Retângulo"],
  ["elipse", Circle, "Elipse"],
  ["losango", Diamond, "Losango"],
  ["seta", ArrowRight, "Seta"],
] as const;

const tones = {
  work: "Azul",
  focus: "Âmbar",
  personal: "Violeta",
  habit: "Celeste",
  urgent: "Carmesim",
  done: "Grafite",
};

export function MarkContent({ item }: { item: LibraryItem }) {
  const { kind } = item.mark ?? DEFAULT_BOARD_MARK;
  return (
    <>
      {kind === "seta" && (
        <svg viewBox="0 0 210 32" aria-hidden="true">
          <path
            d="M4 16 H205 M190 3 L205 16 L190 29"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </svg>
      )}
      {(item.title !== "Sem título" || (kind === "nota" && !item.content)) && (
        <strong>{item.title}</strong>
      )}
      {item.content && <span className={s.excerpt}>{item.content}</span>}
    </>
  );
}

export function MarkEditor({
  draft,
  change,
  save,
  close,
}: {
  draft: MarkDraft;
  change: (draft: MarkDraft) => void;
  save: (data: Pick<MarkDraft, "title" | "content" | "mark">) => void;
  close: () => void;
}) {
  const mark = draft.mark ?? DEFAULT_BOARD_MARK;
  const note = mark.kind === "nota";
  const text = mark.kind === "texto";
  const label = note ? "nota" : text ? "texto" : "forma";
  return (
    <Modal
      open
      title={draft.id ? "Editar " + label : text ? "Novo texto" : "Nova " + label}
      onClose={close}
    >
      <form
        className={s.note}
        onSubmit={(e) => {
          e.preventDefault();
          save({ title: draft.title.trim() || "Sem título", content: draft.content, mark });
        }}
      >
        {!note && (
          <div className={s.markChoices} role="group" aria-label="Tipo de elemento">
            {([["texto", Type, "Texto"], ...shapes] as const).map(([kind, Icon, name]) => (
              <button
                key={kind}
                type="button"
                title={name}
                aria-label={name}
                aria-pressed={mark.kind === kind}
                onClick={() => change({ ...draft, mark: { ...mark, kind } })}
              >
                <Icon size={19} />
              </button>
            ))}
          </div>
        )}
        <input
          aria-label={note ? "Título da nota" : "Texto do elemento"}
          placeholder={note ? "Título (opcional)" : "Escreva aqui…"}
          maxLength={note ? 180 : 80}
          value={draft.title}
          onChange={(e) => change({ ...draft, title: e.target.value })}
        />
        {note && (
          <textarea
            aria-label="Texto da nota"
            placeholder="Escreva aqui…"
            rows={6}
            maxLength={30000}
            value={draft.content ?? ""}
            onChange={(e) => change({ ...draft, content: e.target.value })}
          />
        )}
        <div className={s.markChoices} role="group" aria-label="Cor">
          {(Object.keys(tones) as BoardMark["tone"][]).map((tone) => (
            <button
              key={tone}
              type="button"
              aria-label={tones[tone]}
              title={tones[tone]}
              aria-pressed={mark.tone === tone}
              style={{ background: `var(--role-${tone})` }}
              onClick={() => change({ ...draft, mark: { ...mark, tone } })}
            >
              {tone === mark.tone && <Check size={18} strokeWidth={3} />}
            </button>
          ))}
        </div>
        <Button type="submit" disabled={(note || text) && !draft.title.trim() && !draft.content?.trim()}>
          Salvar {label}
        </Button>
      </form>
    </Modal>
  );
}
