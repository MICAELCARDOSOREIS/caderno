"use client";

import { useState, type PointerEvent } from "react";
import { ArrowLeft, ArrowRight, Check, Timer } from "lucide-react";
import { FocusTimer } from "./FocusTimer";
import { usePreview } from "./PreviewState";
import { Today } from "./Today";
import styles from "./notebook.module.css";

const titles = ["Hoje", "Agenda", "Hábitos"];

function tilt(event: PointerEvent<HTMLDivElement>) {
  if (event.pointerType !== "mouse") return;
  const stage = event.currentTarget;
  const rect = stage.getBoundingClientRect();
  stage.style.setProperty("--rx", (0.5 - (event.clientY - rect.top) / rect.height) * 13 + "deg");
  stage.style.setProperty("--ry", ((event.clientX - rect.left) / rect.width - 0.5) * 18 + "deg");
}

export function Notebook() {
  const [page, setPage] = useState(0);
  const { agenda, habits, handleToggleAgenda, handleToggleHabit } = usePreview();
  const turn = (step: number) => setPage(current => (current + step + titles.length) % titles.length);

  return (
    <div className={styles.demo} role="group" aria-label="Caderno interativo">
      <div className={styles.stage} onPointerMove={tilt} onPointerLeave={({currentTarget}) => {
        currentTarget.style.removeProperty("--rx");
        currentTarget.style.removeProperty("--ry");
      }}>
        <div className={styles.book}>
          <div className={styles.cover} aria-hidden="true" />
          <div className={styles.stack} aria-hidden="true" />
          <div className={styles.sheet} key={page}>
            <div className={styles.head}><b>{titles[page]}</b><Today /></div>
            {page === 0 && (
              <div className={styles.focus}>
                <span><Timer size={16} aria-hidden="true" /> Foco do Dia</span>
                <strong>Revisar proposta</strong>
                <FocusTimer compact />
              </div>
            )}
            {page === 1 && <p>Compromissos do dia</p>}
            {page === 2 && <p>{habits.filter(h => h.completed).length} de {habits.length} hábitos concluídos</p>}
            {page !== 2 ? agenda.slice(page === 0 ? 1 : 0).map(item => (
              <button key={item.id} className={styles.row} aria-pressed={item.completed}
                aria-label={`Marcar compromisso das ${item.time}`} onClick={() => handleToggleAgenda(item.id)}>
                <i style={{background: item.category === "trabalho" ? "var(--role-work)" : "var(--role-personal)"}} />
                <time>{item.time}</time>
                <span>{item.title}</span>
                <em>{item.completed && <Check size={14} />}</em>
              </button>
            )) : habits.map(habit => (
              <button key={habit.id} className={styles.row} aria-pressed={habit.completed}
                aria-label={`Marcar hábito ${habit.label}`} onClick={() => handleToggleHabit(habit.id)}>
                <i style={{background: "var(--role-habit)"}} />
                <span>{habit.label}</span>
                <em>{habit.completed && <Check size={14} />}</em>
              </button>
            ))}
            <div className={styles.folio}><b>CADERNO.</b> 0{page + 1}</div>
          </div>
          <div className={styles.rings} aria-hidden="true">
            {Array.from({length: 12}, (_, i) => <i key={i} />)}
          </div>
        </div>
      </div>
      <div className={styles.controls}>
        <button aria-label="Página anterior" onClick={() => turn(-1)}><ArrowLeft size={18} /></button>
        <span aria-live="polite">{titles[page]} · 0{page + 1} / 03</span>
        <button aria-label="Próxima página" onClick={() => turn(1)}><ArrowRight size={18} /></button>
      </div>
    </div>
  );
}
