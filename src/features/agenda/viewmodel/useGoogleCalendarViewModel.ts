"use client";

import { useCallback, useMemo, useState } from "react";
import { useCaderno } from "@/shared/lib/caderno-store";
import { DomainError } from "@/shared/model/errors/DomainErrors";
import type { AgendaTask } from "@/shared/types/domain";
import { agendaUseCases as defaultAgendaUseCases } from "../di/container";
import type {
  GoogleCalendarEvent,
  GoogleCalendarExportEntry,
  GoogleCalendarImportEntry,
} from "../model/AgendaTypes";
import type { IAgendaUseCases } from "../usecase/IAgendaUseCases";

export interface GoogleCalendarViewModelState {
  open: boolean;
  subtitle: string;
  clientId: string;
  isClientIdValid: boolean;
  identityReady: boolean;
  isConnected: boolean;
  busy: boolean;
  message: string;
  events: GoogleCalendarEvent[] | undefined;
  importEntries: GoogleCalendarImportEntry[];
  exportEntries: GoogleCalendarExportEntry[];
}

export interface GoogleCalendarViewModelActions {
  openModal: () => void;
  closeModal: () => void;
  setClientId: (value: string) => void;
  prepareIdentity: () => Promise<void>;
  connect: () => Promise<void>;
  refreshEvents: () => Promise<void>;
  importEvent: (entry: GoogleCalendarImportEntry) => void;
  sendTask: (task: AgendaTask) => Promise<void>;
}

function getErrorMessage(err: unknown): string {
  if (err instanceof DomainError) {
    return err.message;
  }
  return err instanceof Error ? err.message : "Falha na conexão.";
}

/**
 * ViewModel para integração pontual com o Google Calendar na Agenda.
 */
export function useGoogleCalendarViewModel(
  day: string,
  agendaUseCases: IAgendaUseCases = defaultAgendaUseCases,
): [GoogleCalendarViewModelState, GoogleCalendarViewModelActions] {
  const { state, addTask } = useCaderno();
  const [open, setOpen] = useState(false);
  const [clientId, setClientIdState] = useState(
    process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? "",
  );
  const [identityReady, setIdentityReady] = useState(false);
  const [token, setToken] = useState("");
  const [events, setEvents] = useState<GoogleCalendarEvent[] | undefined>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const dayTasks = useMemo(
    () => state.tasks.filter((task) => task.date === day),
    [state.tasks, day],
  );

  const isClientIdValid = useMemo(
    () => agendaUseCases.isValidGoogleClientId(clientId),
    [agendaUseCases, clientId],
  );

  const importEntries = useMemo(() => {
    if (!events) return [];
    return agendaUseCases.buildGoogleImportEntries(events, dayTasks, day);
  }, [agendaUseCases, events, dayTasks, day]);

  const exportEntries = useMemo(() => {
    if (!events) return [];
    return agendaUseCases.buildGoogleExportEntries(dayTasks, events);
  }, [agendaUseCases, dayTasks, events]);

  const subtitle = useMemo(
    () => `${day.split("-").reverse().join("/")} · São Paulo · Agenda principal`,
    [day],
  );

  const runAsync = useCallback(async (work: () => Promise<void>) => {
    setBusy(true);
    setMessage("");
    try {
      await work();
    } catch (err) {
      setMessage(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }, []);

  const refreshWithToken = useCallback(
    async (accessToken: string) => {
      setEvents(undefined);
      const loaded = await agendaUseCases.listGoogleEvents(accessToken, day);
      setEvents(loaded);
    },
    [agendaUseCases, day],
  );

  const openModal = useCallback(() => setOpen(true), []);

  const closeModal = useCallback(() => {
    setOpen(false);
    setToken("");
    setEvents(undefined);
    setMessage("");
  }, []);

  const setClientId = useCallback((value: string) => {
    setClientIdState(value.trim());
  }, []);

  const prepareIdentity = useCallback(async () => {
    await runAsync(async () => {
      await agendaUseCases.loadGoogleIdentity();
      setIdentityReady(true);
    });
  }, [agendaUseCases, runAsync]);

  const connect = useCallback(async () => {
    await runAsync(async () => {
      const accessToken = await agendaUseCases.authorizeGoogle(clientId);
      setToken(accessToken);
      await refreshWithToken(accessToken);
    });
  }, [agendaUseCases, clientId, refreshWithToken, runAsync]);

  const refreshEvents = useCallback(async () => {
    if (!token) return;
    await runAsync(() => refreshWithToken(token));
  }, [refreshWithToken, runAsync, token]);

  const importEvent = useCallback(
    (entry: GoogleCalendarImportEntry) => {
      if (!entry.canImport || entry.hasConflict) return;
      addTask({
        date: day,
        time: entry.timeLabel,
        title: entry.title,
        subtitle: "Google Calendar",
        category: "personal",
      });
    },
    [addTask, day],
  );

  const sendTask = useCallback(
    async (task: AgendaTask) => {
      if (!token) return;
      await runAsync(async () => {
        await agendaUseCases.sendTaskToGoogle(token, task);
        await refreshWithToken(token);
        setMessage("Evento criado.");
      });
    },
    [refreshWithToken, runAsync, token, agendaUseCases],
  );

  const actions = useMemo<GoogleCalendarViewModelActions>(
    () => ({
      openModal,
      closeModal,
      setClientId,
      prepareIdentity,
      connect,
      refreshEvents,
      importEvent,
      sendTask,
    }),
    [
      openModal,
      closeModal,
      setClientId,
      prepareIdentity,
      connect,
      refreshEvents,
      importEvent,
      sendTask,
    ],
  );

  return [
    {
      open,
      subtitle,
      clientId,
      isClientIdValid,
      identityReady,
      isConnected: Boolean(token),
      busy,
      message,
      events,
      importEntries,
      exportEntries,
    },
    actions,
  ];
}
