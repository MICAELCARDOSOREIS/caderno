"use client";

import type { LibraryItem } from "@/shared/types/domain";
import { Button, Modal } from "@/shared/ui";
import { useReviewsViewModel } from "../viewmodel/useLibraryWidgetsViewModel";

export function SaveCards({ item, text }: { item: LibraryItem; text: string }) {
  const vm = useReviewsViewModel();
  const { totalParsed, freshCount } = vm.countNewCards(item, text);

  if (!totalParsed) return <p>Sem pares de pergunta e resposta para salvar.</p>;
  return (
    <Button
      size="sm"
      disabled={!freshCount}
      onClick={() => vm.saveCardsForItem(item, text)}
    >
      {freshCount ? `Salvar para revisão (${freshCount}) em ${item.title}` : "Cartões salvos"}
    </Button>
  );
}

export function Reviews() {
  const vm = useReviewsViewModel();
  if (!vm.queue.length || !vm.head) return null;
  const { item, card } = vm.head;

  return (
    <>
      <Button variant="secondary" size="sm" onClick={() => vm.setOpen(true)}>
        Revisões ({vm.pending.length})
      </Button>
      <Modal
        open={vm.open}
        onClose={() => {
          vm.reset();
          vm.setOpen(false);
        }}
        title="Questionário de revisão"
      >
        <div className="space-y-4 break-words text-sm" aria-live="polite">
          {!vm.pending.length ? (
            <p>
              Revisão em dia. Próxima em {card.due.split("-").reverse().join("/")}.
            </p>
          ) : (
            <>
              <p>
                {item.title} · Restam {vm.pending.length} de {vm.queue.length} cartões · Etapa{" "}
                {card.step + 1}/6
                {vm.reviewedCount > 0 ? ` · ${vm.reviewedCount} revisado(s) hoje` : ""}
              </p>
              <h3 className="text-lg font-medium">{card.question}</h3>
              <textarea
                className="w-full rounded-lg border border-[var(--surface-dark-border)] bg-transparent p-3"
                placeholder="Responda de memória"
                aria-label="Sua resposta"
                value={vm.answer}
                readOnly={vm.revealed}
                onChange={(event) => vm.setAnswer(event.target.value)}
              />
              {!vm.revealed ? (
                <Button onClick={() => vm.setRevealed(true)}>
                  Conferir resposta
                </Button>
              ) : (
                <>
                  <p>{card.answer}</p>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="secondary" onClick={() => vm.rateDifficulty("hard")}>
                      Rever amanhã
                    </Button>
                    <Button onClick={() => vm.rateDifficulty("good")}>Acertei</Button>
                    <Button variant="secondary" onClick={() => vm.rateDifficulty("easy")}>
                      Fácil
                    </Button>
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </Modal>
    </>
  );
}
