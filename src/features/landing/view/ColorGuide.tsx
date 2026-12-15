"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { ArrowRight, Check } from "lucide-react";
import { SISTEMA_DE_CORES } from "../model/landingData";
import type { ColorRoleDoc } from "../model/landingTypes";
import styles from "./landingStyles";

const ROLE_VARS: Record<ColorRoleDoc["id"], string> = {
  focus: "var(--l-focus)",
  work: "var(--l-work)",
  personal: "var(--l-personal)",
  habit: "var(--l-habit)",
  done: "var(--l-done)",
  urgent: "var(--l-urgent)",
};

const ROLE_GLOWS: Record<ColorRoleDoc["id"], string> = {
  focus: "radial-gradient(60% 80% at 50% 0%, rgb(232 155 84 / 0.14), transparent 72%)",
  work: "radial-gradient(60% 80% at 50% 0%, rgb(91 141 239 / 0.14), transparent 72%)",
  personal: "radial-gradient(60% 80% at 50% 0%, rgb(155 126 222 / 0.14), transparent 72%)",
  habit: "radial-gradient(60% 80% at 50% 0%, rgb(103 183 220 / 0.14), transparent 72%)",
  done: "radial-gradient(60% 80% at 50% 0%, rgb(146 146 142 / 0.12), transparent 72%)",
  urgent: "radial-gradient(60% 80% at 50% 0%, rgb(224 99 99 / 0.14), transparent 72%)",
};

