"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Feather, PenLine, X } from "lucide-react";
import { AppShell } from "@/features/shell";
import { entryHasContent, type Sheet } from "@/shared/types/diary";
import { Button } from "@/shared/ui";
import { Figura } from "@/shared/ui/Figura";
import { DIARY_SECTIONS, FIRST_SHEET_INDEX } from "../model/diaryTypes";
import { useDiarioViewModel } from "../viewmodel/useDiarioViewModel";
import { Estante } from "./Estante";
import { Editor, SheetPreview, stickerStyle } from "./Folhas";
import { Paisagem } from "./Paisagem";
import { inactiveSticker, useFolhas } from "./movimento";
import s, { cssSelector, hasCssClass } from "./diarioStyles";

export function DiarioView() {
  const [vm, actions] = useDiarioViewModel();

  const [toolbar, setToolbar] = useState<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const tabButtonRef = useRef<HTMLButtonElement>(null);
  const swipe = useRef<{ x: number; y: number } | null>(null);

  const { book, gestures } = useFolhas(
    vm.page,
    actions.turn,
    vm.flap,
    vm.backCover,
    vm.diary[vm.date],
  );

  // Navegação por teclado nas setas e Escape para fechar a aba do mural anual.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === "Escape" && vm.flap) {
        e.preventDefault();
        actions.setFlap(false);
        return;
      }
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      const target = e.target;
      if (
        target instanceof Element &&
        target.closest(`input, textarea, select, [contenteditable='true'], dialog[open], aside, header, ${cssSelector(s.shelf)}`)
      ) {
        return;
      }
      if (document.querySelector("dialog[open]")) return;
      e.preventDefault();
      actions.turn(vm.page + (e.key === "ArrowRight" ? 1 : -1));
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [vm.page, vm.flap, actions]);

  // Evita que o foco fique preso em uma página ou aba que acabou de ficar inert.
  useEffect(() => {
    const root = book.current;
    if (!root) return;
    const focused = document.activeElement;
    if (focused instanceof HTMLElement && root.contains(focused) && focused.closest("[inert]")) {
      if (!vm.flap && vm.page === 1 && tabButtonRef.current) {
        tabButtonRef.current.focus({ preventScroll: true });
        return;
      }
      const visibleFace = root.querySelector<HTMLElement>("section[data-visible='true']");
      visibleFace?.focus({ preventScroll: true });
    }
  }, [vm.page, vm.flap, book]);

  function leaf(i: number, front: ReactNode, back: ReactNode) {
    const flipped = vm.page > i;
    return (
      <div key={i} className={s.leaf} data-flipped={flipped} style={{ zIndex: flipped ? i + 1 : vm.backCover - i }}>
        <section
          className={s.front}
          tabIndex={-1}
          aria-hidden={vm.page !== i}
          inert={vm.page !== i}
          data-visible={vm.page === i}
        >
          {front}
          {overhangBack(vm.pages[i + 1 - FIRST_SHEET_INDEX]?.stickers, "left")}
        </section>
        <section
          className={s.back}
          tabIndex={-1}
          aria-hidden={vm.page !== i + 1}
          inert={vm.page !== i + 1}
          data-visible={vm.page === i + 1}
        >
          {back}
          {overhangBack(vm.pages[i - FIRST_SHEET_INDEX]?.stickers, "right")}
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
          <div key={i} className={s.sticker} style={stickerStyle(item, side)}>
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
        <small>
          {String(number).padStart(2, "0")} &nbsp; / &nbsp; {vm.weekdayLabel}
        </small>
        <strong className={s.number}>{vm.date.slice(-2)}</strong>
        <h2>{vm.monthYearLabel}</h2>
        <input
          type="date"
          aria-label={vm.page === number ? "Data do diário" : undefined}
          min="1900-01-01"
          max={vm.today}
          value={vm.date}
          onChange={(e) => {
            if (e.target.value && e.target.validity.valid) {
              actions.writeDate(e.target.value);
            }
          }}
        />
        {vm.page !== number &&
          sheet?.stickers
            ?.filter((item) => item.x < 50)
            .map((item, i) => (
              <div key={i} className={s.sticker} aria-hidden="true" style={stickerStyle(item, "left")}>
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
        <button type="button" className={s.cover} onClick={() => actions.turn(1)}>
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
    <Button type="button" size="sm" onClick={() => actions.writeDate(vm.today)} className="gap-1.5">
      <PenLine size={15} aria-hidden="true" />
      <span>Escrever hoje</span>
    </Button>
  );

  const paperWriteButton = (
    <button type="button" className={s.action} onClick={() => actions.writeDate(vm.today)}>
      <PenLine size={16} aria-hidden="true" /> Escrever hoje
    </button>
  );

  const { summary } = vm;

  return (
    <AppShell breadcrumb="Diário" primaryAction={headerWriteButton}>
      <h1 className="sr-only">Diário pessoal — {summary.volumeTitle}</h1>
      <Estante
        active={vm.active}
        select={actions.selectVolume}
        volumeTitle={summary.volumeTitle}
        journals={vm.journals}
        selectedJournal={vm.selectedJournal}
        atLimit={vm.atJournalLimit}
        hasEntries={vm.hasEntries}
        scale={vm.scale}
        canShrink={vm.canShrink}
        canGrow={vm.canGrow}
        onShrink={actions.shrinkScale}
        onGrow={actions.growScale}
        onResetScale={actions.resetScale}
        isDuplicateName={actions.isDuplicateJournalName}
        onCreateJournal={actions.createJournal}
        onRenameJournal={actions.renameJournal}
        onDeleteJournal={actions.removeJournal}
        onBuildExportPayload={actions.buildExportMarkdownPayload}
      />
      <div ref={setToolbar} className={s.shelf + " " + s.sheetToolbar} role="group" aria-label="Ferramentas da folha" />
      <div
        ref={stageRef}
        className={s.stage}
        data-tray={vm.trayOpen && vm.writing ? "open" : undefined}
        style={{ "--book-scale": String(vm.scale) } as CSSProperties}
      >
        <div className={s.leaves} aria-hidden="true" />
        <div
          ref={book}
          {...gestures}
          className={s.book}
          data-page={vm.page}
          data-writing={vm.writing}
          data-closed={vm.page === vm.backCover}
          data-open={vm.flap}
          onTouchStart={(e) => {
            const touch = e.touches[0];
            const target = e.target as Element;
            swipe.current =
              e.touches.length === 1 &&
              (target.closest(inactiveSticker) || !target.closest("textarea,input,button,select"))
                ? { x: touch.clientX, y: touch.clientY }
                : null;
          }}
          onTouchCancel={() => {
            swipe.current = null;
          }}
          onTouchEnd={(e) => {
            const start = swipe.current;
            swipe.current = null;
            if (!start) return;
            const dx = e.changedTouches[0].clientX - start.x;
            const dy = e.changedTouches[0].clientY - start.y;
            if (Math.abs(dx) > Math.max(58, Math.abs(dy) * 2)) {
              actions.turn(vm.page + (dx < 0 ? 1 : -1));
            }
          }}
          onClick={(e) => {
            if (!e.detail) return;
            const firstLeaf = e.currentTarget.querySelector<HTMLElement>(cssSelector(s.leaf));
            if (!firstLeaf?.offsetWidth) return;
            const target = e.target as Element;
            if (
              vm.flap ||
              target.closest("input,button,textarea,select") ||
              window.getSelection()?.toString()
            ) {
              return;
            }
            const face = target.closest("section");
            if (!face) return;
            const rect = face.getBoundingClientRect();
            if (e.clientX - rect.left < 24 && hasCssClass(face, s.back)) actions.turn(vm.page - 1);
            if (rect.right - e.clientX < 24 && hasCssClass(face, s.front)) actions.turn(vm.page + 1);
          }}
        >
          {vm.page > 0 && vm.page < vm.backCover && (
            <div className={s.bookTabs} aria-label="Atalhos do diário">
              <button
                type="button"
                aria-current={vm.page === 1 ? "page" : undefined}
                onClick={() => actions.turn(1)}
              >
                Índice
              </button>
              <button
                type="button"
                aria-current={vm.page === 2 ? "page" : undefined}
                onClick={() => actions.turn(2)}
              >
                Ritmo
              </button>
              <button
                type="button"
                aria-current={vm.writing && vm.date === vm.today ? "page" : undefined}
                onClick={() => actions.writeDate(vm.today)}
              >
                Hoje
              </button>
            </div>
          )}
          {leaf(
            0,
            <>
              <button type="button" className={s.cover} onClick={() => actions.turn(1)}>
                <small>Caderno. &nbsp; / &nbsp; {vm.today.slice(0, 4)}</small>
                <span className={s.seal}>
                  <Paisagem />
                </span>
                <strong data-long={(vm.selectedJournal?.name.length ?? 0) > 14}>
                  {summary.volumeTitle}
                </strong>
                <em>{summary.userName}</em>
                <span>
                  Abrir diário <ArrowRight size={16} aria-hidden="true" />
                </span>
              </button>
              {vm.page === 0 && (
                <Editor
                  key={`${vm.active}:cover`}
                  toolbar={toolbar}
                  bookRef={book}
                  stageRef={stageRef}
                  onTrayOpenChange={actions.setTrayOpen}
                  journalId={vm.active}
                  date={vm.today}
                  entry={vm.diary[vm.today]}
                  index={0}
                  select={() => undefined}
                  surface={{
                    sheet: { title: "", text: "", stickers: vm.coverStickers },
                    onChange: (sheet) => actions.saveCoverStickers(sheet.stickers),
                  }}
                />
              )}
            </>,
            <div className={s.paper}>
              <small>01 &nbsp; / &nbsp; Identidade</small>
              <div className={s.identity}>
                <div className={s.portrait} aria-hidden="true">
                  {summary.initials}
                </div>
                <span className={s.stamp}>
                  Caderno.
                  <br />
                  {vm.today.slice(0, 4)}
                </span>
              </div>
              <h2>{summary.userName}</h2>
              <div className={s.signature} aria-hidden="true">
                {summary.userName.split(" ")[0]}
              </div>
              <p>
                {summary.firstWrittenDateFormatted
                  ? "Escrevendo desde " + summary.firstWrittenDateFormatted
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
                  value={vm.search}
                  onChange={(e) => actions.setSearch(e.target.value)}
                />
                <div className={s.list}>
                  {summary.matches.map(({ key, i, sheet, formatted }) => (
                    <button type="button" key={`${key}:${i}`} onClick={() => actions.writeDate(key, i)}>
                      <small>
                        {formatted} · Folha {i + 1}
                      </small>
                      <span>
                        {sheet.title || sheet.text || (sheet.stickers?.length ? "Figuras" : "Em branco")}
                      </span>
                    </button>
                  ))}
                  {!summary.matches.length && (
                    <p>
                      {summary.allSheets.length
                        ? "Nenhuma página encontrada."
                        : "As páginas que você escrever vão aparecer aqui."}
                    </p>
                  )}
                </div>
              </div>
              {vm.page === 1 && !vm.flap && (
                <button
                  type="button"
                  ref={tabButtonRef}
                  className={s.flapPeek}
                  aria-label="Abrir mural anual"
                  onClick={() => actions.setFlap(true)}
                >
                  <span aria-hidden="true">MURAL</span>
                  <ArrowRight size={13} aria-hidden="true" />
                </button>
              )}
              <div className={s.flap} data-open={vm.flap} aria-hidden={!vm.flap} inert={!vm.flap}>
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
                      <span className={s.wallYear}>{summary.yearWall.year}</span>
                      <button
                        type="button"
                        className={s.wallClose}
                        aria-label="Fechar inspiração"
                        onClick={() => actions.setFlap(false)}
                      >
                        <X size={16} aria-hidden="true" />
                      </button>
                    </div>
                    <div
                      className={s.wallGrid}
                      role="region"
                      aria-label={`Mural anual de ${summary.yearWall.year}`}
                    >
                      {summary.yearWall.months.map((month) => (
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
                                  data-today={cell.key === vm.today || undefined}
                                  disabled={cell.future}
                                  title={cell.title}
                                  aria-label={cell.title}
                                  onClick={() => actions.writeDate(cell.key)}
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
                        {summary.yearWall.writtenDays}{" "}
                        {summary.yearWall.writtenDays === 1 ? "dia escrito" : "dias escritos"}
                      </span>
                    </div>
                    <div className={s.wallPrompt}>
                      <div className={s.wallPromptCopy}>
                        <small>Pergunta do dia</small>
                        <p>{summary.dailyPrompt}</p>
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
                  <strong className={s.number}>{summary.writtenDates.length}</strong>
                  <h2>{summary.writtenDates.length === 1 ? "dia escrito" : "dias escritos"}</h2>
                </div>
                <div className={s.monthSeal} aria-hidden="true">
                  <strong>{summary.currentMonthLabel}</strong>
                  <span>
                    {summary.writtenThisMonth} {summary.writtenThisMonth === 1 ? "dia" : "dias"}
                  </span>
                </div>
              </div>
              <hr />
              <p>
                {summary.words.toLocaleString("pt-BR")}{" "}
                {summary.words === 1 ? "palavra registrada" : "palavras registradas"}
              </p>
              {summary.words > 0 && (
                <small className={s.readingEquiv}>
                  ~{summary.readingPages} {summary.readingPages === 1 ? "página de livro" : "páginas de livro"} ·{" "}
                  {summary.readingMinutes} min de leitura
                </small>
              )}
              {paperWriteButton}
              <div className={s.nameBadge} aria-hidden="true">
                <span>OLÁ, MEU NOME É</span>
                <strong>{summary.userName.split(" ")[0]}</strong>
              </div>
            </div>,
          )}
          {leaf(
            2,
            <div className={s.paper}>
              <small>Constância &nbsp; / &nbsp; 35 dias</small>
              <h2>Meu ritmo</h2>
              <div className={s.grid}>
                {summary.days35.map((key) => {
                  const written = entryHasContent(vm.diary[key]);
                  return (
                    <button
                      type="button"
                      key={key}
                      data-written={written}
                      aria-label={actions.formatCivilDate(key) + (written ? ", com registro" : ", em branco")}
                      onClick={() => actions.writeDate(key)}
                    >
                      {Number(key.slice(-2))}
                    </button>
                  );
                })}
              </div>
              <p>{summary.writtenInWindow} de 35 dias com registros</p>
              <progress aria-label="Dias com registros" max={35} value={summary.writtenInWindow} />
              <button
                type="button"
                className={s.action}
                onClick={actions.insertWeeklyReview}
              >
                Revisão semanal
              </button>
            </div>,
            day(FIRST_SHEET_INDEX, vm.pages[0]),
          )}
          {vm.pages.map((sheet, index) => {
            const number = FIRST_SHEET_INDEX + index;
            return leaf(
              number,
              vm.page === number ? (
                <Editor
                  key={`${vm.active}:${vm.date}`}
                  toolbar={toolbar}
                  bookRef={book}
                  stageRef={stageRef}
                  onTrayOpenChange={actions.setTrayOpen}
                  journalId={vm.active}
                  index={index}
                  select={(i) => actions.setPage(FIRST_SHEET_INDEX + i)}
                  date={vm.date}
                  entry={vm.diary[vm.date]}
                />
              ) : (
                <SheetPreview sheet={sheet} />
              ),
              number + 1 === vm.backCover ? backFace() : day(number + 1, vm.pages[index + 1]),
            );
          })}
        </div>
        <nav aria-label="Folhear diário" className={s.controls}>
          <button
            type="button"
            disabled={vm.page === 0}
            aria-label="Página anterior"
            onClick={() => actions.turn(vm.page - 1)}
          >
            <ArrowLeft aria-hidden="true" />
          </button>
          <span aria-live="polite">
            {vm.writing
              ? `Folha ${vm.page - FIRST_SHEET_INDEX + 1} de ${vm.pages.length}`
              : DIARY_SECTIONS[vm.page] ?? "Contracapa"}
          </span>
          <button
            type="button"
            disabled={vm.page === vm.backCover}
            aria-label="Próxima página"
            onClick={() => actions.turn(vm.page + 1)}
          >
            <ArrowRight aria-hidden="true" />
          </button>
        </nav>
      </div>
    </AppShell>
  );
}
