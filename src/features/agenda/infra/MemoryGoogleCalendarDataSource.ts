import { AuthError } from "@/shared/model/errors/DomainErrors";
import type {
  GoogleCalendarEvent,
  GoogleCalendarEventCreatePayload,
} from "../model/AgendaTypes";
import type { IGoogleCalendarDataSource } from "../model/IGoogleCalendarDataSource";

/**
 * Implementação em memória do DataSource do Google Calendar para testes e modo offline.
 */
export class MemoryGoogleCalendarDataSource
  implements IGoogleCalendarDataSource
{
  private events: GoogleCalendarEvent[];
  private identityLoaded = false;

  constructor(initialEvents: GoogleCalendarEvent[] = []) {
    this.events = initialEvents.map((event) => ({
      ...event,
      start: { ...event.start },
      end: { ...event.end },
    }));
  }

  async loadIdentity(): Promise<void> {
    this.identityLoaded = true;
  }

  async authorize(clientId: string): Promise<string> {
    if (!this.identityLoaded) {
      this.identityLoaded = true;
    }
    if (!clientId.trim().endsWith(".apps.googleusercontent.com")) {
      throw new AuthError("Conexão cancelada ou não autorizada.");
    }
    return "memory-google-token";
  }

  async listEvents(
    token: string,
    timeMin: string,
    timeMax: string,
  ): Promise<GoogleCalendarEvent[]> {
    if (!token.trim()) {
      throw new AuthError("Conexão cancelada ou não autorizada.");
    }

    const minMs = Date.parse(timeMin);
    const maxMs = Date.parse(timeMax);

    return this.events
      .filter((event) => {
        if (event.status === "cancelled") {
          return false;
        }
        const startMs = Date.parse(event.start.dateTime ?? "");
        const endMs = Date.parse(event.end.dateTime ?? "");
        if (Number.isNaN(startMs) || Number.isNaN(endMs)) {
          return true;
        }
        return startMs < maxMs && endMs > minMs;
      })
      .map((event) => ({
        ...event,
        start: { ...event.start },
        end: { ...event.end },
      }));
  }

  async createEvent(
    token: string,
    payload: GoogleCalendarEventCreatePayload,
  ): Promise<void> {
    if (!token.trim()) {
      throw new AuthError("Conexão cancelada ou não autorizada.");
    }

    this.events.push({
      id: `mem-gcal-${this.events.length + 1}`,
      summary: payload.summary,
      start: { dateTime: payload.start.dateTime },
      end: { dateTime: payload.end.dateTime },
      status: "confirmed",
    });
  }

  getAllEvents(): GoogleCalendarEvent[] {
    return [...this.events];
  }
}
