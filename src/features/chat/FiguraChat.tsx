import { useState } from "react";
import Link from "next/link";
import { Download, Sparkles } from "lucide-react";
import { useCaderno } from "@/shared/lib/caderno-store";
import { getTodayISO } from "@/shared/lib/date";
import {
  type Art,
  type StickerStyle,
  MAX_EXTRA_SHEETS_PER_DAY,
  MAX_STICKERS_PER_SHEET,
  STICKER_STYLES,
  STICKER_STYLE_LABELS,
  combine,
  isImageArt,
  isoDateSchema,
  sheets,
  sticker,
  stickerImageUrl,
} from "@/shared/types/diary";
import { Figura } from "@/shared/ui/Figura";
import { Button, Modal } from "@/shared/ui";

const fieldClass =
  "mt-1.5 block min-h-10 w-full rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3 py-2 text-sm text-[var(--text-dark-primary)]";

export function FiguraChat({
  art,
  onCreateVariation,
}: {
  art: Art;
  onCreateVariation?: (label: string, style: StickerStyle) => void;
}) {
  const { state, writeDiary } = useCaderno();
  const [open, setOpen] = useState(false);
  const [journal, setJournal] = useState("principal");
  const [date, setDate] = useState(getTodayISO);
  const [index, setIndex] = useState(0);
  const [placed, setPlaced] = useState<{ label: string; href: string } | null>(null);
  const [error, setError] = useState("");

  const today = getTodayISO();
  const selected = journal === "principal" ? undefined : state.journals?.find((j) => j.id === journal);
  const entries = journal === "principal" ? state.diary : selected?.entries;
  const currentEntry = entries?.[date];
  const pages = sheets(currentEntry);
  const canAddSheet = Boolean(currentEntry) && pages.length <= MAX_EXTRA_SHEETS_PER_DAY;
  const targetPage = pages[index] ?? { title: "", text: "" };
  const sheetFull = (targetPage.stickers?.length ?? 0) >= MAX_STICKERS_PER_SHEET;

  const isRaster = isImageArt(art);
  const activeStyle: StickerStyle = isRaster ? (art.style ?? "die-cut") : "die-cut";
  const otherStyles = isRaster ? STICKER_STYLES.filter((st) => st !== activeStyle) : [];

  return (
    <div className="my-3 grid justify-items-start gap-2.5">
      <div className="relative rounded-2xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] p-3">
        <div className="w-40 drop-shadow-[0_6px_14px_rgba(0,0,0,0.45)]">
          <Figura art={art} />
        </div>
        {isRaster && (
          <span className="mt-2 inline-block rounded-full border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-2.5 py-0.5 text-[11px] text-[var(--text-dark-secondary)]">
            {STICKER_STYLE_LABELS[activeStyle]} · PNG transparente
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          size="sm"
          onClick={() => {
            setError("");
            setOpen(true);
          }}
        >
          Colar no diário
        </Button>

        {isRaster && (
          <a
            href={stickerImageUrl(art.id, { format: "png", download: true })}
            download
            className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] px-3 py-1.5 text-xs font-medium text-[var(--text-dark-primary)] transition-colors hover:bg-[var(--surface-dark-elevated)]"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Baixar PNG</span>
          </a>
        )}

        {placed && (
          <Link
            href={placed.href}
            className="text-xs font-medium text-[var(--role-personal)] underline underline-offset-2"
          >
            Abrir Diário
          </Link>
        )}
      </div>

      {isRaster && onCreateVariation && otherStyles.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="inline-flex items-center gap-1 text-[11px] text-[var(--text-dark-secondary)]">
            <Sparkles className="h-3 w-3" aria-hidden="true" />
            <span>Outra variação:</span>
          </span>
          {otherStyles.map((style) => (
            <button
              key={style}
              type="button"
              onClick={() => onCreateVariation(art.label, style)}
              className="inline-flex min-h-7 cursor-pointer items-center rounded-full border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-2.5 py-0.5 text-[11px] text-[var(--text-dark-primary)] transition-colors hover:border-[var(--text-dark-secondary)] hover:bg-[var(--surface-dark-elevated)]"
            >
              {STICKER_STYLE_LABELS[style]}
            </button>
          ))}
        </div>
      )}

      {placed && (
        <p role="status" className="text-xs text-[var(--text-dark-secondary)]">
          {placed.label}
        </p>
      )}
      {open && (
        <Modal open title="Colar figura" onClose={() => setOpen(false)}>
          <form
            className="grid gap-4 text-sm"
            onSubmit={(e) => {
              e.preventDefault();
              setError("");
              if (journal !== "principal" && !selected) {
                setError("O diário escolhido não foi encontrado.");
                return;
              }
              if (!isoDateSchema.safeParse(date).success || date > today) {
                setError("Escolha uma data válida até hoje.");
                return;
              }
              const nextPages = pages.slice();
              const targetIndex = Math.min(index, nextPages.length);
              if (targetIndex > MAX_EXTRA_SHEETS_PER_DAY) {
                setError("Esta data atingiu o limite de folhas.");
                return;
              }
              const page = nextPages[targetIndex] ?? { title: "", text: "" };
              const existing = page.stickers ?? [];
              if (existing.length >= MAX_STICKERS_PER_SHEET) {
                setError(`Cada folha aceita até ${MAX_STICKERS_PER_SHEET} figuras.`);
                return;
              }
              nextPages[targetIndex] = {
                ...page,
                stickers: [...existing, sticker(art, existing.length)],
              };
              writeDiary(journal, date, combine(nextPages));
              const params = new URLSearchParams({
                diario: journal,
                data: date,
                folha: String(targetIndex),
              });
              setPlaced({
                label:
                  "Adicionada a " +
                  (selected?.name ?? "Meu diário") +
                  " · " +
                  date.split("-").reverse().join("/") +
                  " · Folha " +
                  (targetIndex + 1),
                href: `/diario?${params.toString()}`,
              });
              setOpen(false);
            }}
          >
            <label className="block">
              Diário
              <select
                className={fieldClass}
                value={journal}
                onChange={(e) => {
                  setJournal(e.target.value);
                  setIndex(0);
                  setError("");
                }}
              >
                <option value="principal">Meu diário</option>
                {state.journals?.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              Data
              <input
                className={fieldClass}
                type="date"
                required
                min="1900-01-01"
                max={today}
                value={date}
                onChange={(e) => {
                  setError("");
                  if (e.target.value && e.target.validity.valid) {
                    setDate(e.target.value);
                    setIndex(0);
                  }
                }}
              />
            </label>
            <label className="block">
              Folha
              <select
                className={fieldClass}
                value={index}
                onChange={(e) => {
                  setIndex(Number(e.target.value));
                  setError("");
                }}
              >
                {pages.map((p, i) => (
                  <option key={i} value={i}>
                    Folha {i + 1}
                    {p.title ? ` · ${p.title}` : currentEntry ? "" : " (nova)"}
                  </option>
                ))}
                {canAddSheet && <option value={pages.length}>Nova folha</option>}
              </select>
            </label>
            {sheetFull && !error && (
              <p role="alert" className="text-xs text-[var(--role-urgent)]">
                Esta folha já atingiu o limite de {MAX_STICKERS_PER_SHEET} figuras. Escolha ou crie outra folha.
              </p>
            )}
            {error && (
              <p role="alert" className="text-xs text-[var(--role-urgent)]">
                {error}
              </p>
            )}
            <Button type="submit" disabled={sheetFull}>
              Confirmar colagem
            </Button>
          </form>
        </Modal>
      )}
    </div>
  );
}
