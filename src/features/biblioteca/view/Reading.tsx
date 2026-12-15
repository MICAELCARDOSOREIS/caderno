"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { getTodayISO } from "@/shared/lib/date";
import { readingStates, type LibraryItem } from "@/shared/types/domain";
import { GoalLinkSelect } from "@/shared/ui";
import styles from "../library.module.css";
import { fileUrl, percent } from "../viewmodel/boardPresentation";
import { useReadingViewModel } from "../viewmodel/useLibraryWidgetsViewModel";
import { Study } from "./Study";

export function Reading({ item }: { item: LibraryItem }) {
  const {
    state,
    clock,
    updateLibraryItem,
    addTask,
    addIdea,
    addHabit,
    toggleHabit,
    incrementGoal,
    updateFocusPriority,
  } = useReadingViewModel(item);
  const router = useRouter();
  const [notice, notify] = useState("");
  const [study, setStudy] = useState(false);
  const [highlight, setHighlight] = useState("");
  const [goalId, goal] = useState("");
  const [date, setDate] = useState(getTodayISO);
  const [time, setTime] = useState("19:00");
  const today = getTodayISO();
  const habit = state.habits.find((h) => /^leitura$|^ler$/i.test(h.title));
  const done = habit?.dates?.includes(today) ?? habit?.completedToday;
  const patch = (fields: Partial<LibraryItem>) => updateLibraryItem(item.id, fields);
  const highlights = item.highlights ?? [];
  const pdf = item.fileId && /\.pdf$/i.test(item.fileName || "");
  const page = pdf ? item.page || 1 : item.page || 0;
  const pages = item.pages || 100;

  function move(n: number) {
    const value = Math.max(pdf ? 1 : 0, Math.min(n, pages));
    patch({ page: value, reading: value === pages ? "Concluído" : "Lendo" });
  }

  return (
    <div className="space-y-4 text-sm">
      {item.fileId && (
        <div className={styles.tools}>
          <a href={fileUrl(item.fileId)} download={item.fileName}>
            Baixar {item.fileName}
          </a>
        </div>
      )}
      {item.truncated && (
        <p>
          Busca e IA usam o início do arquivo (até 60 mil caracteres ou 200
          páginas de PDF). Baixe o original para consultar o restante.
        </p>
      )}
      <div className={styles.fields}>
        <label>
          Leitura
          <select
            value={item.reading || ""}
            onChange={(e) =>
              patch({
                reading: (e.target.value as LibraryItem["reading"]) || undefined,
                page:
                  e.target.value === "Concluído"
                    ? pages
                    : e.target.value === "Quero ler" || page === pages
                      ? 0
                      : page,
              })
            }
          >
            <option value="">Sem status</option>
            {readingStates.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        {!pdf && (
          <label>
            Total de páginas
            <input
              type="number"
              min="1"
              placeholder="Usar %"
              value={item.pages ?? ""}
              onChange={(e) => {
                const total = Math.max(1, Math.floor(Number(e.target.value)));
                patch({
                  pages: e.target.value ? total : undefined,
                  page: Math.min(page, e.target.value ? total : 100),
                });
              }}
            />
          </label>
        )}
        <label>
          {item.pages ? "Página" : "Porcentagem"}
          <input
            key={page}
            type="number"
            min={pdf ? 1 : 0}
            max={pages}
            defaultValue={page}
            onBlur={(e) => {
              move(Math.floor(Number(e.target.value)));
              e.target.value = String(
                Math.min(
                  pages,
                  Math.max(pdf ? 1 : 0, Math.floor(Number(e.target.value))),
                ),
              );
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur();
            }}
          />
        </label>
      </div>
      <div className={styles.tools}>
        <button disabled={page <= (pdf ? 1 : 0)} onClick={() => move(page - 1)}>
          {item.pages ? "Anterior" : "−1%"}
        </button>
        <span>
          {item.pages ? `Página ${page} de ${pages}` : `${percent(item)}%`}
        </span>
        <button disabled={page >= pages} onClick={() => move(page + 1)}>
          {item.pages ? "Próxima" : "+1%"}
        </button>
        <button onClick={() => setStudy(true)}>Estudar com IA</button>
      </div>
      <div className={styles.fields}>
        <label>
          Anotações
          <textarea
            rows={3}
            value={item.notes || ""}
            onChange={(e) => patch({ notes: e.target.value })}
          />
        </label>
      </div>
      <details className={styles.disclosure}>
        <summary>Trechos destacados ({highlights.length})</summary>
        <div className={styles.tools}>
          <input
            className="flex-1"
            placeholder="Cole ou digite um trecho"
            aria-label="Trecho"
            value={highlight}
            onChange={(e) => setHighlight(e.target.value)}
          />
          <button
            disabled={!highlight.trim()}
            onClick={() => {
              patch({ highlights: [...highlights, highlight.trim()] });
              setHighlight("");
            }}
          >
            Destacar
          </button>
        </div>
        {highlights.map((h, i) => (
          <blockquote key={i} className="border-l pl-3 break-words">
            {h}
            <div className={styles.tools}>
              <button
                onClick={() => {
                  addIdea({
                    title: item.title,
                    content: h,
                    category: "personal",
                    draft: false,
                    pinned: false,
                    spaceId: item.spaceId,
                  });
                  notify("Trecho salvo em Ideias.");
                }}
              >
                Criar ideia
              </button>
              <button
                onClick={() =>
                  patch({ highlights: highlights.filter((_, j) => i !== j) })
                }
              >
                Remover destaque
              </button>
            </div>
          </blockquote>
        ))}
      </details>
      <details className={styles.disclosure}>
        <summary className="cursor-pointer">
          Avaliação e dados do material
        </summary>
        <div className={styles.fields + " mt-3"}>
          <label>
            Avaliação
            <select
              value={item.rating || 0}
              onChange={(e) => patch({ rating: Number(e.target.value) })}
            >
              {[0, 1, 2, 3, 4, 5].map((n) => (
                <option key={n} value={n}>
                  {n ? "★".repeat(n) : "Sem nota"}
                </option>
              ))}
            </select>
          </label>
          <label>
            Coleção
            <input
              list="existing-collections"
              placeholder="Nova ou existente"
              value={item.collection || ""}
              onChange={(e) => patch({ collection: e.target.value })}
            />
          </label>
          <label>
            Etiquetas
            <input
              defaultValue={item.tags?.join(", ")}
              placeholder="Separe por vírgula"
              onBlur={(e) =>
                patch({
                  tags: e.target.value
                    .split(",")
                    .map((t) => t.trim())
                    .filter(Boolean),
                })
              }
            />
          </label>
          <label>
            Autor
            <input
              value={item.author || ""}
              onChange={(e) => patch({ author: e.target.value })}
            />
          </label>
          <label>
            Ano
            <input
              type="number"
              min="1"
              value={item.year || ""}
              onChange={(e) =>
                patch({ year: Number(e.target.value) || undefined })
              }
            />
          </label>
          <label>
            Capa por URL HTTPS
            <input
              type="url"
              defaultValue={item.cover}
              onBlur={(e) => {
                if (!e.target.value || /^https:\/\//i.test(e.target.value))
                  patch({ cover: e.target.value || undefined });
                else notify("Use HTTPS para a capa.");
              }}
            />
          </label>
        </div>
      </details>
      <details className={styles.disclosure}>
        <summary>Agendar leitura, iniciar foco ou registrar hábito</summary>
        <GoalLinkSelect
          id="reading-goal"
          goals={state.goals}
          value={goalId}
          onChange={goal}
        />
        <div className={styles.tools}>
          <input
            type="date"
            aria-label="Dia da leitura"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
          <input
            type="time"
            aria-label="Hora da leitura"
            value={time}
            onChange={(e) => setTime(e.target.value)}
          />
          <button
            disabled={!date || !time}
            onClick={() => {
              addTask({
                title: "Ler " + item.title,
                subtitle: item.subtitle,
                date,
                time,
                category: "personal",
                goalId: goalId || undefined,
                spaceId: item.spaceId,
              });
              notify("Leitura agendada.");
            }}
          >
            Agendar
          </button>
          <button
            disabled={clock.status === "running" || clock.status === "paused"}
            onClick={() => {
              updateFocusPriority(item.title, item.subtitle, goalId || undefined);
              clock.start();
              router.push("/foco");
            }}
          >
            Iniciar foco
          </button>
          <button
            disabled={!!done}
            onClick={() => {
              if (habit) toggleHabit(habit.id);
              else
                addHabit({
                  title: "Leitura",
                  frequency: "Diário",
                  description: "Ler diariamente",
                  dates: [today],
                });
              notify("Leitura registrada em Hábitos.");
            }}
          >
            {done ? "Leitura registrada hoje" : "Registrar leitura hoje"}
          </button>
          {goalId && (
            <button
              onClick={() => {
                incrementGoal(goalId);
                goal("");
                notify("Progresso registrado em Metas.");
              }}
            >
              Avançar meta +1
            </button>
          )}
        </div>
      </details>
      <p role="status">{notice}</p>
      {study && <Study items={[item]} close={() => setStudy(false)} />}
    </div>
  );
}
