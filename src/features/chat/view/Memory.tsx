"use client";

import { Button, Modal } from "@/shared/ui";
import { useChatMemoryViewModel } from "../viewmodel/useChatMemoryViewModel";

export function Memory({
  value,
  select,
}: {
  value: string;
  select: (text: string) => void;
}) {
  const [vm, actions] = useChatMemoryViewModel(value, select);

  return (
    <>
      <button
        type="button"
        className="min-h-9 rounded-lg border border-[var(--surface-dark-border)] px-3 text-xs"
        onClick={() => {
          void actions.openModal();
        }}
      >
        {value ? "Memória ativa" : "Memória"}
      </button>
      {value && (
        <button className="text-xs underline" onClick={() => select("")}>
          Pausar memória
        </button>
      )}
      <Modal
        open={vm.open}
        title="Memória da IA"
        onClose={actions.closeModal}
        subtitle="Guarde preferências, objetivos e contexto na conta. Só o texto que você ativar será enviado ao provedor nas próximas mensagens desta conversa."
      >
        <textarea
          disabled={vm.loading}
          className="w-full rounded-xl bg-[var(--surface-dark-bg)] p-3 text-sm"
          rows={6}
          maxLength={1500}
          aria-label="Preferências e objetivos"
          value={vm.draft}
          placeholder="Prefiro respostas curtas. Estou estudando…"
          onChange={(e) => actions.setDraft(e.target.value)}
        />
        <p role="status" className="my-3 text-xs">
          {vm.error ||
            (vm.loading
              ? "Aguarde…"
              : vm.draft === vm.saved && vm.saved
                ? "Salvo na conta."
                : `${vm.draft.length} / 1500`)}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            disabled={vm.loading || !vm.draft.trim() || vm.draft === vm.saved}
            onClick={() => {
              void actions.save();
            }}
          >
            Salvar memória
          </Button>
          <Button
            size="sm"
            variant="secondary"
            disabled={!!vm.error || vm.loading || !vm.saved || vm.saved !== vm.draft}
            onClick={actions.applySaved}
          >
            Usar nesta conversa
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={vm.loading || !vm.saved}
            onClick={() => {
              if (
                confirm(
                  "Apagar a memória da conta? Respostas anteriores permanecem no histórico.",
                )
              ) {
                void actions.erase();
              }
            }}
          >
            Apagar memória
          </Button>
        </div>
      </Modal>
    </>
  );
}
