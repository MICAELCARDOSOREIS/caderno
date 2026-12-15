"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useCaderno } from "@/shared/lib/caderno-store";
import { DomainError } from "@/shared/model/errors/DomainErrors";
import type { CustomSpace, IdeaItem } from "@/shared/types/domain";
import { ideasUseCases as defaultIdeasUseCases } from "../di/container";
import type {
  CreateIdeaInput,
  IdeaFilter,
  IdeaSortOrder,
  PromoteIdeaToGoalInput,
  PromoteIdeaToTaskInput,
  UpdateIdeaInput,
} from "../model/IdeaTypes";
import type { IIdeasUseCases } from "../usecase/IIdeasUseCases";

export interface IdeiasViewModelState {
  ideas: IdeaItem[];
  filteredIdeas: IdeaItem[];
  pinnedIdeas: IdeaItem[];
  recentIdeas: IdeaItem[];
  hasResults: boolean;
  totalCount: number;
  filteredCount: number;
  query: string;
  filter: IdeaFilter;
  sortBy: IdeaSortOrder;
  selectedIdeaId: string | null;
  selectedIdea: IdeaItem | null;
  spaces: CustomSpace[];
  loading: boolean;
  error: string | null;
  formError: string | null;
}

export interface IdeiasViewModelActions {
  setQuery: (query: string) => void;
  setFilter: (filter: IdeaFilter) => void;
  setSortBy: (sortBy: IdeaSortOrder) => void;
  selectIdea: (ideaId: string | null) => void;
  createIdea: (input: CreateIdeaInput) => boolean;
  updateIdea: (ideaId: string, input: UpdateIdeaInput) => boolean;
  togglePinIdea: (ideaId: string) => void;
  deleteIdea: (ideaId: string) => void;
  importMarkdownFile: (file: File | null | undefined) => Promise<boolean>;
  promoteIdeaToTask: (input: PromoteIdeaToTaskInput) => boolean;
  promoteIdeaToGoal: (input: PromoteIdeaToGoalInput) => boolean;
  clearError: () => void;
  clearFormError: () => void;
}

function getDomainErrorMessage(err: unknown, fallback: string): string {
  return err instanceof DomainError ? err.message : fallback;
}

/**
 * ViewModel da feature Ideias.
 * Conecta o estado persistido no CadernoProvider às regras puras de IIdeasUseCases.
 */
