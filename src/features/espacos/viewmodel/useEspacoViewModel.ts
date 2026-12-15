"use client";

import { useCallback, useMemo, useState } from "react";
import { useCaderno } from "@/shared/lib/caderno-store";
import { DomainError } from "@/shared/model/errors/DomainErrors";
import type {
  CustomSpace,
  SpaceIconName,
  SpaceNoteItem,
} from "@/shared/types/domain";
import { spacesUseCases as defaultSpacesUseCases } from "../di/container";
import type {
  LinkEntityType,
  SpaceAvailableOption,
  SpaceIconMetadata,
  SpaceLinkedItems,
  SpaceMapBranch,
  SpaceMarkdownExport,
  SpaceNoteFilter,
  SpaceShortcut,
  SpaceSummary,
} from "../model/SpaceTypes";
import type { ISpacesUseCases } from "../usecase/ISpacesUseCases";

const EMPTY_LINKED_ITEMS: SpaceLinkedItems = {
  tasks: [],
  goals: [],
  ideas: [],
  library: [],
};

const EMPTY_SUMMARY: SpaceSummary = {
  totalNotes: 0,
  completedNotes: 0,
  pendingNotes: 0,
  tasksCount: 0,
  goalsCount: 0,
  ideasCount: 0,
  libraryCount: 0,
  totalLinked: 0,
};

export interface EspacoViewModelState {
  space: CustomSpace | null;
  meta: SpaceIconMetadata | null;
  notes: SpaceNoteItem[];
  visibleNotes: SpaceNoteItem[];
  noteFilter: SpaceNoteFilter;
  completedCount: number;
  summary: SpaceSummary;
  linkedItems: SpaceLinkedItems;
  totalLinked: number;
  linkEntityType: LinkEntityType;
  availableLinkOptions: SpaceAvailableOption[];
  relatedShortcuts: SpaceShortcut[];
  spaceMapBranches: SpaceMapBranch[];
  loading: boolean;
  error: string | null;
  noteError: string | null;
}

export interface EspacoViewModelActions {
  setNoteFilter: (filter: SpaceNoteFilter) => void;
  setLinkEntityType: (entityType: LinkEntityType) => void;
  addNote: (rawText: string) => boolean;
  toggleNote: (noteId: string) => boolean;
  editNote: (noteId: string, rawText: string) => boolean;
  removeNote: (noteId: string) => boolean;
  clearCompletedNotes: () => void;
  importMarkdown: (rawMarkdown: string) => number;
  buildMarkdownExport: () => SpaceMarkdownExport | null;
  changeSpaceIcon: (icon: SpaceIconName) => boolean;
  deleteSpace: () => void;
  linkItem: (entityType: LinkEntityType, itemId: string) => boolean;
  unlinkItem: (entityType: LinkEntityType, itemId: string) => void;
  toggleLinkedTask: (taskId: string) => void;
  incrementLinkedGoal: (goalId: string) => void;
  clearError: () => void;
  clearNoteError: () => void;
}

function getDomainErrorMessage(err: unknown, fallback: string): string {
  return err instanceof DomainError ? err.message : fallback;
}

/**
 * ViewModel da feature Espaços.
 * Conecta o estado persistido no CadernoProvider às regras puras de ISpacesUseCases.
 */
