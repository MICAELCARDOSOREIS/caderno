import { useState } from "react";
import { Button, Modal } from "@/shared/ui";
import { useCaderno } from "@/shared/lib/caderno-store";
import { getTodayISO } from "@/shared/lib/date";
import { authorize, duration, listEvents, loadIdentity, localTime, overlaps, sendTask, taskStart } from "./calendar";

export function GoogleCalendar({ day }: { day: string }) {
  const { state, addTask } = useCaderno();
  const [open,setOpen] = useState(false);
  const [client,setClient] = useState(process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? "");
  const [ready,setReady] = useState(false);
  const [token,setToken] = useState("");
  const [events,setEvents] = useState<Awaited<ReturnType<typeof listEvents>>>();
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState("");
  const tasks = state.tasks.filter(t => t.date === day);
  async function run(work: () => Promise<void>) {
    setBusy(true);
    setMessage("");
    try { await work(); }
    catch (err) { setMessage(err instanceof Error ? err.message : "Falha na conexão."); }
    finally { setBusy(false); }
  }
  async function refresh(access: string) {
    setEvents(undefined);
    setEvents(await listEvents(access, day));
  }
  return <>
    <Button size="sm" variant="secondary" onClick={() => setOpen(true)}>Google Calendar</Button>
    <Modal title="Google Calendar" open={open} onClose={() => { setOpen(false); setToken(""); setEvents(undefined); setMessage(""); }}
      subtitle={day.split("-").reverse().join("/") + " · São Paulo · Agenda principal"}>
      <div className="space-y-4 text-sm">
        {!token ? <>
          <p>Conecte para conferir conflitos e copiar compromissos individualmente. A permissão do Google permite ler e editar eventos de agendas próprias.</p>
          <label className="block">ID público do cliente OAuth Web
            <input className="mt-1 w-full rounded-lg bg-[var(--surface-dark-bg)] p-3" placeholder="…apps.googleusercontent.com" value={client} onChange={e => setClient(e.target.value.trim())} />
          </label>
          {!ready ? <Button disabled={busy || !client.endsWith(".apps.googleusercontent.com")} onClick={() => run(async () => {
            await loadIdentity();
            setReady(true);
          })}>Preparar conexão</Button> :
          <Button disabled={busy || !client.endsWith(".apps.googleusercontent.com")} onClick={() => run(async () => {
            const access = await authorize(client);
            setToken(access);
            await refresh(access);
          })}>Conectar ao Google</Button>}
        </> : <>
          <Button size="sm" variant="secondary" disabled={busy} onClick={() => run(() => refresh(token))}>Atualizar agenda</Button>
          <p>Ao fechar, a conexão local termina. Cada envio cria um evento de 30 minutos com título e horário. Alterações posteriores não são propagadas.</p>
        </>}
        <p role="status">{busy ? "Aguarde…" : message}</p>
        {events && <>
          <h3 className="font-semibold">Do Google para o Caderno</h3>
          {!events.length && <p>Sem eventos.</p>}
          {events.map(e => {
            const when = e.start.dateTime;
            const time = when ? localTime(when) : "";
            const start = Date.parse(when ?? "");
            const end = Date.parse(e.end.dateTime ?? "");
            const conflict = tasks.some(t => taskStart(t) < end && taskStart(t) + duration > start);
            const title = e.summary || "Compromisso";
            return <div key={e.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--surface-dark-border)] pt-2">
              <span className="break-all">{time || "Dia inteiro (importação exige horário)"} · {title}</span>
              {when && getTodayISO(new Date(when)) === day && (conflict ? <span>Horário ocupado</span> :
                <Button disabled={busy} size="sm" onClick={() => addTask({ date:day, time, title, subtitle:"Google Calendar", category:"personal" })}>Importar tarefa</Button>)}
            </div>;
          })}
          <h3 className="font-semibold">Do Caderno para o Google</h3>
          {tasks.filter(t => !t.completed).map(t => <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--surface-dark-border)] pt-2">
            <span className="break-all">{t.time} · {t.title}</span>
            {overlaps(taskStart(t), taskStart(t)+duration, events) || t.time > "23:30" ? <span>Horário indisponível</span> :
              <Button disabled={busy} size="sm" onClick={() => run(async () => {
                if (!confirm("Criar no Google Calendar o evento “" + t.title + "” às " + t.time + "?")) return;
                await sendTask(token,t);
                await refresh(token);
                setMessage("Evento criado.");
              })}>Enviar ao Google</Button>}
          </div>)}
        </>}
      </div>
    </Modal>
  </>;
}
