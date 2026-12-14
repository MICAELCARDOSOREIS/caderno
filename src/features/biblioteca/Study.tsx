import { assistedRequest } from "@/shared/lib/assisted-request";
import { SaveCards } from "./Reviews";
import { mapFormat } from "@/shared/lib/map-format";
import { useState } from "react";
import { MindMapDiagram, Modal, parseMindMap, RichTextContent } from "@/shared/ui";
import { useCaderno } from "@/shared/lib/caderno-store";
import { getSavedChatModel } from "@/shared/lib/chat-models";
import { getTodayISO } from "@/shared/lib/date";
import type { LibraryItem } from "@/shared/types/domain";
import styles from "./library.module.css";
import { normalize } from "./library";

const modes = {
  Perguntar: "Responda à pergunta.",
  Resumir: "Resuma os pontos centrais de cada fonte.",
  Flashcards:
    "Escreva cartões de revisão, uma linha por cartão, no formato pergunta | resposta [fonte].",
  Tarefas: "Extraia ações concretas, uma por linha, sem introdução.",
  "Mapa mental": mapFormat,
  Comparar: "Compare as fontes, identificando diferenças e pontos em comum.",
  Buscar:
    "Classifique as fontes por proximidade conceitual da consulta, mesmo sem termos iguais. Liste apenas fontes relevantes, explicando o motivo e citando seus números.",
};
type Mode = keyof typeof modes;
export function excerpts(items: LibraryItem[], query: string) {
  const words = normalize(query)
    .split(/\s+/)
    .filter((w) => w.length > 2);
  const max = Math.floor(18000 / items.length);
  return items
    .map((i, n) => {
      const body = [
        i.subtitle,
        i.author,
        i.tags?.join(" "),
        i.content,
        i.notes,
        ...(i.highlights ?? []),
      ]
        .filter(Boolean)
        .join("\n");
      const pieces = body.match(/[\s\S]{1,800}/g) ?? [];
      const ranked = pieces
        .map((text, index) => ({
          text,
          index,
          score: words.filter((w) => normalize(text).includes(w)).length,
        }))
        .sort((a, b) => b.score - a.score);
      const selected = ranked
        .slice(0, Math.ceil(max / 800))
        .sort((a, b) => a.index - b.index);
      return (
        "[" +
        (n + 1) +
        "] " +
        i.title +
        "\n" +
        selected.map((p) => p.text).join("\n")
      ).slice(0, max);
    })
    .join("\n\n");
}
export function Study({
  items,
  search,
  close,
  open,
}: {
  items: LibraryItem[];
  search?: boolean;
  close: () => void;
  open?: (id: string) => void;
}) {
  const { addTask, createConversation, addChatMessage } = useCaderno();
  const [mode, setMode] = useState<Mode>(search ? "Buscar" : "Perguntar");
  const [query, ask] = useState("");
  const [result, show] = useState("");
  const [pending, wait] = useState(false);
  const [error, fail] = useState("");
  const [added, mark] = useState<number[]>([]);
  const [saved, save] = useState(false);
  const [last, setLast] = useState("");
  const sources = items.slice(0, 30);
  const preview = excerpts(sources, query);
  async function run() {
    const request = modes[mode] + " " + query;
    wait(true);
    fail("");
    mark([]);
    save(false);
    try {
      const response = await assistedRequest({
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Caderno-Context": "library",
          "X-Caderno-Model": getSavedChatModel(),
        },
        body: JSON.stringify([
          {
            role: "user",
            content:
              request +
              "\nContexto anterior: " +
              last.slice(0, 900) +
              " " +
              result.slice(0, 3000) +
              "\nFontes:\n" +
              preview,
          },
        ]),
      }, "a consulta, a resposta anterior e os trechos selecionados");
      if (!response.ok) {
        const waitSec = Number(response.headers.get("Retry-After"));
        throw Error(
          response.status === 429
            ? waitSec > 0
              ? `Cota atingida. Tente novamente em ${waitSec}s.`
              : "Cota atingida. Tente novamente em instantes."
            : response.status === 503 ? "Provedor temporariamente indisponível. Tente novamente mais tarde." : "Falha ao consultar o Chat. Tente novamente.",
        );
      }
      const data = await response.json();
      if (data.local || !data.content)
        throw Error(
          "Configure um provedor de IA no Chat para consultar os materiais.",
        );
      show(data.content);
      setLast(request);
      ask("");
    } catch (e) {
      fail(e instanceof Error ? e.message : "Falha de conexão.");
    } finally {
      wait(false);
    }
  }
  return (
    <Modal
      open
      drawer
      title={search ? "Busca por significado" : "Estudar com IA"}
      onClose={close}
    >
      <div className="space-y-4 text-sm">
        <p>
          Ao enviar, o provedor configurado no Chat recebe sua consulta, a
          resposta anterior e trechos de até 30 materiais, incluindo notas e
          destaques. A análise é parcial.
        </p>
        <details>
          <summary className="cursor-pointer">
            Conferir trechos enviados ({sources.length} de {items.length})
          </summary>
          <pre className="max-h-48 overflow-auto whitespace-pre-wrap break-words text-xs">
            {preview}
          </pre>
        </details>
        <div className={styles.tools}>
          <select
            disabled={pending}
            aria-label="Atividade"
            value={mode}
            onChange={(e) => {
              setMode(e.target.value as Mode);
              show("");
              setLast("");
            }}
          >
            {(Object.keys(modes) as Mode[]).map((m) => (
              <option key={m} disabled={m === "Comparar" && items.length < 2}>
                {m}
              </option>
            ))}
          </select>
          <input
            className="flex-1"
            maxLength={600}
            aria-label="Consulta"
            value={query}
            disabled={pending}
            onChange={(e) => ask(e.target.value)}
            placeholder="Tema ou pergunta"
          />
          <button
            disabled={
              pending ||
              (!query.trim() && ["Buscar", "Perguntar"].includes(mode))
            }
            onClick={run}
          >
            {pending ? "Consultando…" : "Enviar à IA"}
          </button>
        </div>
        {error && <p role="alert">{error}</p>}
        {result && (
          <>
            <p className="font-medium">{last}</p>
            {mode === "Flashcards" && sources[0] && <SaveCards item={sources[0]} text={result} />}
            {mode === "Flashcards" || mode === "Tarefas" ? (
              result
                .split("\n")
                .filter((l) => l.trim())
                .map((line, n) => {
                  const [question, ...answer] = line.split("|");
                  return mode === "Flashcards" ? (
                    <details key={n}>
                      <summary className="cursor-pointer">{question}</summary>
                      {answer.join("|")}
                    </details>
                  ) : (
                    <div className={styles.tools} key={n}>
                      {line}
                      <button
                        disabled={added.includes(n)}
                        onClick={() => {
                          addTask({
                            title: line,
                            category: "personal",
                            date: getTodayISO(),
                            time: "18:00",
                            subtitle: sources.map((i) => i.title).join(", "),
                          });
                          mark([...added, n]);
                        }}
                      >
                        {added.includes(n) ? "Agendada" : "Agendar hoje às 18h"}
                      </button>
                    </div>
                  );
                })
            ) : mode === "Mapa mental" ? (
              (() => {
                const parsed = parseMindMap(result);
                return parsed ? (
                  <MindMapDiagram title={parsed.title} branches={parsed.branches} />
                ) : (
                  <pre className="overflow-auto whitespace-pre-wrap">{result}</pre>
                );
              })()
            ) : (
              <RichTextContent content={result} />
            )}
            <div className={styles.tools}>
              {sources.map((i, n) => (
                <button
                  key={i.id}
                  onClick={() => (open ? open(i.id) : close())}
                >
                  [{n + 1}] {i.title}
                </button>
              ))}
              <button
                disabled={saved}
                onClick={() => {
                  const id = createConversation("Estudo · " + sources[0].title);
                  const timestamp = new Date().toLocaleTimeString("pt-BR", {
                    hour: "2-digit",
                    minute: "2-digit",
                  });
                  addChatMessage(id, {
                    sender: "user",
                    content: last,
                    timestamp,
                  });
                  addChatMessage(id, {
                    sender: "assistant",
                    content:
                      result +
                      "\n\n" +
                      sources
                        .map((i, n) => "[" + (n + 1) + "] " + i.title)
                        .join("\n"),
                    timestamp,
                  });
                  save(true);
                }}
              >
                {saved ? "Salvo no Chat" : "Salvar no Chat"}
              </button>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