export function useEspacoViewModel(
  slug: string,
  spacesUseCases: ISpacesUseCases = defaultSpacesUseCases,
): [EspacoViewModelState, EspacoViewModelActions] {
  const {
    state,
    updateNotes,
    changeSpaceIcon: storeChangeSpaceIcon,
    deleteSpace: storeDeleteSpace,
    toggleTask: storeToggleTask,
    incrementGoal: storeIncrementGoal,
    updateTask,
    updateGoal,
    updateIdea,
    updateLibraryItem,
  } = useCaderno();

  const [noteFilter, setNoteFilter] = useState<SpaceNoteFilter>("all");
  const [linkEntityType, setLinkEntityType] = useState<LinkEntityType>("task");
  const [loading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [noteError, setNoteError] = useState<string | null>(null);

  const space = useMemo(
    () => spacesUseCases.resolveSpaceBySlug(state.spaces, slug),
    [spacesUseCases, state.spaces, slug],
  );

  const meta = useMemo(
    () => (space ? spacesUseCases.getSpaceMetadata(space.icon) : null),
    [spacesUseCases, space],
  );

  const notes = useMemo(() => space?.notes ?? [], [space]);

  const workspaceSnapshot = useMemo(
    () => ({
      tasks: state.tasks,
      goals: state.goals,
      ideas: state.ideas,
      library: state.library,
    }),
    [state.tasks, state.goals, state.ideas, state.library],
  );

  const linkedItems = useMemo(
    () =>
      space
        ? spacesUseCases.getLinkedItems(space.id, workspaceSnapshot)
        : EMPTY_LINKED_ITEMS,
    [spacesUseCases, space, workspaceSnapshot],
  );

  const summary = useMemo(
    () =>
      space
        ? spacesUseCases.computeSpaceSummary(notes, linkedItems)
        : EMPTY_SUMMARY,
    [spacesUseCases, space, notes, linkedItems],
  );

  const visibleNotes = useMemo(
    () => spacesUseCases.filterNotes(notes, noteFilter),
    [spacesUseCases, notes, noteFilter],
  );

  const relatedShortcuts = useMemo(
    () =>
      space
        ? spacesUseCases.buildRelatedShortcuts(space, workspaceSnapshot)
        : [],
    [spacesUseCases, space, workspaceSnapshot],
  );

  const spaceMapBranches = useMemo(
    () =>
      space ? spacesUseCases.buildMindMapBranches(notes, linkedItems) : [],
    [spacesUseCases, space, notes, linkedItems],
  );

  const availableLinkOptions = useMemo(
    () =>
      space
        ? spacesUseCases.getAvailableLinkOptions(
            space.id,
            linkEntityType,
            workspaceSnapshot,
          )
        : [],
    [spacesUseCases, space, linkEntityType, workspaceSnapshot],
  );

  const clearError = useCallback(() => setError(null), []);
  const clearNoteError = useCallback(() => setNoteError(null), []);

  const addNote = useCallback(
    (rawText: string): boolean => {
      try {
        setError(null);
        setNoteError(null);
        const preview = spacesUseCases.createNote(notes, rawText);
        const createdNote = preview[0];
        updateNotes(slug, (prev) => [createdNote, ...prev]);
        return true;
      } catch (err) {
        const message = getDomainErrorMessage(
          err,
          "Não foi possível adicionar a anotação.",
        );
        setNoteError(message);
        setError(message);
        return false;
      }
    },
    [spacesUseCases, notes, updateNotes, slug],
  );

  const toggleNote = useCallback(
    (noteId: string): boolean => {
      try {
        setError(null);
        setNoteError(null);
        spacesUseCases.toggleNote(notes, noteId);
        updateNotes(slug, (prev) => spacesUseCases.toggleNote(prev, noteId));
        return true;
      } catch (err) {
        const message = getDomainErrorMessage(
          err,
          "Não foi possível atualizar a anotação.",
        );
        setNoteError(message);
        setError(message);
        return false;
      }
    },
    [spacesUseCases, notes, updateNotes, slug],
  );

  const editNote = useCallback(
    (noteId: string, rawText: string): boolean => {
      try {
        setError(null);
        setNoteError(null);
        const nextText = spacesUseCases.validateNoteText(rawText);
        spacesUseCases.editNote(notes, noteId, nextText);
        updateNotes(slug, (prev) =>
          spacesUseCases.editNote(prev, noteId, nextText),
        );
        return true;
      } catch (err) {
        const message = getDomainErrorMessage(
          err,
          "Não foi possível editar a anotação.",
        );
        setNoteError(message);
        setError(message);
        return false;
      }
    },
    [spacesUseCases, notes, updateNotes, slug],
  );

  const removeNote = useCallback(
    (noteId: string): boolean => {
      try {
        setError(null);
        setNoteError(null);
        spacesUseCases.removeNote(notes, noteId);
        updateNotes(slug, (prev) => spacesUseCases.removeNote(prev, noteId));
        return true;
      } catch (err) {
        const message = getDomainErrorMessage(
          err,
          "Não foi possível remover a anotação.",
        );
        setNoteError(message);
        setError(message);
        return false;
      }
    },
    [spacesUseCases, notes, updateNotes, slug],
  );

  const clearCompletedNotes = useCallback(() => {
    try {
      setError(null);
      setNoteError(null);
      updateNotes(slug, (prev) => spacesUseCases.clearCompletedNotes(prev));
    } catch (err) {
      setError(
        getDomainErrorMessage(err, "Não foi possível limpar as anotações."),
      );
    }
  }, [spacesUseCases, updateNotes, slug]);

  const importMarkdown = useCallback(
    (rawMarkdown: string): number => {
      try {
        setError(null);
        setNoteError(null);
        const { importedCount } = spacesUseCases.importMarkdownNotes(
          notes,
          rawMarkdown,
        );
        if (importedCount > 0) {
          updateNotes(
            slug,
            (prev) =>
              spacesUseCases.importMarkdownNotes(prev, rawMarkdown).nextNotes,
          );
        }
        return importedCount;
      } catch (err) {
        const message = getDomainErrorMessage(
          err,
          "Não foi possível importar o arquivo Markdown.",
        );
        setNoteError(message);
        setError(message);
        return 0;
      }
    },
    [spacesUseCases, notes, updateNotes, slug],
  );

  const buildMarkdownExport = useCallback((): SpaceMarkdownExport | null => {
    if (!space) return null;
    return spacesUseCases.buildMarkdownExport(space, notes);
  }, [spacesUseCases, space, notes]);

  const changeSpaceIcon = useCallback(
    (icon: SpaceIconName): boolean => {
      try {
        setError(null);
        const validIcon = spacesUseCases.validateSpaceIcon(icon);
        storeChangeSpaceIcon(slug, validIcon);
        return true;
      } catch (err) {
        setError(
          getDomainErrorMessage(err, "Não foi possível atualizar o tipo do espaço."),
        );
        return false;
      }
    },
    [spacesUseCases, storeChangeSpaceIcon, slug],
  );

  const deleteSpace = useCallback(() => {
    try {
      setError(null);
      storeDeleteSpace(slug);
    } catch (err) {
      setError(
        getDomainErrorMessage(err, "Não foi possível excluir o espaço."),
      );
    }
  }, [storeDeleteSpace, slug]);

  const applySpaceLink = useCallback(
    (
      entityType: LinkEntityType,
      itemId: string,
      targetSpaceId: string | undefined,
    ) => {
      switch (entityType) {
        case "task":
          updateTask(itemId, { spaceId: targetSpaceId });
          break;
        case "goal":
          updateGoal(itemId, { spaceId: targetSpaceId });
          break;
        case "idea":
          updateIdea(itemId, { spaceId: targetSpaceId });
          break;
        case "library":
          updateLibraryItem(itemId, { spaceId: targetSpaceId });
          break;
      }
    },
    [updateTask, updateGoal, updateIdea, updateLibraryItem],
  );

  const linkItem = useCallback(
    (entityType: LinkEntityType, itemId: string): boolean => {
      if (!space || !itemId.trim()) return false;
      try {
        setError(null);
        applySpaceLink(entityType, itemId, space.id);
        return true;
      } catch (err) {
        setError(
          getDomainErrorMessage(err, "Não foi possível vincular o item ao espaço."),
        );
        return false;
      }
    },
    [space, applySpaceLink],
  );

  const unlinkItem = useCallback(
    (entityType: LinkEntityType, itemId: string) => {
      try {
        setError(null);
        applySpaceLink(entityType, itemId, undefined);
      } catch (err) {
        setError(
          getDomainErrorMessage(err, "Não foi possível desvincular o item."),
        );
      }
    },
    [applySpaceLink],
  );

  const toggleLinkedTask = useCallback(
    (taskId: string) => {
      try {
        setError(null);
        storeToggleTask(taskId);
      } catch (err) {
        setError(
          getDomainErrorMessage(err, "Não foi possível atualizar a tarefa."),
        );
      }
    },
    [storeToggleTask],
  );

  const incrementLinkedGoal = useCallback(
    (goalId: string) => {
      try {
        setError(null);
        storeIncrementGoal(goalId);
      } catch (err) {
        setError(
          getDomainErrorMessage(err, "Não foi possível atualizar a meta."),
        );
      }
    },
    [storeIncrementGoal],
  );

  return [
    {
      space,
      meta,
      notes,
      visibleNotes,
      noteFilter,
      completedCount: summary.completedNotes,
      summary,
      linkedItems,
      totalLinked: summary.totalLinked,
      linkEntityType,
      availableLinkOptions,
      relatedShortcuts,
      spaceMapBranches,
      loading,
      error,
      noteError,
    },
    {
      setNoteFilter,
      setLinkEntityType,
      addNote,
      toggleNote,
      editNote,
      removeNote,
      clearCompletedNotes,
      importMarkdown,
      buildMarkdownExport,
      changeSpaceIcon,
      deleteSpace,
      linkItem,
      unlinkItem,
      toggleLinkedTask,
      incrementLinkedGoal,
      clearError,
      clearNoteError,
    },
  ];
}
