import { sharedContainer } from "@/shared/di/container";
import { HttpGoogleCalendarDataSource } from "../infra/HttpGoogleCalendarDataSource";
import { MemoryGoogleCalendarDataSource } from "../infra/MemoryGoogleCalendarDataSource";
import type { IGoogleCalendarDataSource } from "../model/IGoogleCalendarDataSource";
import { AgendaUseCases } from "../usecase/AgendaUseCases";
import type { IAgendaUseCases } from "../usecase/IAgendaUseCases";

/**
 * Composition Root da feature Agenda.
 * Instancia o DataSource do Google Calendar conforme o ambiente e monta `IAgendaUseCases`.
 */
function createGoogleCalendarDataSource(): IGoogleCalendarDataSource {
  if (sharedContainer.mode === "memory") {
    return new MemoryGoogleCalendarDataSource();
  }
  return new HttpGoogleCalendarDataSource(sharedContainer.httpClient);
}

const googleCalendarDataSource = createGoogleCalendarDataSource();

export const agendaUseCases: IAgendaUseCases = new AgendaUseCases(
  googleCalendarDataSource,
);
