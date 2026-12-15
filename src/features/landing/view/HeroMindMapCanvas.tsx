"use client";

import { useState, type CSSProperties } from "react";
import {
  BookMarked,
  Calendar,
  Clock,
  Minus,
  MousePointer2,
  Network,
  Plus,
  Sparkles,
  StickyNote,
  Target,
  Type,
} from "lucide-react";
import {
  HERO_MIND_MAP_NODES,
  HERO_MIND_MAP_ZOOM_STEPS,
} from "../model/landingData";
import type { MindNode } from "../model/landingTypes";
import styles from "../components/landing.module.css";

export function HeroMindMapCanvas() {
  const [selectedId, setSelectedId] = useState<MindNode["id"]>("foco");
  const [zoomIndex, setZoomIndex] = useState(1);

  const selected =
    HERO_MIND_MAP_NODES.find((n) => n.id === selectedId) ??
    HERO_MIND_MAP_NODES[0];
  const zoom = HERO_MIND_MAP_ZOOM_STEPS[zoomIndex];

  return (
    <div
      data-ui="hero-mindmap"
      role="region"
      aria-label="Prévia do Estúdio de mapas mentais do Caderno"
      className={styles.canvasWindow}
    >
      {/* Barra flutuante superior esquerda: nome do quadro */}
      <div className={styles.canvasTopBar}>
        <div className={styles.canvasPill}>
          <span className={styles.canvasBrandDot} aria-hidden="true" />
          <span className="font-semibold text-[#111111]">Caderno.</span>
          <span className={styles.canvasPillSub}>
            <span aria-hidden="true" className="text-[#C4C4BE]">
              |
            </span>
            <span className="text-[#595956]">Estúdio · Mapa mental</span>
          </span>
        </div>

        <div className={styles.canvasTopRight}>
          <span
            className={`${styles.mono} ${styles.canvasStatusChip}`}
            style={{
              color: selected.ink,
              backgroundColor: selected.bg,
              borderColor: `${selected.stroke}55`,
            }}
          >
            {selected.tag}
          </span>
          <a href="#previa" className={styles.canvasLiveBtn}>
            Testar ao vivo
          </a>
        </div>
      </div>

      {/* Área do canvas branco com régua de ferramentas à esquerda */}
      <div className={styles.canvasBody}>
        <div aria-hidden="true" className={styles.canvasRail}>
          <span className={`${styles.railBtn} ${styles.railBtnActive}`}>
            <MousePointer2 size={14} />
          </span>
          <span className={styles.railBtn}>
            <Type size={14} />
          </span>
          <span className={styles.railBtn}>
            <StickyNote size={14} />
          </span>
          <span className={styles.railBtn}>
            <Network size={14} />
          </span>
          <span className={styles.railBtn}>
            <Clock size={14} />
          </span>
          <span className={styles.railBtn}>
            <Calendar size={14} />
          </span>
          <span className={styles.railBtn}>
            <BookMarked size={14} />
          </span>
          <span className={styles.railBtn}>
            <Target size={14} />
          </span>
          <span className={styles.railBtn}>
            <Sparkles size={14} />
          </span>
        </div>

        {/* Mapa mental interativo com ramos semânticos */}
        <div
          className={styles.canvasStage}
          style={{
            transform: `scale(${zoom / 100})`,
          }}
        >
          <svg
            viewBox="0 0 560 330"
            className={styles.canvasSvg}
            aria-hidden="true"
          >
            {HERO_MIND_MAP_NODES.map((node) => {
              const active = node.id === selectedId;
              return (
                <path
                  key={node.id}
                  d={`M 188 167 C 244 167, 254 ${node.y}, 314 ${node.y}`}
                  fill="none"
                  stroke={node.stroke}
                  strokeWidth={active ? "2.4" : "1.6"}
                  strokeOpacity={active ? "1" : "0.62"}
                  strokeLinecap="round"
                />
              );
            })}
            <circle cx="188" cy="167" r="4" fill="#111111" />
            {HERO_MIND_MAP_NODES.map((node) => (
              <circle
                key={`dot-${node.id}`}
                cx="314"
                cy={node.y}
                r={node.id === selectedId ? "4.2" : "3"}
                fill={node.stroke}
              />
            ))}
          </svg>

          {/* Nó raiz central */}
          <div className={styles.canvasRootNode}>
            <span className={styles.canvasRootSub}>Seu espaço</span>
            <span className={styles.canvasRootTitle}>Meu dia no Caderno.</span>
          </div>

          {/* Nós clicáveis à direita */}
          <div
            role="group"
            aria-label="Explorar ramos do mapa mental"
            className={styles.canvasBranchList}
          >
            {HERO_MIND_MAP_NODES.map((node) => {
              const active = node.id === selectedId;
              const nodeStyle = {
                "--node-y": `${(node.y / 330) * 100}%`,
                ...(active
                  ? {
                      borderColor: node.stroke,
                      backgroundColor: node.bg,
                    }
                  : {}),
              } as CSSProperties;
              return (
                <button
                  key={node.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelectedId(node.id)}
                  className={`${styles.canvasBranchBtn} ${
                    active ? styles.canvasBranchBtnActive : ""
                  }`}
                  style={nodeStyle}
                >
                  <span
                    aria-hidden="true"
                    className={styles.canvasBranchDot}
                    style={{ backgroundColor: node.stroke }}
                  />
                  <span className={styles.canvasBranchText}>{node.label}</span>
                </button>
              );
            })}
          </div>

          {/* Cursor flutuante editorial sutil */}
          <div aria-hidden="true" className={styles.canvasCursorChip}>
            <span className={styles.canvasCursorTag}>Foco ativo</span>
            <svg
              width="14"
              height="14"
              viewBox="0 0 14 14"
              className={styles.canvasCursorArrow}
            >
              <path
                d="M2 2 L12 6.2 L7.5 7.8 L5.8 12.2 Z"
                fill="#E89B54"
                stroke="#111111"
                strokeWidth="1.2"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        </div>
      </div>

      {/* Rodapé do canvas: detalhe do ramo selecionado + controle de zoom real */}
      <div className={styles.canvasFooter}>
        <p aria-live="polite" className={styles.canvasCaption}>
          <span
            aria-hidden="true"
            className={styles.canvasCaptionDot}
            style={{ backgroundColor: selected.stroke }}
          />
          <span>{selected.detail}</span>
        </p>

        <div className={styles.canvasZoomGroup} role="group" aria-label="Zoom do mapa">
          <button
            type="button"
            aria-label="Diminuir zoom do mapa"
            disabled={zoomIndex === 0}
            onClick={() => setZoomIndex((idx) => Math.max(0, idx - 1))}
            className={styles.zoomBtn}
          >
            <Minus size={13} aria-hidden="true" />
          </button>
          <span className={`${styles.mono} ${styles.zoomLabel}`}>{zoom}%</span>
          <button
            type="button"
            aria-label="Aumentar zoom do mapa"
            disabled={zoomIndex === HERO_MIND_MAP_ZOOM_STEPS.length - 1}
            onClick={() =>
              setZoomIndex((idx) =>
                Math.min(HERO_MIND_MAP_ZOOM_STEPS.length - 1, idx + 1),
              )
            }
            className={styles.zoomBtn}
          >
            <Plus size={13} aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
