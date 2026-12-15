import type { IHttpClient } from "@/shared/infra/http/httpClient";
import {
  AuthError,
  DataSourceError,
  DomainError,
} from "@/shared/model/errors/DomainErrors";
import type {
  GoogleCalendarEvent,
  GoogleCalendarEventCreatePayload,
} from "../model/AgendaTypes";
import type { IGoogleCalendarDataSource } from "../model/IGoogleCalendarDataSource";

type GoogleTokenResponse = {
  access_token?: string;
  error?: string;
};

type GoogleIdentityApi = {
  accounts: {
    oauth2: {
      initTokenClient(opts: {
        client_id: string;
        scope: string;
        callback: (token: GoogleTokenResponse) => void;
        error_callback: () => void;
      }): { requestAccessToken(): void };
    };
  };
};

type GoogleCalendarListResponse = {
  nextPageToken?: string;
  items?: GoogleCalendarEvent[];
};

const GOOGLE_CALENDAR_ENDPOINT =
  "https://www.googleapis.com/calendar/v3/calendars/primary/events";
const GOOGLE_IDENTITY_SCRIPT_SRC = "https://accounts.google.com/gsi/client";
const GOOGLE_CALENDAR_SCOPE =
  "https://www.googleapis.com/auth/calendar.events.owned";

function getGoogleGlobal(): GoogleIdentityApi | undefined {
  if (typeof window === "undefined") {
    return undefined;
  }
  return (window as Window & { google?: GoogleIdentityApi }).google;
}

/**
 * Implementação HTTP/DOM do DataSource do Google Calendar.
 * Centraliza chamadas via `IHttpClient` e integração com Google Identity Services.
 */
export class HttpGoogleCalendarDataSource implements IGoogleCalendarDataSource {
  constructor(private readonly httpClient: IHttpClient) {}

  async loadIdentity(): Promise<void> {
    if (getGoogleGlobal()?.accounts.oauth2) {
      return;
    }

    if (typeof document === "undefined") {
      throw new DataSourceError(
        "Não foi possível carregar o login do Google.",
      );
    }

    await new Promise<void>((resolve, reject) => {
      const script = document.createElement("script");
      script.src = GOOGLE_IDENTITY_SCRIPT_SRC;
      script.onload = () => resolve();
      script.onerror = () =>
        reject(
          new DataSourceError("Não foi possível carregar o login do Google."),
        );
      document.head.appendChild(script);
    });
  }

  async authorize(clientId: string): Promise<string> {
    return new Promise<string>((resolve, reject) => {
      const fail = () =>
        reject(new AuthError("Conexão cancelada ou não autorizada."));
      const oauth2 = getGoogleGlobal()?.accounts.oauth2;
      if (!oauth2) {
        fail();
        return;
      }

      oauth2
        .initTokenClient({
          client_id: clientId,
          scope: GOOGLE_CALENDAR_SCOPE,
          callback: (result) =>
            result.access_token ? resolve(result.access_token) : fail(),
          error_callback: fail,
        })
        .requestAccessToken();
    });
  }

  async listEvents(
    token: string,
    timeMin: string,
    timeMax: string,
    timeZone: string,
  ): Promise<GoogleCalendarEvent[]> {
    const params = new URLSearchParams({
      timeMin,
      timeMax,
      timeZone,
      singleEvents: "true",
      orderBy: "startTime",
      maxResults: "250",
      fields: "nextPageToken,items(id,summary,start,end,transparency,status)",
    });

    const events: GoogleCalendarEvent[] = [];

    try {
      for (;;) {
        const data = await this.httpClient.get<GoogleCalendarListResponse>(
          `${GOOGLE_CALENDAR_ENDPOINT}?${params.toString()}`,
          {
            headers: { Authorization: `Bearer ${token}` },
            cache: "no-store",
            defaultErrorMessage:
              "Não foi possível consultar a agenda. Reconecte sua conta.",
          },
        );
        events.push(...(data?.items ?? []));
        if (!data?.nextPageToken) {
          break;
        }
        params.set("pageToken", data.nextPageToken);
      }

      return events.filter((event) => event.status !== "cancelled");
    } catch (err) {
      if (err instanceof DomainError) {
        if (err instanceof AuthError || err.code === "HTTP_DATASOURCE_ERROR") {
          throw new DataSourceError(
            "Não foi possível consultar a agenda. Reconecte sua conta.",
            err.code,
            err.status,
          );
        }
        throw err;
      }
      throw new DataSourceError(
        "Não foi possível consultar a agenda. Reconecte sua conta.",
      );
    }
  }

  async createEvent(
    token: string,
    payload: GoogleCalendarEventCreatePayload,
  ): Promise<void> {
    try {
      await this.httpClient.post<unknown>(
        GOOGLE_CALENDAR_ENDPOINT,
        payload,
        {
          headers: { Authorization: `Bearer ${token}` },
          defaultErrorMessage:
            "Não foi possível criar o evento. Atualize a agenda antes de tentar novamente.",
        },
      );
    } catch (err) {
      if (err instanceof DomainError) {
        if (err instanceof AuthError || err.code === "HTTP_DATASOURCE_ERROR") {
          throw new DataSourceError(
            "Não foi possível criar o evento. Atualize a agenda antes de tentar novamente.",
            err.code,
            err.status,
          );
        }
        throw err;
      }
      throw new DataSourceError(
        "Não foi possível criar o evento. Atualize a agenda antes de tentar novamente.",
      );
    }
  }
}
