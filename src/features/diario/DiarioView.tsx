"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Feather, PenLine, X } from "lucide-react";
import { AppShell } from "@/features/shell";
import { useCaderno } from "@/shared/lib/caderno-store";
import { getTodayISO } from "@/shared/lib/date";
import { entryHasContent, isoDateSchema, sheetHasContent, sheets, type DiaryEntry, type Sheet } from "@/shared/types/diary";
import { Button } from "@/shared/ui";
import { Figura } from "@/shared/ui/Figura";
import { Editor, SheetPreview, stickerStyle } from "./Folhas";
import { Estante } from "./Estante";
import { Paisagem } from "./Paisagem";
import { inactiveSticker, useFolhas } from "./movimento";
import s from "./diario.module.css";

const sections = ["Capa", "Perfil e índice", "Minha escrita"];
const firstSheet = sections.length;
const SCALE_STORAGE_KEY = "caderno-diary-scale";
const DIARY_SCALES = [0.75, 0.85, 1, 1.15, 1.3] as const;

function readSavedScale(): number {
  if (typeof window === "undefined") return 1;
  try {
    const parsed = Number(window.localStorage.getItem(SCALE_STORAGE_KEY));
    if (DIARY_SCALES.includes(parsed as (typeof DIARY_SCALES)[number])) return parsed;
  } catch {
    // Armazenamento indisponível
  }
  return 1;
}
const PROMPTS = [
  "O que você quer levar para a próxima semana?",
  "O que valeu a pena começar?",
  "Que detalhe mudou o seu dia?",
  "Quando você se sentiu em paz?",
  "O que você aprendeu sobre si?",
  "O que merece ser celebrado?",
  "Que momento você viveria de novo?",
];

// Aritmética e formatação de datas civis YYYY-MM-DD sempre em UTC para evitar desvios por fuso horário.
const civilDate = (key: string) => new Date(`${key}T12:00:00Z`);
const mediumDateFmt = new Intl.DateTimeFormat("pt-BR", { dateStyle: "medium", timeZone: "UTC" });
const weekdayFmt = new Intl.DateTimeFormat("pt-BR", { weekday: "long", timeZone: "UTC" });
const monthYearFmt = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" });

const formatDate = (key: string) => mediumDateFmt.format(civilDate(key));
const weekday = (key: string) => weekdayFmt.format(civilDate(key));
const monthYear = (key: string) => monthYearFmt.format(civilDate(key));
const normalizeSearch = (value: string) =>
  value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLocaleLowerCase("pt-BR");

const WALL_MONTHS = ["JAN", "FEV", "MAR", "ABR", "MAI", "JUN", "JUL", "AGO", "SET", "OUT", "NOV", "DEZ"] as const;

type WallCell = {
  key: string;
  level: 0 | 1 | 2 | 3 | 4;
  future: boolean;
  title: string;
};

