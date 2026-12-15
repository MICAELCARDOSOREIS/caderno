"use client";

import type { LibraryItem } from "@/shared/types/domain";
import { MindMapDiagram, Modal, parseMindMap, RichTextContent } from "@/shared/ui";
import styles from "../library.module.css";
import { STUDY_MODES } from "../model/boardConstants";
import type { StudyMode } from "../model/libraryTypes";
import { useStudyViewModel } from "../viewmodel/useStudyViewModel";
import { SaveCards } from "./Reviews";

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
  const [vm, actions] = useStudyViewModel(items, search);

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
            Conferir trechos enviados ({vm.sources.length} de {items.length})
          </summary>
          <pre className="max-h-48 overflow-auto whitespace-pre-wrap break-words text-xs">
            {vm.preview}
          </pre>
        </details>
        <div className={styles.tools}>
          <select
            disabled={vm.pending}
            aria-label="Atividade"
            value={vm.mode}
            onChange={(e) => actions.selectMode(e.target.value as StudyMode)}
          >
            {(Object.keys(STUDY_MODES) as StudyMode[]).map((m) => (
              <option key={m} disabled={m === "Comparar" && items.length < 2}>
                {m}
              </option>
            ))}
          </select>
          <input
            className="flex-1"
            maxLength={600}
            aria-label="Consulta"
            value={vm.query}
            disabled={vm.pending}
            onChange={(e) => actions.setQuery(e.target.value)}
            placeholder="Tema ou pergunta"
          />
          <button
            disabled={
              vm.pending ||
              (!vm.query.trim() && ["Buscar", "Perguntar"].includes(vm.mode))
            }
            onClick={() => void actions.run()}
          >
            {vm.pending ? "Consultando…" : "Enviar à IA"}
          </button>
        </div>
        {vm.error && <p role="alert">{vm.error}</p>}
        {vm.result && (
          <>
            <p className="font-medium">{vm.last}</p>
            {vm.mode === "Flashcards" && vm.sources[0] && (
              <SaveCards item={vm.sources[0]} text={vm.result} />
            )}
            {vm.mode === "Flashcards" || vm.mode === "Tarefas" ? (
              vm.result
                .split("\n")
                .filter((l) => l.trim())
                .map((line, n) => {
                  const [question, ...answer] = line.split("|");
                  return vm.mode === "Flashcards" ? (
                    <details key={n}>
                      <summary className="cursor-pointer">{question}</summary>
                      {answer.join("|")}
                    </details>
                  ) : (
                    <div className={styles.tools} key={n}>
                      {line}
                      <button
                        disabled={vm.added.includes(n)}
                        onClick={() => actions.scheduleTask(line, n)}
                      >
                        {vm.added.includes(n) ? "Agendada" : "Agendar hoje às 18h"}
                      </button>
                    </div>
                  );
                })
            ) : vm.mode === "Mapa mental" ? (
              (() => {
                const parsed = parseMindMap(vm.result);
                return parsed ? (
                  <MindMapDiagram title={parsed.title} branches={parsed.branches} />
                ) : (
                  <pre className="overflow-auto whitespace-pre-wrap">{vm.result}</pre>
                );
              })()
            ) : (
              <RichTextContent content={vm.result} />
            )}
            <div className={styles.tools}>
              {vm.sources.map((i, n) => (
                <button
                  key={i.id}
                  onClick={() => (open ? open(i.id) : close())}
                >
                  [{n + 1}] {i.title}
                </button>
              ))}
              <button disabled={vm.saved} onClick={actions.saveToChat}>
                {vm.saved ? "Salvo no Chat" : "Salvar no Chat"}
              </button>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
