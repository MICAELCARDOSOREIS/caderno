import { useState } from "react";
import { useCaderno } from "@/shared/lib/caderno-store";
import { getTodayISO } from "@/shared/lib/date";
import type { LibraryItem, ReviewCard } from "@/shared/types/domain";
import { Button, Modal } from "@/shared/ui";

export function parseCards(text: string) {
  return text.split("\n").flatMap(line => {
    const [question, ...rest] = line.split("|");
    const answer = rest.join("|").trim();
    return question.trim() && answer ? [{question: question.trim(), answer}] : [];
  }).slice(0, 30);
}

export function grade(card: ReviewCard, correct: boolean, today: string) {
  const step = correct ? Math.min(card.step + 1, 5) : 0;
  const date = new Date(today + "T12:00:00Z");
  date.setUTCDate(date.getUTCDate() + [1, 1, 3, 7, 14, 30][step]);
  return {...card, step, due: date.toISOString().slice(0,10)};
}

export function SaveCards({item, text}: {item: LibraryItem; text: string}) {
  const {state, updateLibraryItem} = useCaderno();
  const existing = state.library.find(entry => entry.id === item.id)?.reviews ?? [];
  const seen = new Set(existing.map(c => c.question));
  const cards = parseCards(text).filter(c => {
    if (seen.has(c.question)) return false;
    seen.add(c.question);
    return true;
  });
  if (!parseCards(text).length) return <p>Sem pares de pergunta e resposta para salvar.</p>;
  return <Button size="sm" disabled={!cards.length} onClick={() => {
    const reviews = cards.map(c => ({...c, id:crypto.randomUUID(), step:0, due:getTodayISO()}));
    updateLibraryItem(item.id,{reviews:[...existing,...reviews]});
  }}>{cards.length ? `Salvar para revisão (${cards.length}) em ${item.title}` : "Cartões salvos"}</Button>;
}

export function Reviews() {
  const {state, updateLibraryItem} = useCaderno();
  const [open, setOpen] = useState(false);
  const [answer, setAnswer] = useState("");
  const [revealed, reveal] = useState(false);
  const today = getTodayISO();
  const queue = state.library.flatMap(item => item.archived || item.trashed ? [] :
    (item.reviews ?? []).map(card => ({card,item}))).sort((a,b) => a.card.due.localeCompare(b.card.due));
  if (!queue.length) return null;
  const pending = queue.filter(({card}) => card.due <= today);
  const {item, card} = queue[0];
  function reset() {
    setAnswer("");
    reveal(false);
  }
  function rate(correct: boolean) {
    updateLibraryItem(item.id, {reviews:item.reviews?.map(c => c.id === card.id ? grade(c,correct,today) : c)});
    reset();
  }
  return <>
    <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>Revisões ({pending.length})</Button>
    <Modal open={open} onClose={() => { reset(); setOpen(false); }} title="Questionário de revisão">
      <div className="space-y-4 break-words text-sm" aria-live="polite">
        {!pending.length ? <p>Revisão em dia. Próxima em {card.due.split("-").reverse().join("/")}.</p> : <>
          <p>{item.title} · Restam {pending.length} de {queue.length} cartões</p>
          <h3 className="text-lg font-medium">{card.question}</h3>
          <textarea className="w-full rounded-lg border border-[var(--surface-dark-border)] bg-transparent p-3"
            placeholder="Responda de memória" aria-label="Sua resposta" value={answer} readOnly={revealed}
            onChange={event => setAnswer(event.target.value)} />
          {!revealed ? <Button onClick={() => reveal(true)}>Conferir resposta</Button> : <>
            <p>{card.answer}</p>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => rate(false)}>Rever amanhã</Button>
              <Button onClick={() => rate(true)}>Acertei</Button>
            </div>
          </>}
        </>}
      </div>
    </Modal>
  </>;
}