function buildYearWall(year: number, diary: Record<string, DiaryEntry>, today: string) {
  const scores = new Map<string, { score: number; words: number }>();
  let maxScore = 0;

  for (let m = 0; m < 12; m++) {
    const daysInMonth = new Date(Date.UTC(year, m + 1, 0)).getUTCDate();
    for (let d = 1; d <= daysInMonth; d++) {
      const key = `${year}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      const entry = diary[key];
      if (!entryHasContent(entry)) continue;
      const list = sheets(entry);
      const wordCount = list.reduce(
        (sum, sheet) => sum + (sheet.text.match(/\S+/g)?.length ?? 0),
        0,
      );
      const stickerCount = list.reduce((sum, sheet) => sum + (sheet.stickers?.length ?? 0), 0);
      const hasTitle = list.some((sheet) => sheet.title.trim().length > 0);
      const score = Math.max(
        1,
        wordCount + (list.length - 1) * 40 + stickerCount * 15 + (hasTitle ? 10 : 0),
      );
      scores.set(key, { score, words: wordCount });
      if (score > maxScore) maxScore = score;
    }
  }

  const months = WALL_MONTHS.map((label, m) => {
    const daysInMonth = new Date(Date.UTC(year, m + 1, 0)).getUTCDate();
    const cells: (WallCell | null)[] = Array.from({ length: 31 }, (_, idx) => {
      const dayNum = idx + 1;
      if (dayNum > daysInMonth) return null;
      const key = `${year}-${String(m + 1).padStart(2, "0")}-${String(dayNum).padStart(2, "0")}`;
      const info = scores.get(key);
      const future = key > today;
      let level: 0 | 1 | 2 | 3 | 4 = 0;
      if (info && maxScore > 0) {
        const ratio = info.score / maxScore;
        if (ratio >= 0.75) level = 4;
        else if (ratio >= 0.45) level = 3;
        else if (ratio >= 0.2) level = 2;
        else level = 1;
      }
      const dateLabel = formatDate(key);
      const title = info
        ? `${dateLabel} — ${
            info.words > 0
              ? `${info.words} ${info.words === 1 ? "palavra" : "palavras"}`
              : "com registro"
          }`
        : future
          ? `${dateLabel} — dia futuro`
          : `${dateLabel} — sem registro`;
      return { key, level, future, title };
    });
    return { label, days: cells };
  });

  return { year, months, writtenDays: scores.size };
}

export function DiarioView() {
  const { state } = useCaderno();
  const [active, select] = useState("principal");
  const [deepLink, setDeepLink] = useState<{ date: string; sheet: number } | null>(null);
  const [scale, setScale] = useState<number>(1);
  const appliedDeepLink = useRef(false);

  useEffect(() => {
    setScale(readSavedScale());
  }, []);

  const updateScale = useCallback((next: number) => {
    setScale(next);
    try {
      window.localStorage.setItem(SCALE_STORAGE_KEY, String(next));
    } catch {
      // Armazenamento indisponível
    }
  }, []);

  useEffect(() => {
    if (appliedDeepLink.current) return;
    const params = new URLSearchParams(window.location.search);
    const paramJournal = params.get("diario");
    const paramDate = params.get("data");
    const paramSheet = Number(params.get("folha"));
    if (!paramJournal && !paramDate) {
      appliedDeepLink.current = true;
      return;
    }
    const journalReady =
      !paramJournal ||
      paramJournal === "principal" ||
      Boolean(state.journals?.some((j) => j.id === paramJournal));
    if (!journalReady) return;

    if (paramJournal) {
      select(paramJournal);
    }
    if (paramDate && isoDateSchema.safeParse(paramDate).success && paramDate <= getTodayISO()) {
      setDeepLink({
        date: paramDate,
        sheet: Number.isInteger(paramSheet) && paramSheet >= 0 ? paramSheet : 0,
      });
    }
    appliedDeepLink.current = true;
    window.history.replaceState(null, "", window.location.pathname);
  }, [state.journals]);

  return (
    <Volume
      key={`${active}:${deepLink?.date ?? ""}:${deepLink?.sheet ?? ""}`}
      active={active}
      select={(id) => {
        appliedDeepLink.current = true;
        setDeepLink(null);
        select(id);
      }}
      initialDate={deepLink?.date}
      initialSheet={deepLink?.sheet}
      scale={scale}
      onScaleChange={updateScale}
    />
  );
}

function Volume({
  active,
  select,
  initialDate,
  initialSheet = 0,
  scale,
  onScaleChange,
}: {
  active: string;
  select: (id: string) => void;
  initialDate?: string;
  initialSheet?: number;
  scale: number;
  onScaleChange: (next: number) => void;
}) {
  const { state } = useCaderno();
  const today = getTodayISO();
  const [date, setDate] = useState(initialDate || today);
  const journal = useMemo(
    () => state.journals?.find((item) => item.id === active),
    [state.journals, active],
  );
  const diary = useMemo(
    () => journal?.entries ?? (active === "principal" ? (state.diary ?? {}) : {}),
    [journal, active, state.diary],
  );

  const pages = sheets(diary[date]);
  const backCover = firstSheet + pages.length;
  const [position, setPage] = useState(
    initialDate ? Math.min(firstSheet + initialSheet, backCover - 1) : 0,
  );
  const page = Math.min(position, backCover);
  const writing = page >= firstSheet && page < backCover;
  const [flap, setFlap] = useState(false);
  const [trayOpen, setTrayOpen] = useState(false);
  const [toolbar, setToolbar] = useState<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const tabButtonRef = useRef<HTMLButtonElement>(null);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const pending = useRef<number | undefined>(undefined);
  useEffect(() => () => clearTimeout(pending.current), []);
  const [search, setSearch] = useState("");

  const turn = useCallback(
    (next: number, limit = backCover) => {
      clearTimeout(pending.current);
      setFlap(false);
      const target = Math.max(0, Math.min(limit, next));
      const reduced =
        typeof window !== "undefined" &&
        window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      if (flap && !reduced) {
        pending.current = window.setTimeout(() => setPage(target), 680);
      } else {
        setPage(target);
      }
    },
    [flap, backCover],
  );

  const { book, gestures } = useFolhas(page, turn, flap, backCover, diary[date]);

  // Navegação por teclado nas setas e Escape para fechar a aba do mural anual.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === "Escape" && flap) {
        e.preventDefault();
        setFlap(false);
        return;
      }
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      const target = e.target;
      if (
        target instanceof Element &&
        target.closest(`input, textarea, select, [contenteditable='true'], dialog[open], aside, header, .${s.shelf}`)
      ) {
        return;
      }
      if (document.querySelector("dialog[open]")) return;
      e.preventDefault();
      turn(page + (e.key === "ArrowRight" ? 1 : -1));
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [page, turn, flap]);

  // Evita que o foco fique preso em uma página ou aba que acabou de ficar inert.
  useEffect(() => {
    const root = book.current;
    if (!root) return;
    const focused = document.activeElement;
    if (focused instanceof HTMLElement && root.contains(focused) && focused.closest("[inert]")) {
      if (!flap && page === 1 && tabButtonRef.current) {
        tabButtonRef.current.focus({ preventScroll: true });
        return;
      }
      const visibleFace = root.querySelector<HTMLElement>("section[data-visible='true']");
      visibleFace?.focus({ preventScroll: true });
    }
  }, [page, flap, book]);

  // Datas realmente escritas (exclui registros totalmente em branco das estatísticas e calendário).
  const writtenDates = useMemo(
    () =>
      Object.keys(diary)
        .filter((key) => entryHasContent(diary[key]))
        .sort()
        .reverse(),
    [diary],
  );

  const all = useMemo(
    () =>
      Object.keys(diary)
        .sort()
        .reverse()
        .flatMap((key) =>
          sheets(diary[key])
            .map((sheet, i) => ({
              key,
              i,
              sheet,
              formatted: formatDate(key),
            }))
            .filter(({ sheet }) => sheetHasContent(sheet)),
        ),
    [diary],
  );

  const matches = useMemo(() => {
    const term = normalizeSearch(search.trim());
    if (!term) return all;
    return all.filter(({ formatted, sheet }) =>
      normalizeSearch([formatted, sheet.title, sheet.text].join(" ")).includes(term),
    );
  }, [all, search]);

  const words = useMemo(
    () => all.reduce((n, { sheet }) => n + (sheet.text.match(/\S+/g)?.length ?? 0), 0),
    [all],
  );

  const days = useMemo(() => {
    const base = civilDate(today);
    return Array.from({ length: 35 }, (_, i) => {
      const day = new Date(base.getTime());
      day.setUTCDate(day.getUTCDate() + i - 34);
      return day.toISOString().slice(0, 10);
    });
  }, [today]);

  const writtenInWindow = useMemo(
    () => days.filter((key) => entryHasContent(diary[key])).length,
    [days, diary],
  );

  const currentYear = Number(today.slice(0, 4));
  const yearWall = useMemo(
    () => buildYearWall(currentYear, diary, today),
    [currentYear, diary, today],
  );

  const name = state.user.name || "Você";
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
  const volumeTitle = journal?.name ?? "Meu diário";
  const readingPages = Math.max(1, Math.round(words / 250));
  const readingMinutes = Math.max(1, Math.round(words / 200));
  const monthCodeFmt = useMemo(
    () => new Intl.DateTimeFormat("pt-BR", { month: "short", timeZone: "UTC" }),
    [],
  );
  const currentMonthLabel = monthCodeFmt.format(civilDate(today)).replace(".", "").toUpperCase();
  const writtenThisMonth = writtenDates.filter((key) => key.slice(0, 7) === today.slice(0, 7)).length;
  const scaleIndex = DIARY_SCALES.indexOf(scale as (typeof DIARY_SCALES)[number]);
  const safeScaleIndex = scaleIndex === -1 ? 2 : scaleIndex;

  function write(key: string, i = 0) {
    setDate(key);
    turn(firstSheet + i, firstSheet + sheets(diary[key]).length);
  }

  function leaf(i: number, front: ReactNode, back: ReactNode) {
    const flipped = page > i;
    return (
      <div key={i} className={s.leaf} data-flipped={flipped} style={{ zIndex: flipped ? i + 1 : backCover - i }}>
        <section
          className={s.front}
          tabIndex={-1}
          aria-hidden={page !== i}
          inert={page !== i}
          data-visible={page === i}
        >
          {front}
          {overhangBack(pages[i + 1 - firstSheet]?.stickers, "left")}
        </section>
        <section
          className={s.back}
          tabIndex={-1}
          aria-hidden={page !== i + 1}
          inert={page !== i + 1}
          data-visible={page === i + 1}
        >
          {back}
          {overhangBack(pages[i - firstSheet]?.stickers, "right")}
        </section>
      </div>
    );
  }

  function overhangBack(stickers: Sheet["stickers"], side: "left" | "right") {
    const items = stickers?.filter((item) =>
      side === "left" ? item.x < 50 : item.x + item.size / 2 > 50,
    );
    if (!items?.length) return null;
    return (
      <div className={s.overhangBack} aria-hidden="true">
        {items.map((item, i) => (
          <div
            key={i}
            className={s.sticker}
            style={stickerStyle(item, side)}
          >
            <span style={{ transform: `rotate(${item.angle}deg)` }}>
              <Figura art={item.art} />
            </span>
          </div>
        ))}
      </div>
    );
  }

  function day(number: number, sheet?: Sheet) {
    return (
      <div className={s.paper + " " + s.day}>
        <small>{String(number).padStart(2, "0")} &nbsp; / &nbsp; {weekday(date)}</small>
        <strong className={s.number}>{date.slice(-2)}</strong>
        <h2>{monthYear(date)}</h2>
        <input
          type="date"
          aria-label={page === number ? "Data do diário" : undefined}
          min="1900-01-01"
          max={today}
          value={date}
          onChange={(e) => {
            if (e.target.value && e.target.validity.valid) {
              write(e.target.value);
            }
          }}
        />
        {page !== number &&
          sheet?.stickers
            ?.filter((item) => item.x < 50)
            .map((item, i) => (
              <div
                key={i}
                className={s.sticker}
                aria-hidden="true"
                style={stickerStyle(item, "left")}
              >
                <span style={{ transform: `rotate(${item.angle}deg)` }}>
                  <Figura art={item.art} />
                </span>
              </div>
            ))}
      </div>
    );
  }

  function backFace() {
    return (
      <>
        <button type="button" className={s.cover} onClick={() => turn(1)}>
          <small>Caderno.</small>
          <Feather size={48} aria-hidden="true" />
          <strong>Até amanhã.</strong>
          <span>
            <ArrowLeft size={16} aria-hidden="true" /> Voltar ao índice
          </span>
        </button>
      </>
    );
  }

  const headerWriteButton = (
    <Button type="button" size="sm" onClick={() => write(today)} className="gap-1.5">
      <PenLine size={15} aria-hidden="true" />
      <span>Escrever hoje</span>
    </Button>
  );

  const paperWriteButton = (
    <button type="button" className={s.action} onClick={() => write(today)}>
      <PenLine size={16} aria-hidden="true" /> Escrever hoje
    </button>
  );

  return (
    <AppShell breadcrumb="Diário" primaryAction={headerWriteButton}>
      <h1 className="sr-only">Diário pessoal — {volumeTitle}</h1>
      <Estante
        active={active}
        select={select}
        volumeTitle={volumeTitle}
        entries={diary}
        scale={scale}
        canShrink={safeScaleIndex > 0}
        canGrow={safeScaleIndex < DIARY_SCALES.length - 1}
        onShrink={() => onScaleChange(DIARY_SCALES[Math.max(0, safeScaleIndex - 1)])}
        onGrow={() => onScaleChange(DIARY_SCALES[Math.min(DIARY_SCALES.length - 1, safeScaleIndex + 1)])}
        onResetScale={() => onScaleChange(1)}
      />
      <div ref={setToolbar} className={s.shelf + " " + s.sheetToolbar} role="group" aria-label="Ferramentas da folha" />
      <div
        ref={stageRef}
        className={s.stage}
        data-tray={trayOpen && writing ? "open" : undefined}
        style={{ "--book-scale": String(scale) } as CSSProperties}
      >
        <div className={s.leaves} aria-hidden="true" />
        <div
          ref={book}
          {...gestures}
          className={s.book}
          data-page={page}
          data-writing={writing}
          data-closed={page === backCover}
          data-open={flap}
          onTouchStart={(e) => {
            const touch = e.touches[0];
            const target = e.target as Element;
            swipe.current =
              e.touches.length === 1 && (target.closest(inactiveSticker) || !target.closest("textarea,input,button,select"))
                ? { x: touch.clientX, y: touch.clientY }
                : null;
          }}
          onTouchCancel={() => { swipe.current = null; }}
          onTouchEnd={(e) => {
            const start = swipe.current;
            swipe.current = null;
            if (!start) return;
            const dx = e.changedTouches[0].clientX - start.x;
            const dy = e.changedTouches[0].clientY - start.y;
            if (Math.abs(dx) > Math.max(58, Math.abs(dy) * 2)) turn(page + (dx < 0 ? 1 : -1));
          }}
          onClick={(e) => {
            if (!e.detail) return;
            const firstLeaf = e.currentTarget.querySelector<HTMLElement>("." + s.leaf);
            if (!firstLeaf?.offsetWidth) return;
            const target = e.target as Element;
            if (flap || target.closest("input,button,textarea,select") || window.getSelection()?.toString()) {
              return;
            }
            const face = target.closest("section");
            if (!face) return;
            const rect = face.getBoundingClientRect();
            if (e.clientX - rect.left < 24 && face.classList.contains(s.back)) turn(page - 1);
            if (rect.right - e.clientX < 24 && face.classList.contains(s.front)) turn(page + 1);
          }}
        >
          {page > 0 && page < backCover && (
            <div className={s.bookTabs} aria-label="Atalhos do diário">
              <button
                type="button"
                aria-current={page === 1 ? "page" : undefined}
                onClick={() => turn(1)}
              >
                Índice
              </button>
              <button
                type="button"
                aria-current={page === 2 ? "page" : undefined}
                onClick={() => turn(2)}
              >
                Ritmo
              </button>
              <button
                type="button"
                aria-current={writing && date === today ? "page" : undefined}
                onClick={() => write(today)}
              >
                Hoje
              </button>
            </div>
          )}
          {leaf(
            0,
            <button type="button" className={s.cover} onClick={() => turn(1)}>
              <small>Caderno. &nbsp; / &nbsp; {today.slice(0, 4)}</small>
              <span className={s.seal}>
                <Paisagem />
              </span>
              <strong data-long={(journal?.name.length ?? 0) > 14}>{volumeTitle}</strong>
              <em>{name}</em>
              <span>
                Abrir diário <ArrowRight size={16} aria-hidden="true" />
              </span>
            </button>,
            <div className={s.paper}>
              <small>01 &nbsp; / &nbsp; Identidade</small>
              <div className={s.identity}>
                <div className={s.portrait} aria-hidden="true">
                  {initials}
                </div>
                <span className={s.stamp}>
                  Caderno.
                  <br />
                  {today.slice(0, 4)}
                </span>
              </div>
              <h2>{name}</h2>
              <div className={s.signature} aria-hidden="true">
                {name.split(" ")[0]}
              </div>
              <p>
                {writtenDates.length
                  ? "Escrevendo desde " + formatDate(writtenDates[writtenDates.length - 1])
                  : "Seu primeiro capítulo começa aqui."}
              </p>
              {paperWriteButton}
            </div>,
          )}
          {leaf(
            1,
            <>
              <div className={s.paper}>
                <small>Arquivo pessoal</small>
                <h2>Minhas páginas</h2>
                <input
                  type="search"
                  placeholder="Buscar nas páginas"
                  aria-label="Buscar nas páginas"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                <div className={s.list}>
                  {matches.map(({ key, i, sheet, formatted }) => (
                    <button type="button" key={`${key}:${i}`} onClick={() => write(key, i)}>
                      <small>
                        {formatted} · Folha {i + 1}
                      </small>
                      <span>
                        {sheet.title || sheet.text || (sheet.stickers?.length ? "Figuras" : "Em branco")}
                      </span>
                    </button>
                  ))}
                  {!matches.length && (
                    <p>
                      {all.length
                        ? "Nenhuma página encontrada."
                        : "As páginas que você escrever vão aparecer aqui."}
                    </p>
                  )}
                </div>
              </div>
              {page === 1 && !flap && (
                <button
                  type="button"
                  ref={tabButtonRef}
                  className={s.flapPeek}
                  aria-label="Abrir mural anual"
                  onClick={() => setFlap(true)}
                >
                  <span aria-hidden="true">MURAL</span>
                  <ArrowRight size={13} aria-hidden="true" />
                </button>
              )}
              <div className={s.flap} data-open={flap} aria-hidden={!flap} inert={!flap}>
                <div className={s.flapSheet}>
                  <div className={s.flapCover} aria-hidden="true">
                    <div className={s.flapCoverTitle}>
                      <span>MEU</span>
                      <span>MURAL</span>
                    </div>
                    <p className={s.flapCoverSub}>Cada traço é um dia do seu ano.</p>
                    <span className={s.flapCoverCta}>Abrir →</span>
                  </div>
                  <div className={s.flapWall}>
                    <div className={s.wallHead}>
                      <span className={s.wallYear}>{yearWall.year}</span>
                      <button
                        type="button"
                        className={s.wallClose}
                        aria-label="Fechar inspiração"
                        onClick={() => setFlap(false)}
                      >
                        <X size={16} aria-hidden="true" />
                      </button>
                    </div>
                    <div className={s.wallGrid} role="region" aria-label={`Mural anual de ${yearWall.year}`}>
                      {yearWall.months.map((month) => (
                        <div key={month.label} className={s.wallRow}>
                          <span className={s.wallMonth}>{month.label}</span>
                          <div className={s.wallDays}>
                            {month.days.map((cell, idx) =>
                              cell ? (
                                <button
                                  key={cell.key}
                                  type="button"
                                  className={s.wallCell}
                                  data-level={cell.level}
                                  data-today={cell.key === today || undefined}
                                  disabled={cell.future}
                                  title={cell.title}
                                  aria-label={cell.title}
                                  onClick={() => write(cell.key)}
                                />
                              ) : (
                                <span key={idx} className={s.wallSpacer} aria-hidden="true" />
                              ),
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className={s.wallMeta}>
                      <div className={s.wallLegend} aria-hidden="true">
                        <span>Menos</span>
                        <i data-level="1" />
                        <i data-level="2" />
                        <i data-level="3" />
                        <i data-level="4" />
                        <span>Mais</span>
                      </div>
                      <span className={s.wallTotal}>
                        {yearWall.writtenDays}{" "}
                        {yearWall.writtenDays === 1 ? "dia escrito" : "dias escritos"}
                      </span>
                    </div>
                    <div className={s.wallPrompt}>
                      <div className={s.wallPromptCopy}>
                        <small>Pergunta do dia</small>
                        <p>{PROMPTS[civilDate(today).getUTCDay()]}</p>
                      </div>
                      {paperWriteButton}
                    </div>
                  </div>
                </div>
              </div>
            </>,
            <div className={s.paper + " " + s.stats}>
              <small>02 &nbsp; / &nbsp; Minha escrita</small>
              <span className={s.perforated} aria-hidden="true">
                CADERNO
              </span>
              <div className={s.statsHeader}>
                <div>
                  <strong className={s.number}>{writtenDates.length}</strong>
                  <h2>{writtenDates.length === 1 ? "dia escrito" : "dias escritos"}</h2>
                </div>
                <div className={s.monthSeal} aria-hidden="true">
                  <strong>{currentMonthLabel}</strong>
                  <span>
                    {writtenThisMonth} {writtenThisMonth === 1 ? "dia" : "dias"}
                  </span>
                </div>
              </div>
              <hr />
              <p>
                {words.toLocaleString("pt-BR")}{" "}
                {words === 1 ? "palavra registrada" : "palavras registradas"}
              </p>
              {words > 0 && (
                <small className={s.readingEquiv}>
                  ~{readingPages} {readingPages === 1 ? "página de livro" : "páginas de livro"} ·{" "}
                  {readingMinutes} min de leitura
                </small>
              )}
              {paperWriteButton}
              <div className={s.nameBadge} aria-hidden="true">
                <span>OLÁ, MEU NOME É</span>
                <strong>{name.split(" ")[0]}</strong>
              </div>
            </div>,
          )}
          {leaf(
            2,
            <div className={s.paper}>
              <small>Constância &nbsp; / &nbsp; 35 dias</small>
              <h2>Meu ritmo</h2>
              <div className={s.grid}>
                {days.map((key) => {
                  const written = entryHasContent(diary[key]);
                  return (
                    <button
                      type="button"
                      key={key}
                      data-written={written}
                      aria-label={formatDate(key) + (written ? ", com registro" : ", em branco")}
                      onClick={() => write(key)}
                    >
                      {Number(key.slice(-2))}
                    </button>
                  );
                })}
              </div>
              <p>{writtenInWindow} de 35 dias com registros</p>
              <progress aria-label="Dias com registros" max={35} value={writtenInWindow} />
            </div>,
            day(firstSheet, pages[0]),
          )}
          {pages.map((sheet, index) => {
            const number = firstSheet + index;
            return leaf(
              number,
              page === number ? (
                <Editor
                  toolbar={toolbar}
                  bookRef={book}
                  stageRef={stageRef}
                  onTrayOpenChange={setTrayOpen}
                  journalId={active}
                  index={index}
                  select={(i) => setPage(firstSheet + i)}
                  key={date}
                  date={date}
                  entry={diary[date]}
                />
              ) : (
                <SheetPreview sheet={sheet} />
              ),
              number + 1 === backCover ? backFace() : day(number + 1, pages[index + 1]),
            );
          })}
        </div>
        <nav aria-label="Folhear diário" className={s.controls}>
          <button
            type="button"
            disabled={page === 0}
            aria-label="Página anterior"
            onClick={() => turn(page - 1)}
          >
            <ArrowLeft aria-hidden="true" />
          </button>
          <span aria-live="polite">
            {writing ? `Folha ${page - firstSheet + 1} de ${pages.length}` : sections[page] ?? "Contracapa"}
          </span>
          <button
            type="button"
            disabled={page === backCover}
            aria-label="Próxima página"
            onClick={() => turn(page + 1)}
          >
            <ArrowRight aria-hidden="true" />
          </button>
        </nav>
      </div>
    </AppShell>
  );
}
