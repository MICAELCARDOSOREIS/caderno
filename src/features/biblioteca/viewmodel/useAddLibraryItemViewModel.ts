"use client";

import { useState } from "react";
import { useCaderno } from "@/shared/lib/caderno-store";
import { DomainError } from "@/shared/model/errors/DomainErrors";
import type { LibraryItem } from "@/shared/types/domain";
import { libraryUseCases as defaultLibraryUseCases } from "../di/container";
import type { AddLibraryItemInput } from "../model/libraryTypes";
import type { ILibraryUseCases } from "../usecase/LibraryUseCases";

export function useAddLibraryItemViewModel(
  onAdd: (input: Omit<LibraryItem, "id" | "addedLabel">) => void,
  onClose: () => void,
  libraryUseCases: ILibraryUseCases = defaultLibraryUseCases,
  initialFile?:File,
) {
  const { state } = useCaderno();
  const [type, setType] = useState<LibraryItem["type"]>("Documento");
  const [title, setTitle] = useState(initialFile?.name.replace(/\.[^.]+$/, "")??"");
  const [subtitle, setSubtitle] = useState("");
  const [url, setUrl] = useState("");
  const [spaceId, setSpaceId] = useState("");
  const [error, setError] = useState("");
  const [file, setFile] = useState<File|undefined>(initialFile);
  const [busy, setBusy] = useState(false);

  function clear() {
    setType("Documento");
    setTitle("");
    setSubtitle("");
    setUrl("");
    setSpaceId("");
    setError("");
    onClose();
  }

  function resetAndClose() {
    if (busy) return;
    setFile(undefined);
    clear();
  }

  function handleFileChange(nextFile?: File) {
    setFile(nextFile);
    if (nextFile && !title) {
      setTitle(nextFile.name.replace(/\.[^.]+$/, ""));
    }
  }

  async function submit(input: Pick<AddLibraryItemInput, "collection" | "tagsRaw">) {
    let validated: ReturnType<ILibraryUseCases["validateNewItem"]>;
    try {
      validated = libraryUseCases.validateNewItem(
        {
          type,
          title,
          subtitle,
          url,
          collection: input.collection,
          tagsRaw: input.tagsRaw,
          spaceId,
          file,
        },
        state.library,
      );
    } catch (err) {
      setError(err instanceof DomainError ? err.message : "Dados inválidos.");
      return;
    }

    if (
      validated.isDuplicate &&
      !window.confirm("Já existe um material com esse título ou URL. Salvar outra cópia?")
    ) {
      return;
    }

    let attachment: Partial<LibraryItem> = {};
    if (file) {
      setBusy(true);
      try {
        attachment = await libraryUseCases.processAndUploadAttachment(file, state.user.email);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Falha ao importar.");
        return;
      } finally {
        setBusy(false);
      }
    }

    onAdd({
      ...attachment,
      ...validated.draft,
    });
    setFile(undefined);
    clear();
  }

  return [
    {
      type,
      title,
      subtitle,
      url,
      spaceId,
      error,
      busy,
      spaces: state.spaces,
      fileName:file?.name,
    },
    {
      setType,
      setTitle: (next: string) => {
        setTitle(next);
        if (error) setError("");
      },
      setSubtitle,
      setUrl,
      setSpaceId,
      handleFileChange,
      resetAndClose,
      submit,
    },
  ] as const;
}
