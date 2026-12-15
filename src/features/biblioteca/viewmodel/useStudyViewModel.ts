"use client";

import { useState } from "react";
import { useCaderno } from "@/shared/lib/caderno-store";
import { getSavedChatModel } from "@/shared/lib/chat-models";
import { getTodayISO } from "@/shared/lib/date";
import type { LibraryItem } from "@/shared/types/domain";
import { libraryUseCases as defaultLibraryUseCases } from "../di/container";
import type { StudyMode } from "../model/libraryTypes";
import type { ILibraryUseCases } from "../usecase/LibraryUseCases";

export function useStudyViewModel(
  items: LibraryItem[],
  searchMode?: boolean,
  libraryUseCases: ILibraryUseCases = defaultLibraryUseCases,
) {
  const { state, addTask, createConversation, addChatMessage } = useCaderno();
  const [mode, setMode] = useState<StudyMode>(searchMode ? "Buscar" : "Perguntar");
  const [query, setQuery] = useState("");
  const [result, setResult] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [added, setAdded] = useState<number[]>([]);
  const [saved, setSaved] = useState(false);
  const [last, setLast] = useState("");

  const sources = items.slice(0, 30);
  const preview = libraryUseCases.buildStudyExcerpts(sources, query);

  function selectMode(nextMode: StudyMode) {
    setMode(nextMode);
    setResult("");
    setLast("");
  }

  async function run() {
    setPending(true);
    setError("");
    setAdded([]);
    setSaved(false);
    try {
      const response = await libraryUseCases.runStudyAi({
        mode,
        query,
        lastRequest: last,
        previousResult: result,
        sources,
        model: getSavedChatModel(state.user.email),
      });
      setResult(response.content);
      setLast(response.request);
      setQuery("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Falha de conexão.");
    } finally {
      setPending(false);
    }
  }

  function scheduleTask(line: string, index: number) {
    addTask({
      title: line,
      category: "personal",
      date: getTodayISO(),
      time: "18:00",
      subtitle: sources.map((i) => i.title).join(", "),
    });
    setAdded((prev) => [...prev, index]);
  }

  function saveToChat() {
    if (!sources[0]) return;
    const id = createConversation("Estudo · " + sources[0].title);
    const timestamp = new Date().toLocaleTimeString("pt-BR", {
      hour: "2-digit",
      minute: "2-digit",
    });
    addChatMessage(id, {
      sender: "user",
      content: last,
      timestamp,
    });
    addChatMessage(id, {
      sender: "assistant",
      content:
        result +
        "\n\n" +
        sources.map((i, n) => "[" + (n + 1) + "] " + i.title).join("\n"),
      timestamp,
    });
    setSaved(true);
  }

  return [
    {
      mode,
      query,
      result,
      pending,
      error,
      added,
      saved,
      last,
      sources,
      preview,
    },
    {
      selectMode,
      setQuery,
      run,
      scheduleTask,
      saveToChat,
    },
  ] as const;
}
