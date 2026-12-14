"use client";

import { useEffect, useState } from "react";
import { Check, Pause, Play } from "lucide-react";
import styles from "./landing.module.css";

const SCENES = [
  { id: "foco-mapa", label: "Cena 1: Foco, mapa mental e hábitos" },
  { id: "agenda-pagina", label: "Cena 2: Agenda, página em blocos e cores" },
  { id: "grafo-metas", label: "Cena 3: Grafo de conhecimento, metas e exportação" },
] as const;

const CYCLE_MS = 3800;

export function HeroCollage() {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [cycling, setCycling] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reduced.matches) {
      setPaused(true);
    }
  }, []);

  useEffect(() => {
    if (paused) return;
    const id = window.setInterval(() => {
      setCycling(true);
      setActive((prev) => (prev + 1) % SCENES.length);
    }, CYCLE_MS);
    return () => window.clearInterval(id);
  }, [paused]);

  const handleSelectScene = (index: number) => {
    setCycling(true);
    setActive(index);
  };

  return (
    <div
      data-ui="hero-collage"
      role="region"
      aria-label="Telas reais do Caderno: foco, mapas mentais, agenda, páginas em blocos e grafo de conhecimento"
      className={`${styles.collage} ${cycling ? styles.collageCycling : ""}`}
    >
      {/* Cena 1: Foco do Dia + Mapa Mental em Papel + Hábitos */}
      <div
        aria-hidden={active !== 0}
        className={`${styles.collageSet} ${active === 0 ? styles.collageSetOn : styles.collageSetOff}`}
      >
        {/* Base inferior-direita: Folha de Mapa Mental (Estúdio) */}
        <div
          className={`${styles.piece} ${styles.piecePaperMap}`}
          style={{ left: "34%", top: "33%", width: "62%", height: "63%" }}
        >
          <svg
            viewBox="0 0 360 270"
            className="h-full w-full"
            aria-hidden="true"
          >
            {/* Rótulo de folha no topo direito */}
            <text
              x="336"
              y="26"
              textAnchor="end"
              fontSize="10"
              fill="#7A7264"
              fontFamily="var(--l-mono)"
            >
              ESTÚDIO · MAPA
            </text>

            {/* Setas orgânicas entre nós (tintas reais do drawMap.ts) */}
            <path
              d="M 192 108 C 216 90, 240 82, 260 76"
              fill="none"
              stroke="#8C5327"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <path
              d="M 254 72 L 262 76 L 256 82"
              fill="none"
              stroke="#8C5327"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            <path
              d="M 188 134 C 216 146, 236 154, 258 158"
              fill="none"
              stroke="#2E5EA8"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <path
              d="M 252 153 L 260 158 L 252 163"
              fill="none"
              stroke="#2E5EA8"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            <path
              d="M 142 144 C 132 172, 122 186, 114 198"
              fill="none"
              stroke="#B23A3A"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeDasharray="4 4"
            />

            {/* Nó central */}
            <rect
              x="86"
              y="96"
              width="112"
              height="44"
              rx="8"
              fill="#FFFFFF"
              stroke="#1F1D19"
              strokeWidth="1.5"
            />
            <text
              x="142"
              y="124"
              textAnchor="middle"
              fontSize="17"
              fill="#1F1D19"
              fontFamily="var(--l-hand)"
            >
              Arquitetura v2
            </text>

            {/* Nó superior-direito */}
            <rect
              x="264"
              y="56"
              width="78"
              height="34"
              rx="7"
              fill="#FFF6EB"
              stroke="#8C5327"
              strokeWidth="1.3"
            />
            <text
              x="303"
              y="78"
              textAnchor="middle"
              fontSize="13"
              fill="#5B3416"
              fontFamily="var(--l-hand)"
            >
              Escopo
            </text>

            {/* Nó meio-direito */}
            <rect
              x="262"
              y="140"
              width="82"
              height="34"
              rx="7"
              fill="#F1F6FF"
              stroke="#2E5EA8"
              strokeWidth="1.3"
            />
            <text
              x="303"
              y="162"
              textAnchor="middle"
              fontSize="13"
              fill="#1E4179"
              fontFamily="var(--l-hand)"
            >
              API local
            </text>

            {/* Nó inferior-esquerdo */}
            <rect
              x="64"
              y="198"
              width="98"
              height="34"
              rx="7"
              fill="#FDF2F2"
              stroke="#B23A3A"
              strokeWidth="1.3"
            />
            <text
              x="113"
              y="220"
              textAnchor="middle"
              fontSize="13"
              fill="#7A2424"
              fontFamily="var(--l-hand)"
            >
              Revisar 11h
            </text>
          </svg>
        </div>

        {/* Superior-esquerda: Cartão escuro de Foco do Dia */}
        <div
          className={`${styles.piece} ${styles.pieceFocusDark}`}
          style={{ left: "4%", top: "5%", width: "52%" }}
        >
          <div style={{ height: "3px", background: "var(--l-focus)" }} />
          <div
            style={{
              padding: "3.4cqw 3.8cqw",
              display: "grid",
              gap: "2.2cqw",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                fontSize: "clamp(10px, 2cqw, 12px)",
              }}
            >
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  color: "var(--l-focus)",
                  fontWeight: 500,
                }}
              >
                <span
                  style={{
                    width: "6px",
                    height: "6px",
                    borderRadius: "999px",
                    background: "var(--l-focus)",
                  }}
                />
                Foco do Dia
              </span>
              <span className={styles.mono} style={{ color: "var(--l-dark-muted)" }}>
                25 min
              </span>
            </div>

            <p
              style={{
                fontSize: "clamp(12px, 2.7cqw, 17px)",
                fontWeight: 500,
                lineHeight: 1.22,
                letterSpacing: "-0.02em",
                color: "var(--l-dark-ink)",
              }}
            >
              Revisar proposta de arquitetura
            </p>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                paddingTop: "2cqw",
                borderTop: "1px solid var(--l-dark-line)",
              }}
            >
              <span
                className={styles.mono}
                style={{
                  fontSize: "clamp(16px, 4.4cqw, 26px)",
                  fontWeight: 600,
                  color: "var(--l-focus)",
                  letterSpacing: "-0.03em",
                }}
              >
                25:00
              </span>
              <span
                style={{
                  padding: "1.1cqw 2.4cqw",
                  borderRadius: "6px",
                  background: "var(--l-focus)",
                  color: "#111111",
                  fontSize: "clamp(10px, 1.9cqw, 12px)",
                  fontWeight: 600,
                }}
              >
                Iniciar
              </span>
            </div>
          </div>
        </div>

        {/* Superior-direita: Hábitos de hoje */}
        <div
          className={`${styles.piece} ${styles.pieceLight}`}
          style={{ left: "60%", top: "6%", width: "36%" }}
        >
          <div
            style={{
              padding: "2.8cqw 3.2cqw",
              display: "grid",
              gap: "1.8cqw",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "baseline",
                justifyContent: "space-between",
                fontSize: "clamp(10px, 1.9cqw, 12px)",
              }}
            >
              <span style={{ fontWeight: 500, color: "var(--l-ink)" }}>Hábitos</span>
              <span className={styles.mono} style={{ color: "var(--l-habit-ink)", fontWeight: 600 }}>
                2/2
              </span>
            </div>

            <div
              style={{
                height: "4px",
                borderRadius: "999px",
                background: "#EAEAE6",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  width: "100%",
                  height: "100%",
                  background: "var(--l-habit)",
                  borderRadius: "999px",
                }}
              />
            </div>

            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "1cqw",
                fontSize: "clamp(10px, 1.85cqw, 12px)",
                color: "var(--l-ink)",
              }}
            >
              <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                <Check size={12} style={{ color: "var(--l-habit-ink)", flexShrink: 0 }} />
                Água 2L
              </span>
              <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                <Check size={12} style={{ color: "var(--l-habit-ink)", flexShrink: 0 }} />
                Leitura 20 min
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Cena 2: Agenda 24h + Página em Blocos + Paleta Semântica */}
      <div
        aria-hidden={active !== 1}
        className={`${styles.collageSet} ${active === 1 ? styles.collageSetOn : styles.collageSetOff}`}
      >
        {/* Base inferior-direita: Página em Blocos (papel quadriculado) */}
        <div
          className={`${styles.piece} ${styles.piecePaperMap}`}
          style={{ left: "34%", top: "36%", width: "62%", height: "60%" }}
        >
          <div
            style={{
              height: "100%",
              padding: "12cqw 4.5cqw 10cqw 8cqw",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
            }}
          >
            <div>
              <span
                className={styles.mono}
                style={{
                  fontSize: "clamp(9px, 1.6cqw, 10px)",
                  color: "#7A7264",
                  letterSpacing: "0.04em",
                }}
              >
                PÁGINA EM BLOCOS
              </span>
              <p
                style={{
                  marginTop: "1.2cqw",
                  fontSize: "clamp(13px, 2.8cqw, 18px)",
                  fontWeight: 500,
                  letterSpacing: "-0.02em",
                  color: "#1F1D19",
                }}
              >
                Notas da semana
              </p>

              <div
                style={{
                  marginTop: "2.4cqw",
                  display: "grid",
                  gap: "1.6cqw",
                  fontSize: "clamp(10px, 1.9cqw, 12px)",
                  color: "#3F3B33",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "7px" }}>
                  <span
                    style={{
                      width: "13px",
                      height: "13px",
                      borderRadius: "3px",
                      background: "#1F1D19",
                      color: "#FFFFFF",
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                    }}
                  >
                    <Check size={9} strokeWidth={3} />
                  </span>
                  <span>Fechar escopo da sprint</span>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "7px" }}>
                  <span
                    style={{
                      width: "13px",
                      height: "13px",
                      borderRadius: "3px",
                      border: "1.4px solid #A89F8D",
                      background: "#FFFFFF",
                      flexShrink: 0,
                    }}
                  />
                  <span>Exportar síntese em Markdown</span>
                </div>
              </div>
            </div>

            <div
              style={{
                borderLeft: "2px solid #2957AB",
                paddingLeft: "8px",
                fontSize: "clamp(10px, 1.75cqw, 11px)",
                color: "#524C40",
                maxWidth: "74%",
              }}
            >
              Referência vinculada ao projeto Q4
            </div>
          </div>
        </div>

        {/* Superior-esquerda: Pauta do dia 24h */}
        <div
          className={`${styles.piece} ${styles.pieceLight}`}
          style={{ left: "4%", top: "6%", width: "54%" }}
        >
          <div style={{ padding: "3cqw 3.4cqw", display: "grid", gap: "2cqw" }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "baseline",
                fontSize: "clamp(10px, 1.9cqw, 12px)",
              }}
            >
              <span style={{ fontWeight: 600, color: "var(--l-ink)" }}>Agenda · Hoje</span>
              <span className={styles.mono} style={{ color: "var(--l-muted)" }}>
                24h
              </span>
            </div>

            <div style={{ display: "grid", gap: "1.5cqw", fontSize: "clamp(10px, 1.95cqw, 12.5px)" }}>
              {[
                {
                  time: "09:30",
                  title: "Reunião de produto",
                  dot: "#7A7A78",
                  textColor: "#595956",
                  done: true,
                },
                {
                  time: "14:00",
                  title: "Relatório semanal",
                  dot: "#5B8DEF",
                  textColor: "var(--l-work-ink)",
                  done: false,
                },
                {
                  time: "18:30",
                  title: "Passar no mercado",
                  dot: "#9B7EDE",
                  textColor: "var(--l-personal-ink)",
                  done: false,
                },
              ].map((item) => (
                <div
                  key={item.time}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "6px",
                    minWidth: 0,
                    paddingTop: "1.4cqw",
                    borderTop: "1px solid #EFEFEB",
                  }}
                >
                  <span
                    className={styles.mono}
                    style={{
                      color: item.textColor,
                      fontWeight: 500,
                      flexShrink: 0,
                    }}
                  >
                    {item.time}
                  </span>
                  <span
                    aria-hidden="true"
                    style={{
                      width: "6px",
                      height: "6px",
                      borderRadius: "999px",
                      background: item.dot,
                      flexShrink: 0,
                    }}
                  />
                  <span
                    style={{
                      color: item.done ? "#595956" : "var(--l-ink)",
                      textDecoration: item.done ? "line-through" : "none",
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      minWidth: 0,
                    }}
                  >
                    {item.title}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Superior-direita: Cartão das 6 cores semânticas */}
        <div
          className={`${styles.piece} ${styles.pieceDark}`}
          style={{ left: "61%", top: "7%", width: "35%" }}
        >
          <div style={{ padding: "2.8cqw 3cqw", display: "grid", gap: "2cqw" }}>
            <span
              style={{
                fontSize: "clamp(10px, 1.85cqw, 12px)",
                fontWeight: 500,
                color: "var(--l-dark-ink)",
              }}
            >
              6 papéis de cor
            </span>
            <div style={{ display: "flex", alignItems: "center", gap: "1.2cqw", flexWrap: "nowrap" }}>
              {[
                { bg: "#E89B54", on: true },
                { bg: "#5B8DEF", on: false },
                { bg: "#9B7EDE", on: false },
                { bg: "#67B7DC", on: false },
                { bg: "#7A7A78", on: false },
                { bg: "#D95B5B", on: false },
              ].map((dot) => (
                <span
                  key={dot.bg}
                  style={{
                    width: "clamp(11px, 3cqw, 18px)",
                    height: "clamp(11px, 3cqw, 18px)",
                    borderRadius: "999px",
                    flexShrink: 0,
                    background: dot.bg,
                    boxShadow: dot.on ? "0 0 0 1.5px #121212, 0 0 0 3px #F5F5F3" : "none",
                  }}
                />
              ))}
            </div>
            <span style={{ fontSize: "clamp(9px, 1.7cqw, 11px)", color: "var(--l-dark-muted)" }}>
              Âmbar · Foco ativo
            </span>
          </div>
        </div>
      </div>

      {/* Cena 3: Grafo de Conhecimento + Meta + Exportação Local */}
      <div
        aria-hidden={active !== 2}
        className={`${styles.collageSet} ${active === 2 ? styles.collageSetOn : styles.collageSetOff}`}
      >
        {/* Base inferior-direita: Grafo de Conhecimento escuro */}
        <div
          className={`${styles.piece} ${styles.pieceDark}`}
          style={{ left: "32%", top: "32%", width: "64%", height: "64%" }}
        >
          <svg viewBox="0 0 360 270" className="h-full w-full" aria-hidden="true">
            <text
              x="338"
              y="26"
              textAnchor="end"
              fontSize="10"
              fill="#949490"
              fontFamily="var(--l-mono)"
            >
              GRAFO · CONEXÕES
            </text>

            {/* Conexões reais: sólidas (referência) e tracejadas (contexto) */}
            <line x1="176" y1="126" x2="278" y2="86" stroke="#5B8DEF" strokeWidth="1.5" strokeOpacity="0.85" />
            <line x1="176" y1="126" x2="270" y2="176" stroke="#67B7DC" strokeWidth="1.5" strokeOpacity="0.85" />
            <line
              x1="176"
              y1="126"
              x2="94"
              y2="196"
              stroke="#E89B54"
              strokeWidth="1.4"
              strokeDasharray="4 4"
            />
            <line x1="278" y1="86" x2="270" y2="176" stroke="#3A3A38" strokeWidth="1.2" />

            {/* Nó central */}
            <circle cx="176" cy="126" r="10" fill="#E89B54" />
            <text x="176" y="152" textAnchor="middle" fontSize="11.5" fill="#F5F5F3" fontFamily="var(--l-font)">
              Arquitetura
            </text>

            {/* Nó Trabalho */}
            <circle cx="278" cy="86" r="7.5" fill="#5B8DEF" />
            <text x="278" y="70" textAnchor="middle" fontSize="11" fill="#D8D8D4" fontFamily="var(--l-font)">
              Mapa API
            </text>

            {/* Nó Biblioteca */}
            <circle cx="270" cy="176" r="7.5" fill="#67B7DC" />
            <text x="270" y="199" textAnchor="middle" fontSize="11" fill="#D8D8D4" fontFamily="var(--l-font)">
              Leitura Q4
            </text>

            {/* Nó Notas */}
            <circle cx="94" cy="196" r="7" fill="#F5F5F3" />
            <text x="94" y="220" textAnchor="middle" fontSize="11" fill="#A6A6A2" fontFamily="var(--l-font)">
              Notas
            </text>
          </svg>
        </div>

        {/* Superior-esquerda: Cartão de Meta Trimestral */}
        <div
          className={`${styles.piece} ${styles.pieceLight}`}
          style={{ left: "4%", top: "6%", width: "49%" }}
        >
          <div style={{ padding: "3.2cqw 3.4cqw", display: "grid", gap: "2.2cqw" }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontSize: "clamp(10px, 1.85cqw, 12px)",
                color: "var(--l-muted)",
              }}
            >
              <span>Meta ativa</span>
              <span className={styles.mono} style={{ color: "var(--l-ink)", fontWeight: 600 }}>
                80%
              </span>
            </div>
            <p
              style={{
                fontSize: "clamp(12px, 2.5cqw, 16px)",
                fontWeight: 500,
                letterSpacing: "-0.02em",
                color: "var(--l-ink)",
              }}
            >
              Leitura técnica Q4
            </p>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: "4px" }}>
              {[true, true, true, true, false].map((filled, idx) => (
                <span
                  key={idx}
                  style={{
                    height: "6px",
                    borderRadius: "3px",
                    background: filled ? "#111111" : "#E4E4E0",
                  }}
                />
              ))}
            </div>
            <span className={styles.mono} style={{ fontSize: "clamp(10px, 1.8cqw, 11.5px)", color: "var(--l-muted)" }}>
              4 de 5 capítulos
            </span>
          </div>
        </div>

        {/* Superior-direita: Exportação & Offline */}
        <div
          className={`${styles.piece} ${styles.pieceTint}`}
          style={{ left: "56%", top: "6%", width: "40%" }}
        >
          <div style={{ padding: "2.8cqw 3cqw", display: "grid", gap: "1.8cqw" }}>
            <span style={{ fontSize: "clamp(10px, 1.85cqw, 12px)", fontWeight: 500, color: "var(--l-ink)" }}>
              Exportação livre
            </span>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "1.2cqw" }}>
              {["JSON", "Markdown", "Offline"].map((tag) => (
                <span
                  key={tag}
                  className={styles.mono}
                  style={{
                    padding: "0.7cqw 1.6cqw",
                    borderRadius: "5px",
                    background: "#FFFFFF",
                    border: "1px solid var(--l-line)",
                    fontSize: "clamp(9px, 1.65cqw, 11px)",
                    color: "var(--l-ink)",
                  }}
                >
                  {tag}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Indicador discreto de cena (permite trocar manualmente) */}
      <div className={styles.collageDots} role="group" aria-label="Selecionar cena do produto">
        {SCENES.map((scene, idx) => (
          <button
            key={scene.id}
            type="button"
            aria-label={scene.label}
            aria-pressed={active === idx}
            onClick={() => handleSelectScene(idx)}
            className={styles.collageDot}
          >
            <span
              aria-hidden="true"
              className={`${styles.collageDotPill} ${
                active === idx ? styles.collageDotPillActive : ""
              }`}
            />
          </button>
        ))}
      </div>

      {/* Disco de pausa/reprodução apoiado sobre o canto calmo da peça base */}
      <button
        type="button"
        aria-pressed={paused}
        aria-label={paused ? "Retomar alternância das cenas" : "Pausar alternância das cenas"}
        onClick={() => setPaused((prev) => !prev)}
        className={styles.collagePause}
      >
        {paused ? (
          <Play size={14} fill="currentColor" aria-hidden="true" />
        ) : (
          <Pause size={14} fill="currentColor" aria-hidden="true" />
        )}
      </button>
    </div>
  );
}