export function useIdeiasViewModel(
  ideasUseCases: IIdeasUseCases = defaultIdeasUseCases,
): [IdeiasViewModelState, IdeiasViewModelActions] {
  const {
    state,
    addIdea: storeAddIdea,
    updateIdea: storeUpdateIdea,
    togglePinIdea: storeTogglePinIdea,
    deleteIdea: storeDeleteIdea,
    addTask: storeAddTask,
    addGoal: storeAddGoal,
  } = useCaderno();

  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<IdeaFilter>("all");
  const [sortBy, setSortBy] = useState<IdeaSortOrder>("recent");
  const [selectedIdeaId, setSelectedIdeaId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const key = "caderno-find-idea";
    function locate() {
      const id = window.sessionStorage.getItem(key);
      if (!id) return;
      window.sessionStorage.removeItem(key);
      setSelectedIdeaId(id);
    }
    locate();
    window.addEventListener(key, locate);
    return () => window.removeEventListener(key, locate);
  }, []);

  const selectedIdea = useMemo(
    () => state.ideas.find((idea) => idea.id === selectedIdeaId) ?? null,
    [state.ideas, selectedIdeaId],
  );

  const sectioned = useMemo(
    () =>
      ideasUseCases.groupIdeas(state.ideas, {
        filter,
        query,
        sortBy,
      }),
    [ideasUseCases, state.ideas, filter, query, sortBy],
  );

  const clearError = useCallback(() => setError(null), []);
  const clearFormError = useCallback(() => setFormError(null), []);

  const selectIdea = useCallback((ideaId: string | null) => {
    setFormError(null);
    setSelectedIdeaId(ideaId);
  }, []);

  const createIdea = useCallback(
    (input: CreateIdeaInput): boolean => {
      try {
        setError(null);
        setFormError(null);
        const prepared = ideasUseCases.prepareCreateIdea(input);
        storeAddIdea(prepared);
        return true;
      } catch (err) {
        const message = getDomainErrorMessage(
          err,
          "Falha inesperada ao criar a ideia.",
        );
        setFormError(message);
        setError(message);
        return false;
      }
    },
    [ideasUseCases, storeAddIdea],
  );

  const updateIdea = useCallback(
    (ideaId: string, input: UpdateIdeaInput): boolean => {
      try {
        setError(null);
        setFormError(null);
        const patch = ideasUseCases.prepareUpdateIdea(input);
        storeUpdateIdea(ideaId, patch);
        return true;
      } catch (err) {
        const message = getDomainErrorMessage(
          err,
          "Falha inesperada ao atualizar a ideia.",
        );
        setFormError(message);
        setError(message);
        return false;
      }
    },
    [ideasUseCases, storeUpdateIdea],
  );

  const togglePinIdea = useCallback(
    (ideaId: string) => {
      try {
        setError(null);
        storeTogglePinIdea(ideaId);
      } catch (err) {
        setError(
          getDomainErrorMessage(err, "Falha inesperada ao fixar/desafixar a ideia."),
        );
      }
    },
    [storeTogglePinIdea],
  );

  const deleteIdea = useCallback(
    (ideaId: string) => {
      try {
        setError(null);
        storeDeleteIdea(ideaId);
        setSelectedIdeaId((current) => (current === ideaId ? null : current));
      } catch (err) {
        setError(
          getDomainErrorMessage(err, "Falha inesperada ao excluir a ideia."),
        );
      }
    },
    [storeDeleteIdea],
  );

  const importMarkdownFile = useCallback(
    async (file: File | null | undefined): Promise<boolean> => {
      if (!file) return false;
      try {
        setLoading(true);
        setError(null);
        const rawText = await file.text();
        const prepared = ideasUseCases.prepareMarkdownImport({
          fileName: file.name,
          rawText,
        });
        storeAddIdea(prepared);
        return true;
      } catch (err) {
        setError(
          getDomainErrorMessage(
            err,
            "Não foi possível importar o arquivo Markdown.",
          ),
        );
        return false;
      } finally {
        setLoading(false);
      }
    },
    [ideasUseCases, storeAddIdea],
  );

  const promoteIdeaToTask = useCallback(
    (input: PromoteIdeaToTaskInput): boolean => {
      try {
        setError(null);
        const taskInput = ideasUseCases.promoteToTask(input);
        storeAddTask(taskInput);
        return true;
      } catch (err) {
        setError(
          getDomainErrorMessage(
            err,
            "Não foi possível converter a ideia em tarefa.",
          ),
        );
        return false;
      }
    },
    [ideasUseCases, storeAddTask],
  );

  const promoteIdeaToGoal = useCallback(
    (input: PromoteIdeaToGoalInput): boolean => {
      try {
        setError(null);
        const goalInput = ideasUseCases.promoteToGoal(input);
        storeAddGoal(goalInput);
        return true;
      } catch (err) {
        setError(
          getDomainErrorMessage(
            err,
            "Não foi possível converter a ideia em meta.",
          ),
        );
        return false;
      }
    },
    [ideasUseCases, storeAddGoal],
  );

  return [
    {
      ideas: state.ideas,
      filteredIdeas: sectioned.filtered,
      pinnedIdeas: sectioned.pinned,
      recentIdeas: sectioned.recent,
      hasResults: sectioned.pinned.length > 0 || sectioned.recent.length > 0,
      totalCount: state.ideas.length,
      filteredCount: sectioned.filtered.length,
      query,
      filter,
      sortBy,
      selectedIdeaId,
      selectedIdea,
      spaces: state.spaces,
      loading,
      error,
      formError,
    },
    {
      setQuery,
      setFilter,
      setSortBy,
      selectIdea,
      createIdea,
      updateIdea,
      togglePinIdea,
      deleteIdea,
      importMarkdownFile,
      promoteIdeaToTask,
      promoteIdeaToGoal,
      clearError,
      clearFormError,
    },
  ];
}
