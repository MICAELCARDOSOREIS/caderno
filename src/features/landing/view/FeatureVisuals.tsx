import type { FeatureResource } from "../model/landingTypes";
import styles from "../components/landing.module.css";

export function FeatureVisual({ id }: { id: FeatureResource["id"] }) {
  if (id === "diario") {
    return (
      <div
        data-ui="feature-diario"
        aria-hidden="true"
        className={`${styles.featurePanel} ${styles.featurePanelPaper}`}
      >
        <div className="flex items-center justify-between text-xs text-[#6B6356]">
          <span className={styles.mono}>14 / SEGUNDA-FEIRA</span>
          <span className={styles.mono}>Volume 01 · Folha 1/2</span>
        </div>

        <div className="mt-4 grid grid-cols-2 overflow-hidden rounded-xl border border-[#DFD6C5] bg-white shadow-[0_12px_28px_-14px_rgb(17_17_17/0.18)]">
          <div className="relative flex flex-col justify-between border-r border-[#E6DEC9] bg-[#FEFCF8] p-3.5 sm:p-5">
            <div>
              <span className={`${styles.mono} text-[10px] tracking-[0.06em] text-[#7A7264]`}>
                DEZEMBRO · 2026
              </span>
              <p className="mt-1.5 text-5xl font-semibold leading-none tracking-[-0.04em] text-[#111111] sm:text-6xl">
                14
              </p>
              <p className="mt-2 text-xs text-[#595956] sm:text-sm">Segunda-feira</p>
            </div>
            <div className="mt-4 flex items-center gap-2 text-[11px] text-[#595956]">
              <span className="size-1.5 rounded-full bg-[#99460E]" />
              <span className={styles.mono}>218 palavras</span>
            </div>
          </div>

          <div className="relative bg-white p-3.5 sm:p-5">
            <p
              className="text-sm text-[#1F1D19] sm:text-base"
              style={{ fontFamily: "var(--l-hand)" }}
            >
              Fechar o plano da semana
            </p>
            <div className="mt-3 space-y-3.5">
              {[0, 1, 2, 3].map((line) => (
                <span key={line} className="block h-px w-full bg-[#ECE8DE]" />
              ))}
            </div>
            <span
              className="absolute bottom-2.5 right-2.5 block size-16 rotate-[5deg] rounded-md shadow-[0_6px_14px_-4px_rgb(0_0_0/0.25)] sm:size-20"
              style={{
                backgroundImage: "url(/diario/figuras.webp)",
                backgroundSize: "200% 200%",
                backgroundPosition: "0% 0%",
              }}
            />
          </div>
        </div>
      </div>
    );
  }

  if (id === "chat") {
    return (
      <div
        data-ui="feature-chat"
        aria-hidden="true"
        className={`${styles.featurePanel} ${styles.featurePanelDark}`}
      >
        <div className="flex items-center justify-between text-xs">
          <span className="inline-flex items-center gap-2 font-medium text-[var(--l-dark-ink)]">
            <span className="size-1.5 rounded-full bg-[var(--l-habit)]" />
            Chat IA
          </span>
          <span className={`${styles.mono} text-[#A6A6A2]`}>contexto opcional</span>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-end">
          <div className="space-y-2.5 text-xs sm:col-span-8">
            <p className="ml-auto max-w-[92%] rounded-xl rounded-br-sm bg-[#232322] px-3.5 py-2.5 text-[#E5E5E0]">
              <span className={`${styles.mono} text-[var(--l-habit)]`}>/figura</span>{" "}
              um farol ao entardecer
            </p>
            <div className="max-w-[96%] rounded-xl rounded-bl-sm border border-[var(--l-dark-line)] bg-[var(--l-dark-surface)] px-3.5 py-2.5 text-[#D6D6D2]">
              <p>Figurinha pronta. Escolha a folha do diário antes de colar.</p>
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center rounded-md bg-[#F5F5F3] px-2.5 py-1 text-[11px] font-medium text-[#111111]">
                  Colar no diário
                </span>
                <span className="inline-flex items-center rounded-md border border-[var(--l-dark-line)] px-2.5 py-1 text-[11px] text-[#A6A6A2]">
                  Salvar na galeria
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--l-dark-line)] bg-[#161616] p-3 sm:col-span-4 sm:flex-col sm:items-center sm:text-center">
            <span
              className="block size-16 shrink-0 rounded-lg border border-white/10 sm:size-20"
              style={{
                backgroundImage: "url(/diario/figuras.webp)",
                backgroundSize: "200% 200%",
                backgroundPosition: "0% 0%",
              }}
            />
            <div className="min-w-0">
              <p className="text-xs font-medium text-[#F5F5F3]">Prévia /figura</p>
              <p className={`${styles.mono} mt-0.5 text-[10px] text-[#A6A6A2]`}>Maré Alta</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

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

        <div className="mt-4 space-y-3 rounded-xl border border-[#E4E4E0] bg-white px-2.5 py-3 sm:p-4">
          <div className="grid grid-cols-[minmax(0,1fr)_repeat(7,14px)] items-center gap-1 text-center sm:grid-cols-[1fr_repeat(7,20px)] sm:gap-1.5">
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
              className="grid grid-cols-[minmax(0,1fr)_repeat(7,14px)] items-center gap-1 sm:grid-cols-[1fr_repeat(7,20px)] sm:gap-1.5"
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
        <span className={styles.mono}>ESTÚDIO · QUADRO ABERTO</span>
        <span className={styles.mono}>PDF + Mapa mental</span>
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

        <div className="rounded-xl border border-[#DFD6C5] bg-white p-3.5 text-xs shadow-[0_6px_16px_-10px_rgb(17_17_17/0.2)] sm:col-span-5">
          <p className={`${styles.mono} text-[10px] text-[#6B6356]`}>REFERÊNCIA PDF</p>
          <p className="mt-1 font-medium text-[#1F1D19]">Notas de arquitetura</p>
          <div className="mt-2.5 flex items-center justify-between border-t border-[#EFECE4] pt-2">
            <span className={`${styles.mono} text-[11px] text-[#2957AB]`}>p. 42 · 4 grifos</span>
            <span className={`${styles.mono} text-[10px] text-[#6B6356]`}>MD</span>
          </div>
        </div>
      </div>
    </div>
  );
}
