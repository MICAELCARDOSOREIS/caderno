import { addDays } from "./date-utils";
import type { AgendaTask } from "@/shared/types/domain";

type Token = { access_token?: string; error?: string };
type Google = { accounts: { oauth2: { initTokenClient(opts: {
  client_id: string; scope: string; callback: (t: Token) => void; error_callback: () => void;
}): { requestAccessToken(): void } } } };
type Event = { id: string; summary?: string; start: { dateTime?: string }; end: { dateTime?: string }; transparency?: string; status?: string };
const endpoint = "https://www.googleapis.com/calendar/v3/calendars/primary/events";
const zone = "America/Sao_Paulo";
const google = () => (window as Window & { google?: Google }).google;

export async function loadIdentity() {
  if (google()?.accounts.oauth2) return;
  await new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.onload = () => resolve();
    script.onerror = () => reject(Error("Não foi possível carregar o login do Google."));
    document.head.appendChild(script);
  });
}

export function authorize(client: string) {
  return new Promise<string>((resolve,reject) => {
    const fail = () => reject(Error("Conexão cancelada ou não autorizada."));
    const api = google()?.accounts.oauth2;
    if (!api) return fail();
    api.initTokenClient({
      client_id: client, scope: "https://www.googleapis.com/auth/calendar.events.owned",
      callback: result => result.access_token ? resolve(result.access_token) : fail(), error_callback: fail,
    }).requestAccessToken();
  });
}

export async function listEvents(token: string, day: string) {
  const params = new URLSearchParams({
    timeMin: day + "T00:00:00-03:00", timeMax: addDays(day,1) + "T00:00:00-03:00",
    timeZone: zone, singleEvents: "true", orderBy: "startTime", maxResults: "250",
    fields: "nextPageToken,items(id,summary,start,end,transparency,status)",
  });
  const events: Event[] = [];
  for (;;) {
    const res = await fetch(endpoint + "?" + params, { headers: { Authorization: "Bearer " + token }, cache: "no-store" });
    if (!res.ok) throw Error("Não foi possível consultar a agenda. Reconecte sua conta.");
    const data = await res.json();
    events.push(...(data.items ?? []));
    if (!data.nextPageToken) break;
    params.set("pageToken", data.nextPageToken);
  }
  return events.filter(e => e.status !== "cancelled");
}

export function taskStart(t: Pick<AgendaTask, "date" | "time">) {
  return Date.parse(t.date + "T" + t.time + ":00-03:00");
}
export const duration = 30 * 60000;
export function overlaps(start: number, end: number, events: Event[]) {
  return events.some(e => e.transparency !== "transparent" && (!e.start.dateTime || !e.end.dateTime ||
    Date.parse(e.start.dateTime) < end && Date.parse(e.end.dateTime) > start));
}
export function localTime(dateTime: string) {
  return new Intl.DateTimeFormat("pt-BR", { timeZone: zone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(dateTime));
}
export async function sendTask(token: string, task: AgendaTask) {
  const start = taskStart(task);
  const events = await listEvents(token, task.date);
  if (overlaps(start, start + duration, events)) throw Error("Esse horário já está ocupado no Google.");
  const res = await fetch(endpoint, {
    method: "POST", headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    body: JSON.stringify({ summary: task.title,
      start: { dateTime: new Date(start).toISOString(), timeZone: zone },
      end: { dateTime: new Date(start + duration).toISOString(), timeZone: zone },
    }),
  });
  if (!res.ok) throw Error("Não foi possível criar o evento. Atualize a agenda antes de tentar novamente.");
}
