"use client";

import { Check, Copy, Loader2, Send, Sparkles, X } from "lucide-react";
import { RichTextContent } from "@/shared/ui";
import { READER_QUICK_ACTIONS } from "../model/boardConstants";
import { useReaderAiViewModel } from "../viewmodel/useReaderAiViewModel";

interface ReaderAiPanelProps {
  title: string;
  content: string;
  selectedText: string;
  editable: boolean;
  writeDirectly?: boolean;
  autoInstruction?: { id: number; instruction: string } | null;
  onReplaceSelection?: (text: string) => void;
  onReplaceAll?: (text: string) => void;
  onInsert?: (text: string) => void;
  onClose: () => void;
}

export function ReaderAiPanel({
  title,
  content,
  selectedText,
  editable,
  writeDirectly,
  autoInstruction,
  onReplaceSelection,
  onReplaceAll,
  onInsert,
  onClose,
}: ReaderAiPanelProps) {
  const [vm, actions] = useReaderAiViewModel({
    title,
    content,
    selectedText,
    editable,
    writeDirectly,
    autoInstruction,
    onInsert,
  });

  return (
    <aside
      aria-label="Assistente de IA do editor"
      className="flex min-h-0 max-h-[45dvh] w-full flex-col border-t border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] md:h-full md:max-h-none md:w-[22rem] md:shrink-0 md:border-l md:border-t-0"
    >
      <div className="flex items-center justify-between gap-2 border-b border-[var(--surface-dark-border)] px-4 py-3">
        <div className="flex items-center gap-2">
          <Sparkles size={16} aria-hidden />
          <h2 className="text-sm font-semibold">Assistente IA</h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar Assistente IA"
          className="inline-flex min-h-8 min-w-8 cursor-pointer items-center justify-center rounded-lg text-[var(--text-dark-secondary)] hover:bg-[var(--surface-dark-elevated)] hover:text-[var(--text-dark-primary)]"
        >
          <X size={16} />
        </button>
      </div>

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 text-sm">
        <label className="block space-y-1 text-xs text-[var(--text-dark-secondary)]">
          <span>Modelo de IA</span>
          <select
            aria-label="Modelo de IA"
            value={vm.model}
            onChange={(e) => actions.changeModel(e.target.value)}
            className="w-full cursor-pointer rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-2.5 py-2 text-xs text-[var(--text-dark-primary)]"
          >
            {vm.customModels.length > 0 && (
              <optgroup label="Meus modelos">
                {vm.customModels.map((m) => (
                  <option key={m.id} value={"custom:" + m.id}>
                    {m.label}
                  </option>
                ))}
              </optgroup>
            )}
            {!vm.model && <option value="">Nenhum modelo configurado</option>}
          </select>
        </label>

        {!vm.model && (
          <a className="underline" href="/configuracoes#config-api-heading">
            Configurar meus modelos
          </a>
        )}
        <div className="space-y-2">
          <p className="text-xs text-[var(--text-dark-secondary)]">
            {vm.hasSelection
              ? `Aplicando sobre trecho selecionado (${selectedText.trim().length} caracteres)`
              : "Aplicando sobre o documento atual"}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {READER_QUICK_ACTIONS.map((item) => (
              <button
                key={item.label}
                type="button"
                disabled={!vm.model || vm.pending}
                onClick={() => void actions.runInstruction(item.instruction)}
                className="cursor-pointer rounded-lg border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-2.5 py-1.5 text-xs hover:bg-[var(--surface-dark-elevated)] disabled:opacity-50"
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {vm.error && (
          <p
            role="alert"
            className="rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] p-3 text-xs text-[var(--text-dark-primary)]"
          >
            {vm.error}
          </p>
        )}

        {vm.pending && (
          <div role="status" className="flex items-center gap-2 text-xs text-[var(--text-dark-secondary)]">
            <Loader2 size={14} className="animate-spin" aria-hidden />
            Gerando sugestão…
          </div>
        )}

        {vm.inserted && <p role="status">Texto inserido na folha. Use Desfazer para remover.</p>}
        {vm.reply && (
          <div className="space-y-3 rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] p-3">
            <div className="max-h-72 overflow-y-auto text-sm">
              <RichTextContent content={vm.reply} />
            </div>
            <div className="flex flex-wrap gap-1.5 border-t border-[var(--surface-dark-border)] pt-2.5">
              {editable && vm.hasSelection && onReplaceSelection && (
                <button
                  type="button"
                  onClick={() => onReplaceSelection(vm.reply)}
                  className="cursor-pointer rounded-lg bg-white px-2.5 py-1.5 text-xs font-medium text-[#111111] hover:opacity-90"
                >
                  Substituir seleção
                </button>
              )}
              {editable && onInsert && (
                <button
                  type="button"
                  onClick={() => onInsert(vm.reply)}
                  className="cursor-pointer rounded-lg border border-[var(--surface-dark-border)] px-2.5 py-1.5 text-xs hover:bg-[var(--surface-dark-elevated)]"
                >
                  Inserir no editor
                </button>
              )}
              {editable && !vm.hasSelection && onReplaceAll && (
                <button
                  type="button"
                  onClick={() => onReplaceAll(vm.reply)}
                  className="cursor-pointer rounded-lg border border-[var(--surface-dark-border)] px-2.5 py-1.5 text-xs hover:bg-[var(--surface-dark-elevated)]"
                >
                  Substituir tudo
                </button>
              )}
              <button
                type="button"
                onClick={() => void actions.copyReply()}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--surface-dark-border)] px-2.5 py-1.5 text-xs hover:bg-[var(--surface-dark-elevated)]"
              >
                {vm.copied ? <Check size={12} /> : <Copy size={12} />}
                {vm.copied ? "Copiado" : "Copiar"}
              </button>
              <button
                type="button"
                onClick={actions.clearReply}
                className="cursor-pointer rounded-lg px-2 py-1.5 text-xs text-[var(--text-dark-secondary)] hover:text-[var(--text-dark-primary)]"
              >
                Limpar
              </button>
            </div>
          </div>
        )}
      </div>

      <form
        className="border-t border-[var(--surface-dark-border)] p-3"
        onSubmit={(e) => {
          e.preventDefault();
          const current = vm.prompt;
          actions.setPrompt("");
          void actions.runInstruction(current, true);
        }}
      >
        {writeDirectly && !vm.hasSelection && (
          <p className="mb-2 text-xs text-[var(--text-dark-secondary)]">
            O texto gerado será inserido na folha.
          </p>
        )}
        <div className="flex items-end gap-2">
          <textarea
            rows={2}
            aria-label="Instrução para a IA"
            placeholder="Peça para editar, resumir, traduzir ou criar…"
            value={vm.prompt}
            onChange={(e) => actions.setPrompt(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                const current = vm.prompt;
                if (!vm.model || !current.trim() || vm.pending) return;
                actions.setPrompt("");
                void actions.runInstruction(current, true);
              }
            }}
            className="min-h-[2.5rem] flex-1 resize-none rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3 py-2 text-sm text-[var(--text-dark-primary)] placeholder:text-[var(--text-dark-secondary)]"
          />
          <button
            type="submit"
            disabled={!vm.model || !vm.prompt.trim() || vm.pending}
            aria-label="Enviar instrução"
            className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-white text-[#111111] disabled:cursor-default disabled:opacity-40"
          >
            <Send size={16} />
          </button>
        </div>
      </form>
    </aside>
  );
}