function SpecimenContext({ role }: { role: ColorRoleDoc }) {
  if (role.id === "focus") {
    return (
      <div className="mt-6 rounded-xl border border-[var(--l-dark-line)] bg-[#111110] p-4">
        <div className="flex items-center justify-between text-xs">
          <span className="text-[#A6A6A2]">Sessão ativa</span>
          <span className={`${styles.mono} font-medium text-[var(--l-focus)]`}>18 / 25 min</span>
        </div>
        <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-[#242422]">
          <div className="h-full w-[72%] rounded-full bg-[var(--l-focus)]" />
        </div>
      </div>
    );
  }

  if (role.id === "work" || role.id === "personal") {
    const color = ROLE_VARS[role.id];
    const tag = role.id === "work" ? "Trabalho · Planilha Q4" : "Pessoal · Rotina da casa";
    return (
      <div className="mt-6 flex items-center gap-3 rounded-xl border border-[var(--l-dark-line)] bg-[#111110] px-4 py-3.5 text-xs">
        <span className="h-6 w-1 shrink-0 rounded-full" style={{ backgroundColor: color }} />
        <span className={`${styles.mono} font-medium`} style={{ color }}>
          {role.example}
        </span>
        <span className="truncate text-[#D6D6D2]">{tag}</span>
      </div>
    );
  }

  if (role.id === "habit") {
    return (
      <div className="mt-6 flex items-center justify-between gap-3 rounded-xl border border-[var(--l-dark-line)] bg-[#111110] px-4 py-3.5 text-xs">
        <span className="text-[#D6D6D2]">Constância da semana</span>
        <div className="flex items-center gap-1.5">
          {[true, true, true, true, true, true, true].map((done, i) => (
            <span
              key={i}
              className="size-3 rounded-[3px]"
              style={{ backgroundColor: done ? "var(--l-habit)" : "#262624" }}
            />
          ))}
        </div>
      </div>
    );
  }

  if (role.id === "done") {
    return (
      <div className="mt-6 flex items-center gap-3 rounded-xl border border-[var(--l-dark-line)] bg-[#111110] px-4 py-3.5 text-xs text-[var(--l-done)]">
        <span className="inline-flex size-5 items-center justify-center rounded-full bg-[#F5F5F3] text-[#111111]">
          <Check className="h-3 w-3 stroke-[2.75]" />
        </span>
        <span className="line-through">Concluído às 09:30 · Recua sem competir pela atenção</span>
      </div>
    );
  }

  return (
    <div className="mt-6 flex items-center justify-between gap-3 rounded-xl border border-[#472424] bg-[#211414] px-4 py-3.5 text-xs">
      <span className="inline-flex items-center gap-2 font-medium text-[var(--l-urgent)]">
        <span className="size-1.5 rounded-full bg-[var(--l-urgent)]" />
        Prazo crítico
      </span>
      <span className={`${styles.mono} text-[#F5D0D0]`}>Vence hoje · 17:00</span>
    </div>
  );
}

export function ColorGuide() {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const selected = SISTEMA_DE_CORES[selectedIndex];
  const roleLabel = selected.name.split(" — ")[1];
  const selectedColor = ROLE_VARS[selected.id];

  const selectAndFocus = (index: number) => {
    setSelectedIndex(index);
    buttonRefs.current[index]?.focus();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      selectAndFocus((selectedIndex + 1) % SISTEMA_DE_CORES.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      selectAndFocus((selectedIndex - 1 + SISTEMA_DE_CORES.length) % SISTEMA_DE_CORES.length);
    } else if (event.key === "Home") {
      event.preventDefault();
      selectAndFocus(0);
    } else if (event.key === "End") {
      event.preventDefault();
      selectAndFocus(SISTEMA_DE_CORES.length - 1);
    }
  };

  return (
    <section
      id="sistema-de-cores"
      aria-labelledby="cores-heading"
      className={styles.sectionDark}
    >
      <div className={styles.wrap}>
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start lg:gap-12">
          <div className="lg:col-span-6">
            <p className={styles.sectionEyebrowDark}>Base monocromática</p>
            <h2 id="cores-heading" className={`${styles.h2} mt-3`}>
              Sistema de cores.{" "}
              <span className={`muted ${styles.h2MutedDark}`}>Cada cor indica um único estado.</span>
            </h2>
            <p className="mt-4 max-w-md text-base leading-relaxed text-[var(--l-dark-muted)]">
              Nenhuma cor aparece por enfeite. Quando um tom surge sobre a base monocromática, ele comunica foco, contexto, hábito ou urgência.
            </p>

            <div
              role="group"
              aria-label="Exemplos por cor"
              onKeyDown={handleKeyDown}
              className={styles.colorList}
            >
              {SISTEMA_DE_CORES.map((role, index) => {
                const active = index === selectedIndex;
                return (
                  <button
                    key={role.id}
                    ref={(el) => {
                      buttonRefs.current[index] = el;
                    }}
                    type="button"
                    onClick={() => setSelectedIndex(index)}
                    aria-pressed={active}
                    className={`${styles.colorRow} ${active ? styles.colorRowActive : ""}`}
                  >
                    <span className="flex items-center gap-3">
                      <span
                        aria-hidden="true"
                        className="h-3 w-3 shrink-0 rounded-full"
                        style={{ backgroundColor: ROLE_VARS[role.id] }}
                      />
                      <span>{role.name}</span>
                    </span>
                    <span className="flex items-center gap-3">
                      <span className={`${styles.mono} hidden text-xs text-[#8E8E8A] sm:inline`}>
                        {role.hex}
                      </span>
                      <ArrowRight
                        size={15}
                        aria-hidden="true"
                        className={`shrink-0 transition-opacity ${
                          active ? "opacity-100 text-[#F5F5F3]" : "opacity-0"
                        }`}
                      />
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div
            aria-live="polite"
            aria-atomic="true"
            className="lg:sticky lg:top-24 lg:col-span-6"
          >
            <div
              className={styles.specimen}
              style={{ backgroundImage: ROLE_GLOWS[selected.id] }}
            >
              <div
                aria-hidden="true"
                className="h-1 w-full transition-colors duration-200"
                style={{ backgroundColor: selectedColor }}
              />

              <div key={selected.id} className={`${styles.sample} p-6 sm:p-10`}>
                <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                  <span
                    className="inline-flex items-center gap-2 font-medium"
                    style={{ color: selectedColor }}
                  >
                    <span
                      aria-hidden="true"
                      className="size-2 rounded-full"
                      style={{ backgroundColor: selectedColor }}
                    />
                    {roleLabel}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className={`${styles.mono} text-[11px] text-[#A6A6A2]`}>
                      {selected.hex}
                    </span>
                    <span
                      className={`${styles.mono} rounded bg-[#F5F5F3] px-2.5 py-0.5 text-xs font-semibold`}
                      style={{ color: selected.exampleColor }}
                    >
                      {selected.example}
                    </span>
                  </div>
                </div>

                <p
                  className={`mt-7 text-2xl leading-snug tracking-[-0.02em] sm:text-[1.875rem] ${
                    selected.id === "done"
                      ? "text-[var(--l-done)] line-through"
                      : "font-medium text-[#F5F5F3]"
                  }`}
                >
                  {selected.task}
                </p>

                <SpecimenContext role={selected} />

                <div className="mt-7 border-t border-[var(--l-dark-line)] pt-5">
                  <p className="text-sm font-medium text-[#F5F5F3]">{selected.description}</p>
                  <p className="mt-1.5 text-sm leading-relaxed text-[var(--l-dark-muted)]">
                    {selected.rule}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
