"use client";

import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { SISTEMA_DE_CORES } from "../data/landing-data";
import type { ColorRoleDoc } from "../types";
import styles from "./landing.module.css";

const ROLE_VARS: Record<ColorRoleDoc["id"], string> = {
  focus: "var(--l-focus)",
  work: "var(--l-work)",
  personal: "var(--l-personal)",
  habit: "var(--l-habit)",
  done: "var(--l-done)",
  urgent: "var(--l-urgent)",
};

export function ColorGuide() {
  const [selected, select] = useState(SISTEMA_DE_CORES[0]);
  const roleLabel = selected.name.split(" — ")[1];
  const selectedColor = ROLE_VARS[selected.id];

  return (
    <section
      id="sistema-de-cores"
      aria-labelledby="cores-heading"
      className={styles.sectionDark}
    >
      <div className={styles.wrap}>
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start lg:gap-12">
          <div className="lg:col-span-6">
            <h2 id="cores-heading" className={styles.h2}>
              Sistema de cores.{" "}
              <span className={`muted ${styles.h2MutedDark}`}>Cada cor indica um único estado.</span>
            </h2>
            <p className="mt-4 max-w-md text-base leading-relaxed text-[var(--l-dark-muted)]">
              A base permanece monocromática. Quando uma cor aparece, ela sinaliza foco, categoria, hábito ou urgência.
            </p>

            <div
              role="group"
              aria-label="Exemplos por cor"
              className={styles.colorList}
            >
              {SISTEMA_DE_CORES.map((role) => {
                const active = role.id === selected.id;
                return (
                  <button
                    key={role.id}
                    type="button"
                    onClick={() => select(role)}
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
                    <ArrowRight
                      size={15}
                      aria-hidden="true"
                      className={`shrink-0 transition-opacity ${
                        active ? "opacity-100 text-[#F5F5F3]" : "opacity-0"
                      }`}
                    />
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
            <div className={styles.specimen}>
              <div
                aria-hidden="true"
                className="h-1 w-full transition-colors duration-200"
                style={{ backgroundColor: selectedColor }}
              />

              <div key={selected.id} className={`${styles.sample} p-7 sm:p-10`}>
                <div className="flex items-center justify-between gap-4 text-xs">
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
                  <span
                    className={`${styles.mono} rounded bg-[#F5F5F3] px-2.5 py-0.5 text-xs font-semibold`}
                    style={{ color: selected.exampleColor }}
                  >
                    {selected.example}
                  </span>
                </div>

                <p
                  className={`mt-8 text-2xl leading-snug tracking-[-0.02em] sm:text-[1.875rem] ${
                    selected.id === "done"
                      ? "text-[var(--l-done)] line-through"
                      : "font-medium text-[#F5F5F3]"
                  }`}
                >
                  {selected.task}
                </p>

                <p className="mt-8 border-t border-[var(--l-dark-line)] pt-5 text-sm leading-relaxed text-[var(--l-dark-muted)]">
                  {selected.description}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
