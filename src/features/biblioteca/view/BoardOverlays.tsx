"use client";

import { ArrowLeft, ArrowRight, Award, ThumbsUp, X } from "lucide-react";
import type { BoardMark } from "@/shared/lib/studio";
import type { LibraryItem } from "@/shared/types/domain";
import s from "../board.module.css";
import type { BoardObject, BoardTool, Box, Guides, Point } from "../model/libraryTypes";
import { isBoardFrame, pointsToPath, strokeColor } from "../viewmodel/boardPresentation";

export function BoardWorldOverlays({
  guides,
  marqueeBox,
  activeStroke,
  drawTone,
  drawWidth,
  tool,
  presenting,
  voting,
  boardObjects,
  onAdjustVote,
}: {
  guides: Guides;
  marqueeBox: Box | null;
  activeStroke: Point[] | null;
  drawTone: BoardMark["tone"];
  drawWidth: number;
  tool: BoardTool;
  presenting: boolean;
  voting: boolean;
  boardObjects: BoardObject[];
  onAdjustVote: (item: LibraryItem, delta: 1 | -1) => void;
}) {
  return (
    <>
      {(guides.x !== undefined || guides.y !== undefined) && (
        <svg className={s.guides} width="1" height="1" aria-hidden="true">
          {guides.x !== undefined && (
            <line
              vectorEffect="non-scaling-stroke"
              x1={guides.x}
              y1={-100000}
              x2={guides.x}
              y2={100000}
            />
          )}
          {guides.y !== undefined && (
            <line
              vectorEffect="non-scaling-stroke"
              x1={-100000}
              y1={guides.y}
              x2={100000}
              y2={guides.y}
            />
          )}
        </svg>
      )}

      {marqueeBox && (
        <div
          className={s.marquee}
          aria-hidden="true"
          style={{
            left: marqueeBox.x,
            top: marqueeBox.y,
            width: marqueeBox.w,
            height: marqueeBox.h,
          }}
        />
      )}

      {activeStroke && activeStroke.length >= 2 && (
        <svg className={s.liveStroke} width="1" height="1" aria-hidden="true">
          <path
            d={pointsToPath(activeStroke.map((pt) => [pt.x, pt.y]))}
            fill="none"
            stroke={strokeColor(drawTone)}
            strokeWidth={drawWidth}
            strokeOpacity={tool === "highlighter" ? 0.34 : 0.94}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )}

      {!presenting &&
        boardObjects.map(({ item, box }) => {
          const votes = item.layout?.votes ?? 0;
          if (!voting && votes === 0) return null;
          if (isBoardFrame(item) && !votes && !voting) return null;
          return (
            <div
              key={`vote-${item.id}`}
              className={s.voteChip}
              data-active={votes > 0}
              style={{ left: box.x + box.w - 14, top: box.y - 14 }}
            >
              {voting ? (
                <>
                  <button
                    type="button"
                    aria-label={`Votar em ${item.title || "item"}`}
                    title="Clique para adicionar voto (+1)"
                    onClick={(e) => {
                      e.stopPropagation();
                      onAdjustVote(item, 1);
                    }}
                  >
                    <ThumbsUp size={12} aria-hidden="true" />
                    <span>{votes}</span>
                  </button>
                  {votes > 0 && (
                    <button
                      type="button"
                      className={s.voteMinus}
                      aria-label={`Remover voto de ${item.title || "item"}`}
                      title="Remover 1 voto"
                      onClick={(e) => {
                        e.stopPropagation();
                        onAdjustVote(item, -1);
                      }}
                    >
                      −
                    </button>
                  )}
                </>
              ) : (
                <span aria-label={`${votes} ${votes === 1 ? "voto" : "votos"} em ${item.title}`}>
                  <Award size={12} aria-hidden="true" /> {votes}
                </span>
              )}
            </div>
          );
        })}
    </>
  );
}

export function BoardHudOverlays({
  presenting,
  orderedFrameSlides,
  slideIndex,
  currentSlideTitle,
  documentTitle,
  onFocusSlide,
  onExitPresent,
  hasVisible,
  onClearSearch,
  tool,
  source,
  onCancelTool,
  voting,
  visible,
  onHighlightTopVoted,
  onClearAllVotes,
  onCloseVoting,
}: {
  presenting: boolean;
  orderedFrameSlides: BoardObject[];
  slideIndex: number;
  currentSlideTitle?: string;
  documentTitle: string;
  onFocusSlide: (index: number) => void;
  onExitPresent: () => void;
  hasVisible: boolean;
  onClearSearch: () => void;
  tool: BoardTool;
  source: string;
  onCancelTool: () => void;
  voting: boolean;
  visible: LibraryItem[];
  onHighlightTopVoted: () => void;
  onClearAllVotes: () => void;
  onCloseVoting: () => void;
}) {
  return (
    <>
      {presenting && (
        <div className={s.presentBar} role="region" aria-label="Modo apresentação">
          {orderedFrameSlides.length > 0 ? (
            <>
              <button
                type="button"
                aria-label="Moldura anterior"
                onClick={() => onFocusSlide(slideIndex - 1)}
              >
                <ArrowLeft size={16} aria-hidden="true" />
              </button>
              <span>
                {slideIndex + 1} / {orderedFrameSlides.length} ·{" "}
                {currentSlideTitle || "Moldura"}
              </span>
              <button
                type="button"
                aria-label="Próxima moldura"
                onClick={() => onFocusSlide(slideIndex + 1)}
              >
                <ArrowRight size={16} aria-hidden="true" />
              </button>
            </>
          ) : (
            <span>Apresentação · {documentTitle}</span>
          )}
          <button type="button" className={s.presentExit} onClick={onExitPresent}>
            <X size={15} aria-hidden="true" /> Sair da apresentação
          </button>
        </div>
      )}

      {!hasVisible && (
        <div className={s.empty}>
          <strong>Nenhum material encontrado.</strong>
          <button type="button" onClick={onClearSearch}>
            Limpar busca
          </button>
        </div>
      )}

      {!presenting && tool === "link" && (
        <div className={s.hint} role="status">
          {source
            ? "Escolha outro material para criar ou remover a conexão."
            : "Escolha o primeiro material."}
          <button type="button" aria-label="Cancelar conexão" onClick={onCancelTool}>
            <X size={16} />
          </button>
        </div>
      )}

      {!presenting && tool === "marquee" && (
        <div className={s.hint} role="status">
          Arraste sobre a grade para selecionar vários itens (ou use Shift + clique).
          <button type="button" aria-label="Cancelar seleção em área" onClick={onCancelTool}>
            <X size={16} />
          </button>
        </div>
      )}

      {!presenting && voting && (
        <div className={s.voteBar} role="region" aria-label="Modo votação">
          <ThumbsUp size={14} aria-hidden="true" />
          <span>
            Votação · {visible.reduce((acc, i) => acc + (i.layout?.votes ?? 0), 0)} votos
          </span>
          <button type="button" onClick={onHighlightTopVoted}>
            Destacar mais votados
          </button>
          <button type="button" onClick={onClearAllVotes}>
            Zerar votos
          </button>
          <button type="button" aria-label="Encerrar votação" onClick={onCloseVoting}>
            <X size={15} aria-hidden="true" />
          </button>
        </div>
      )}
    </>
  );
}
