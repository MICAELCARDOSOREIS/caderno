"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import {
  ArrowUp,
  ArrowUpRight,
  CircleHelp,
  ListOrdered,
  RotateCcw,
  Square,
  X,
} from "lucide-react";
import {
  useLocalHelpViewModel,
  type LocalHelpTurn,
} from "../viewmodel/useLocalHelpViewModel";
import styles from "./chat.module.css";

const examples = [
  "Como criar uma tarefa?",
  "Como usar o Foco?",
  "Como salvar um PDF?",
  "Como recuperar minha senha?",
  "Como configurar um modelo?",
  "Minhas alterações não salvaram",
];

const muted = "text-xs text-[var(--text-dark-secondary)]";
const action =
  "inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--surface-dark-border)] px-3 py-2 text-xs hover:bg-[var(--surface-dark-elevated)]";

function TurnView({ turn, partial }: { turn: LocalHelpTurn; partial?: number }) {
  return (
    <div className="space-y-4 text-sm leading-relaxed [overflow-wrap:anywhere]">
      <p className="ml-auto w-fit max-w-[88%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-[var(--surface-dark-elevated)] px-4 py-2.5">
        <span className="sr-only">Você: </span>
        {turn.question}
      </p>
      <div className="flex items-start gap-3">
        <CircleHelp size={19} aria-hidden className="mt-0.5 shrink-0" />
        <div>
          <p>
            <span className="sr-only">Ajuda local: </span>
            {turn.reply.text.slice(0, partial)}
          </p>
          {partial === undefined && turn.reply.route && (
            <Link
              href={turn.reply.route}
              className="mt-2 inline-flex min-h-9 items-center gap-1 text-xs font-medium underline underline-offset-4"
            >
              Abrir {turn.reply.label}
              <ArrowUpRight size={14} aria-hidden />
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}

export function LocalHelp({ active = true }: { active?: boolean }) {
  const [vm, actions] = useLocalHelpViewModel();
  const { current, visibleLength, history, pending } = vm;
  const log = useRef<HTMLDivElement>(null);
  const follow = useRef(true);
  const input = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (active && log.current && follow.current) {
      log.current.scrollTop = log.current.scrollHeight;
    }
  }, [active, current, visibleLength, history, pending]);

  if (!active) return null;

  function submit(text: string) {
    if (!text.trim()) return;
    follow.current = true;
    actions.submit(text);
    input.current?.focus();
  }

  return (
    <section
      aria-label="Atendimento local"
      className="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col px-4 pb-3 sm:px-7"
    >
      <header className="flex items-center justify-between gap-2 py-3">
        <div>
          <h2 className="text-sm font-semibold">Ajuda e suporte</h2>
          <p className={muted}>Atendimento automático no navegador</p>
        </div>
        {vm.started && (
          <button
            type="button"
            className={action}
            onClick={() => {
              actions.clear();
              input.current?.focus();
            }}
          >
            <RotateCcw size={14} aria-hidden />
            Limpar conversa
          </button>
        )}
      </header>
      <div
        ref={log}
        onScroll={(e) => {
          const el = e.currentTarget;
          follow.current =
            el.scrollHeight - el.clientHeight - el.scrollTop < 64;
        }}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain py-3"
      >
        {!vm.started ? (
          <div
            className={
              styles.welcome + " mx-auto max-w-xl space-y-5 pt-3 sm:pt-10"
            }
          >
            <CircleHelp size={30} aria-hidden />
            <h3 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              Como posso ajudar?
            </h3>
            <p className="text-sm text-[var(--text-dark-secondary)]">
              Pergunte como usar o Caderno ou descreva o que deu errado. Não
              inclua senhas, chaves ou códigos.
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              {examples.map((text) => (
                <button
                  key={text}
                  type="button"
                  className="flex min-h-12 cursor-pointer items-center justify-between gap-2 rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] p-3 text-left text-sm hover:bg-[var(--surface-dark-elevated)]"
                  onClick={() => submit(text)}
                >
                  {text}
                  <ArrowUpRight size={15} aria-hidden className="shrink-0" />
                </button>
              ))}
            </div>
          </div>
        ) : (
          <>
            <div
              role="log"
              aria-label="Conversa de suporte"
              aria-live="polite"
              className="space-y-6"
            >
              {vm.history.map((turn) => (
                <TurnView key={turn.id} turn={turn} />
              ))}
            </div>
            {vm.current ? (
              <div className="mt-6" aria-live="off">
                <TurnView turn={vm.current} partial={vm.visibleLength} />
              </div>
            ) : (
              vm.lastReply?.topic && (
                <div className="mt-3 flex flex-wrap gap-2 pl-8">
                  {vm.lastReply.topic === "agenda" &&
                    !vm.lastReply.troubleshooting && (
                      <button
                        className={action}
                        onClick={() => submit("E como repetir?")}
                      >
                        E como repetir?
                      </button>
                    )}
                  <button
                    className={action}
                    onClick={() => submit("Não funcionou")}
                  >
                    Não funcionou
                  </button>
                  <button
                    className={action}
                    onClick={() => submit("Deu certo")}
                  >
                    Deu certo
                  </button>
                </div>
              )
            )}
          </>
        )}
      </div>
      {vm.current && (
        <div className="my-2 rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] px-3 py-1 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span role="status" className="flex items-center gap-2">
              <ListOrdered size={16} aria-hidden />
              Respondendo · {vm.pending.length} na fila
            </span>
            <button
              className="flex min-h-9 cursor-pointer items-center gap-1"
              onClick={() => actions.cancel(vm.current!.id)}
            >
              <Square size={12} aria-hidden />
              Parar
            </button>
          </div>
          <ol
            aria-label="Fila de perguntas"
            className="max-h-[14dvh] overflow-y-auto"
          >
            {vm.pending.map((entry, i) => (
              <li
                key={entry.id}
                className="flex items-center gap-2 border-t border-[var(--surface-dark-border)]"
              >
                <span>{i + 1}.</span>
                <span className="flex-1 truncate">{entry.question}</span>
                <button
                  aria-label={"Cancelar pergunta " + (i + 1)}
                  className="grid size-9 cursor-pointer place-items-center"
                  onClick={() => actions.cancel(entry.id)}
                >
                  <X size={15} />
                </button>
              </li>
            ))}
          </ol>
        </div>
      )}
      <form
        className="flex items-end gap-2 rounded-2xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] p-2 pl-4 focus-within:border-[var(--text-dark-secondary)]"
        onSubmit={(e) => {
          e.preventDefault();
          follow.current = true;
          actions.submitDraft();
          input.current?.focus();
        }}
      >
        <textarea
          ref={input}
          aria-label="Pergunta de suporte"
          rows={2}
          maxLength={1000}
          placeholder={
            vm.current ? "Envie outra pergunta para a fila…" : "Qual é a sua dúvida?"
          }
          value={vm.draft}
          onChange={(e) => actions.setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (
              e.key === "Enter" &&
              !e.shiftKey &&
              !e.nativeEvent.isComposing
            ) {
              e.preventDefault();
              e.currentTarget.form?.requestSubmit();
            }
          }}
          className="min-w-0 flex-1 resize-none bg-transparent py-1.5 text-sm outline-none"
        />
        <button
          type="submit"
          aria-label="Consultar ajuda"
          disabled={!vm.draft.trim()}
          className="grid size-10 cursor-pointer place-items-center rounded-full bg-[var(--text-dark-primary)] text-[var(--surface-dark-bg)] disabled:opacity-40"
        >
          <ArrowUp size={18} />
        </button>
      </form>
      <p className={muted + " mt-2 text-center"}>
        Só nesta página · Sem envio à IA · A conversa é apagada ao sair do Chat
      </p>
    </section>
  );
}
