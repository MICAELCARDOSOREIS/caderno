import React from "react";
import { act, renderHook, waitFor } from "@testing-library/react";
import { CadernoProvider } from "@/shared/lib/caderno-store";
import { DataSourceError } from "@/shared/model/errors/DomainErrors";
import { MemoryLibraryDataSource } from "../infra/MemoryLibraryDataSource";
import { BoardUseCases } from "../usecase/BoardUseCases";
import { LibraryUseCases } from "../usecase/LibraryUseCases";
import { ReaderUseCases } from "../usecase/ReaderUseCases";
import { useAddLibraryItemViewModel } from "../viewmodel/useAddLibraryItemViewModel";
import { useBibliotecaViewModel } from "../viewmodel/useBibliotecaViewModel";
import { useBoardAiViewModel } from "../viewmodel/useBoardAiViewModel";
import { useReaderAiViewModel } from "../viewmodel/useReaderAiViewModel";

function createWrapper() {
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return <CadernoProvider>{children}</CadernoProvider>;
  };
}

describe("ViewModels da Biblioteca (MVVM Sofisticado)", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.history.replaceState(null, "", "/biblioteca");
  });

  it("useBibliotecaViewModel filtra por tipo, busca, cria e restaura item", () => {
    const libUc = new LibraryUseCases(new MemoryLibraryDataSource());
    const boardUc = new BoardUseCases(new MemoryLibraryDataSource());

    const { result } = renderHook(() => useBibliotecaViewModel(libUc, boardUc), {
      wrapper: createWrapper(),
    });

    expect(result.current[0].filteredItems).toHaveLength(4);

    act(() => {
      result.current[1].setActiveFilter("Livros");
    });
    expect(result.current[0].filteredItems).toHaveLength(1);

    act(() => {
      result.current[1].resetFilters();
      result.current[1].addItem({
        type: "Documento",
        title: "Novo Guia MVVM",
        subtitle: "Arquitetura",
      });
    });

    const created = result.current[0].all.find((i) => i.title === "Novo Guia MVVM");
    expect(created).toBeDefined();

    act(() => {
      result.current[1].moveToTrash(created!);
    });
    expect(result.current[0].undo).toBe(created!.id);

    act(() => {
      result.current[1].restoreFromTrash(created!.id);
    });
    expect(result.current[0].undo).toBe("");
    expect(result.current[0].all.find((i) => i.id === created!.id)?.trashed).toBe(false);
  });

  it("useAddLibraryItemViewModel valida entrada e exibe DomainError sem chamar onAdd", async () => {
    const libUc = new LibraryUseCases(new MemoryLibraryDataSource());
    const onAdd = jest.fn();
    const onClose = jest.fn();

    const { result } = renderHook(
      () => useAddLibraryItemViewModel(onAdd, onClose, libUc),
      { wrapper: createWrapper() },
    );

    await act(async () => {
      await result.current[1].submit({ collection: "", tagsRaw: "" });
    });

    expect(result.current[0].error).toBe("Informe um título para o material.");
    expect(onAdd).not.toHaveBeenCalled();

    act(() => {
      result.current[1].setTitle("Artigo Teste");
      result.current[1].setUrl("https://caderno.app/guia");
    });

    await act(async () => {
      await result.current[1].submit({ collection: "Estudo", tagsRaw: "mvvm, ts" });
    });

    expect(onAdd).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Artigo Teste",
        collection: "Estudo",
        tags: ["mvvm", "ts"],
      }),
    );
    expect(onClose).toHaveBeenCalled();
  });

  it("useBoardAiViewModel carrega modelos via DataSource e gera prévia local e externa com fallback", async () => {
    const ds = new MemoryLibraryDataSource({
      aiConfig: { models: [{ id: "m1", label: "Modelo Memória", modelId: "mem/1" }] },
      aiReply: "Tema Central\nRamo A\nRamo B",
    });
    const boardUc = new BoardUseCases(ds);

    const { result } = renderHook(
      () => useBoardAiViewModel("Quadro Principal", [], boardUc),
      { wrapper: createWrapper() },
    );

    await waitFor(() => {
      expect(result.current[0].customModels).toHaveLength(1);
    });

    act(() => {
      result.current[1].setPrompt("Arquitetura");
    });

    await act(async () => {
      await result.current[1].generate();
    });

    expect(result.current[0].externalRequest).not.toBeNull();
    const reqKey = result.current[0].externalRequest!.key;

    act(() => {
      result.current[1].setApprovedExternalKey(reqKey);
    });

    await act(async () => {
      await result.current[1].sendExternalRequest();
    });

    expect(result.current[0].preview?.kind).toBe("mindmap");
    expect(result.current[0].error).toBe("");
  });

  it("useReaderAiViewModel executa instrução e captura erro de domínio", async () => {
    class FailingAskAiDataSource extends MemoryLibraryDataSource {
      async askAi(): Promise<never> {
        throw new DataSourceError("Falha simulada do provedor.");
      }
    }
    const ds = new FailingAskAiDataSource({
      aiConfig: { models: [{ id: "m1", label: "Modelo Leitor", modelId: "mem/1" }] },
    });
    const readerUc = new ReaderUseCases(ds);

    const { result } = renderHook(
      () =>
        useReaderAiViewModel(
          {
            title: "Documento",
            content: "Texto base",
            selectedText: "",
            editable: true,
          },
          readerUc,
        ),
      { wrapper: createWrapper() },
    );

    await waitFor(() => {
      expect(result.current[0].model).toBe("custom:m1");
    });

    await act(async () => {
      await result.current[1].runInstruction("Resumir");
    });

    expect(result.current[0].error).toBe("Falha simulada do provedor.");
  });
});
