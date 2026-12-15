import type {
  GoogleCalendarEvent,
  GoogleCalendarEventCreatePayload,
} from "./AgendaTypes";

/**
 * Contrato de acesso à API e identidade do Google Calendar.
 */
export interface IGoogleCalendarDataSource {
  loadIdentity(): Promise<void>;
  authorize(clientId: string): Promise<string>;
  listEvents(
    token: string,
    timeMin: string,
    timeMax: string,
    timeZone: string,
  ): Promise<GoogleCalendarEvent[]>;
  createEvent(
    token: string,
    payload: GoogleCalendarEventCreatePayload,
  ): Promise<void>;
}
