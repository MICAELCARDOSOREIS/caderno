"use client";

import { useState } from "react";
import { AlarmClock, Briefcase, CircleCheck, House, Repeat, Timer } from "lucide-react";
import { SISTEMA_DE_CORES } from "../data/landing-data";
import styles from "./landing.module.css";

const icons = {
  focus: Timer, work: Briefcase, personal: House,
  habit: Repeat, done: CircleCheck, urgent: AlarmClock,
};

export function ColorGuide() {
  const [selected, select] = useState(SISTEMA_DE_CORES[0]);
  const Icon = icons[selected.id];

  return (
    <section
      id="sistema-de-cores"
      aria-labelledby="cores-heading"
      className="mx-auto grid max-w-[1200px] gap-8 px-5 py-14 sm:px-10 sm:py-20 lg:grid-cols-2 lg:gap-16"
    >
      <div className="grid content-center gap-4">
        <h2 id="cores-heading" className="text-sm font-medium">Sistema de cores</h2>
        <p className="text-balance text-4xl font-semibold tracking-tight">
          Uma cor para cada sinal do dia.
        </p>
        <p className="text-sm leading-relaxed text-[#5C5C5A]">
          Escolha uma cor para ver como ela aparece no Caderno.
        </p>
        <div role="group" aria-label="Exemplos por cor" className="grid grid-cols-2 gap-2">
          {SISTEMA_DE_CORES.map((role) => (
            <button
              key={role.id}
              type="button"
              onClick={() => select(role)}
              aria-pressed={role.id === selected.id}
              className="flex min-h-12 cursor-pointer items-center gap-2 border border-[#E4E4E2] px-2 py-2 text-left text-xs sm:px-3 sm:text-sm transition-colors hover:bg-[#F6F6F5] aria-pressed:border-[#111111] aria-pressed:bg-[#F6F6F5] aria-pressed:font-semibold"
            >
              <span className="size-3 shrink-0 rounded-full" style={{ background: `var(--role-${role.id})` }} />
              {role.name}
            </button>
          ))}
        </div>
      </div>

      <div aria-live="polite" aria-atomic="true" className="grid min-h-72 content-center bg-[#121212] p-6 text-white sm:p-10">
        <div key={selected.id} className={styles.sample}>
          <div className="flex items-center gap-3 text-sm font-medium">
            <span className="grid size-12 place-items-center rounded-full text-[#111111]" style={{ background: `var(--role-${selected.id})` }}>
              <Icon aria-hidden="true" size={23} />
            </span>
            {selected.name.split(" — ")[1]}
          </div>
          <div className="my-6 flex flex-wrap items-center justify-between gap-4 border-y border-white/20 py-6">
            <p className={selected.id === "done" ? "text-xl text-[#B5B5B2] line-through" : "text-xl font-medium"}>
              {selected.task}
            </p>
            <span className="bg-white px-3 py-1 font-mono font-semibold" style={{ color: selected.exampleColor }}>
              {selected.example}
            </span>
          </div>
          <p className="text-sm text-[#B5B5B2]">{selected.description}</p>
        </div>
      </div>
    </section>
  );
}
