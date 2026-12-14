import type { FeatureResource } from "../types";
import styles from "./landing.module.css";

export function FeatureVisual({ id }: { id: FeatureResource["id"] }) {
  if (id === "foco") {
    return (
      <div
        data-ui="feature-foco"
        aria-hidden="true"
        className={`${styles.featurePanel} ${styles.featurePanelDark}`}
      >
        <div className="flex items-center justify-between text-xs">
          <span className="inline-flex items-center gap-2 font-medium text-[var(--l-focus)]">
            <span className="size-1.5 rounded-full bg-[var(--l-focus)]" />
            Bloco em andamento
          </span>
          <span className={`${styles.mono} text-[#A6A6A2]`}>18 / 25 min</span>
        </div>

        <div className="my-5 flex flex-wrap items-baseline justify-between gap-3">
          <span className={`${styles.mono} text-3xl font-semibold tracking-tight text-[var(--l-focus)] sm:text-4xl`}>
            07:12
          </span>
          <span className="rounded-md border border-[var(--l-dark-line)] bg-[var(--l-dark-surface)] px-3 py-1 text-xs text-[#D6D6D2]">
            Revisar proposta
          </span>
        </div>

        <div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#242422]">
            <div className="h-full w-[72%] rounded-full bg-[var(--l-focus)]" />
          </div>
          <div className={`${styles.mono} mt-3 flex flex-wrap justify-between gap-2 text-[11px] text-[#949490]`}>
            <span>Seg · 3</span>
            <span>Ter · 4</span>
            <span>Qua · 2</span>
            <span className="text-[var(--l-focus)]">Qui · 5</span>
            <span>Sex · 2</span>
          </div>
        </div>
      </div>
    );
  }

  if (id === "agenda") {
    return (
      <div
        data-ui="feature-agenda"
        aria-hidden="true"
        className={`${styles.featurePanel} ${styles.featurePanelSurface}`}
      >
        <div className="flex items-center justify-between text-xs text-[#595956]">
          <span className="font-medium text-[#111111]">Pauta em ordem de horário</span>
          <span className={styles.mono}>09:00 — 19:00</span>
        </div>

        <div className="mt-4 space-y-2">
          {[
            {
              time: "09:30",
              title: "Reunião de produto",
              tag: "Concluída",
              bar: "#8E8E8A",
              tagColor: "#595956",
              done: true,
            },
            {
              time: "14:00",
              title: "Enviar relatório semanal",
              tag: "Trabalho",
              bar: "#5B8DEF",
              tagColor: "#2957AB",
              done: false,
            },
            {
              time: "18:30",
              title: "Passar no mercado",
              tag: "Pessoal",
              bar: "#9B7EDE",
              tagColor: "#6743AC",
              done: false,
            },
          ].map((row) => (
            <div
              key={row.time}
              className="flex min-w-0 items-center gap-2.5 rounded-lg border border-[#E4E4E0] bg-white px-2.5 py-2.5 text-xs sm:gap-3 sm:px-3.5"
            >
              <span
                className="h-5 w-1 shrink-0 rounded-full"
                style={{ backgroundColor: row.bar }}
              />
              <span className={`${styles.mono} w-11 shrink-0 font-medium text-[#595956]`}>
                {row.time}
              </span>
              <span
                className={`min-w-0 flex-1 truncate font-medium ${
                  row.done ? "text-[#767672] line-through" : "text-[#111111]"
                }`}
              >
                {row.title}
              </span>
              <span className="shrink-0 font-medium" style={{ color: row.tagColor }}>
                {row.tag}
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (id === "habitos") {
    const days = ["S", "T", "Q", "Q", "S", "S", "D"];
    return (
      <div
        data-ui="feature-habitos"
        aria-hidden="true"
        className={`${styles.featurePanel} ${styles.featurePanelSurface}`}
      >
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-[#111111]">Semana atual</span>
          <span className={`${styles.mono} font-medium text-[var(--l-habit-ink)]`}>
            7 dias seguidos
          </span>
        </div>

        <div className="mt-4 space-y-3 rounded-xl border border-[#E4E4E0] bg-white p-3 sm:p-4">
          <div className="grid grid-cols-[minmax(0,1fr)_repeat(7,14px)] items-center gap-1 text-center sm:grid-cols-[1fr_repeat(7,22px)] sm:gap-1.5">
            <span className="truncate text-left text-[11px] text-[#595956]">Hábito</span>
            {days.map((d, i) => (
              <span key={`${d}-${i}`} className={`${styles.mono} text-[10px] text-[#595956] sm:text-[11px]`}>
                {d}
              </span>
            ))}
          </div>

          {[
            { name: "Água 2L", marks: [true, true, true, true, true, true, true] },
            { name: "Leitura 20 min", marks: [true, true, true, true, true, true, false] },
            { name: "Caminhada", marks: [true, false, true, true, true, false, false] },
          ].map((habit) => (
            <div
              key={habit.name}
              className="grid grid-cols-[minmax(0,1fr)_repeat(7,14px)] items-center gap-1 sm:grid-cols-[1fr_repeat(7,22px)] sm:gap-1.5"
            >
              <span className="truncate text-xs font-medium text-[#111111]">{habit.name}</span>
              {habit.marks.map((done, i) => (
                <span
                  key={i}
                  className="h-3.5 w-3.5 rounded-[3px] sm:h-5 sm:w-5 sm:rounded-[5px]"
                  style={{
                    backgroundColor: done ? "#145E81" : "#EFEFEB",
                    border: done ? "1px solid #145E81" : "1px solid #DCDCD6",
                  }}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div
      data-ui="feature-biblioteca"
      aria-hidden="true"
      className={`${styles.featurePanel} ${styles.featurePanelPaper}`}
    >
      <div className="flex items-center justify-between text-xs text-[#6B6356]">
        <span className={styles.mono}>ESTÚDIO · PAPEL</span>
        <span className={styles.mono}>3 conexões</span>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-center">
        <div className="sm:col-span-7">
          <svg viewBox="0 0 240 120" className="h-auto w-full">
            <path
              d="M 102 58 C 122 44, 134 36, 150 32"
              fill="none"
              stroke="#8C5327"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            <path
              d="M 102 64 C 122 76, 134 84, 150 88"
              fill="none"
              stroke="#2E5EA8"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            <rect
              x="8"
              y="42"
              width="94"
              height="36"
              rx="7"
              fill="#FFFFFF"
              stroke="#1F1D19"
              strokeWidth="1.4"
            />
            <text
              x="55"
              y="65"
              textAnchor="middle"
              fontSize="14"
              fill="#1F1D19"
              fontFamily="var(--l-hand)"
            >
              Projeto Q4
            </text>
            <rect
              x="152"
              y="16"
              width="80"
              height="30"
              rx="6"
              fill="#FFF6EB"
              stroke="#8C5327"
              strokeWidth="1.2"
            />
            <text
              x="192"
              y="35"
              textAnchor="middle"
              fontSize="12"
              fill="#5B3416"
              fontFamily="var(--l-hand)"
            >
              Pesquisa
            </text>
            <rect
              x="152"
              y="72"
              width="80"
              height="30"
              rx="6"
              fill="#F1F6FF"
              stroke="#2E5EA8"
              strokeWidth="1.2"
            />
            <text
              x="192"
              y="91"
              textAnchor="middle"
              fontSize="12"
              fill="#1E4179"
              fontFamily="var(--l-hand)"
            >
              Esboço
            </text>
          </svg>
        </div>

        <div className="rounded-lg border border-[#E2DACB] bg-white p-3 text-xs sm:col-span-5">
          <p className={`${styles.mono} text-[10px] text-[#6B6356]`}>REFERÊNCIA PDF</p>
          <p className="mt-1 font-medium text-[#1F1D19]">Notas de arquitetura</p>
          <p className={`${styles.mono} mt-2 text-[11px] text-[#2957AB]`}>p. 42 · 4 grifos</p>
        </div>
      </div>
    </div>
  );
}
