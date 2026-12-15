import React from "react";
import { act, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { CadernoProvider, useCaderno } from "@/shared/lib/caderno-store";
import type { LibraryItem } from "@/shared/types/domain";
import { MemoryLibraryDataSource } from "../infra/MemoryLibraryDataSource";
import { BoardUseCases } from "../usecase/BoardUseCases";
import { computeLinkGeometry } from "../usecase/boardLayout";
import { useLibraryBoardViewModel } from "../viewmodel/useLibraryBoardViewModel";
import type { BoardObject } from "../model/libraryTypes";
import { BoardCommandPalette } from "../view/BoardCommandPalette";

function makeObj(
  id: string,
  x: number,
  y: number,
  w = 160,
  h = 100,
  extra?: Partial<LibraryItem>,
): BoardObject {
  return {
    item: {
      id,
      title: id,
      addedLabel: "",
      subtitle: "Nota",
      type: "Documento",
      ...extra,
    },
    origin: { x, y },
    box: { x, y, w, h },
  };
}

function createWrapper() {
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return <CadernoProvider>{children}</CadernoProvider>;
  };
}

describe("Quadro — Ancoragem, Markdown e Flashcards (UseCases)", () => {
  it("ancora conexões nas bordas mais próximas dos cartões", () => {
    const horiz = computeLinkGeometry(
      { x: 0, y: 0, w: 100, h: 80 },
      { x: 300, y: 20, w: 100, h: 80 },
    );
    expect(horiz.path.startsWith("M100 40 ")).toBe(true);
    expect(horiz.path.endsWith("300 60")).toBe(true);

    const vert = computeLinkGeometry(
      { x: 0, y: 0, w: 100, h: 80 },
      { x: 10, y: 240, w: 100, h: 80 },
    );
    expect(vert.path.startsWith("M50 80 ")).toBe(true);
    expect(vert.path.endsWith("60 240")).toBe(true);
  });

  it("converte Markdown em moldura e notas posicionadas", () => {
    const uc = new BoardUseCases(new MemoryLibraryDataSource());
    const drafts = uc.parseMarkdownToDrafts(
      "# Arquitetura\n## Camada Model\nTipos e esquemas\n## Camada View\nComponentes React",
      "board-1",
      { x: 100, y: 80 },
    );

    expect(drafts).toHaveLength(3);
    expect(drafts[0].title).toBe("Arquitetura");
    expect(drafts[0].layout?.frame).toBeDefined();
    expect(drafts[1].title).toBe("Camada Model");
    expect(drafts[1].content).toContain("Tipos e esquemas");
    expect(drafts[2].title).toBe("Camada View");
  });

  it("gera flashcards únicos a partir dos itens contidos em uma moldura", () => {
    const uc = new BoardUseCases(new MemoryLibraryDataSource());
    const frame = makeObj("f1", 0, 0, 800, 600, {
      title: "Revisão Biologia",
      sticky: true,
      layout: { frame: { w: 800, h: 600 } },
    });
    const note = makeObj("n1", 40, 60, 180, 120, {
      title: "Mitocôndria",
      content: "Usina de energia celular (ATP).",
    });
    const map = makeObj("m1", 260, 60, 200, 140, {
      title: "Mapa Célula",
      studio: {
        kind: "map",
        nodes: [{ id: "1", title: "Ribossomo", text: "Síntese proteica", x: 0, y: 0, color: "azul" }],
        edges: [],
      },
    });
    const outside = makeObj("out", 1200, 0, 160, 100, {
      title: "Fora",
      content: "Não deve entrar",
    });

    const cards = uc.buildFlashcardsFromFrame([frame, note, map, outside], "f1", "2026-12-15");
    expect(cards).toHaveLength(2);
    expect(cards.map((c) => c.question)).toEqual(["Mitocôndria", "Ribossomo"]);
  });
});

describe("Quadro — Filtro visual, Vínculo vivo, Paleta e Markdown (ViewModel + View)", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  function useBoardWithStore() {
    const caderno = useCaderno();
    const [boardId] = React.useState(
      () => caderno.state.library.find((i) => !i.boardId)?.id ?? caderno.state.library[0].id,
    );
    const documentItem = caderno.state.library.find((i) => i.id === boardId)!;
    const items = caderno.state.library.filter(
      (i) => i.id === documentItem.id || i.boardId === documentItem.id,
    );
    const vm = useLibraryBoardViewModel({
      documentItem,
      items,
      pageId: "",
      read: jest.fn(),
      open: jest.fn(),
    });
    return { caderno, vm, documentItem };
  }

  it("filtra por tom/tipo, navega resultados e persiste seta em linkMeta", () => {
    const { result } = renderHook(() => useBoardWithStore(), { wrapper: createWrapper() });

    act(() => {
      result.current.vm.changeMode("planning");
    });

    act(() => {
      result.current.vm.insertMark({ kind: "nota", tone: "urgent" });
    });
    act(() => {
      result.current.vm.insertMark({ kind: "nota", tone: "focus" });
    });

    act(() => {
      result.current.vm.setToneFilter("urgent");
    });
    expect(result.current.vm.visible.every((i) => i.mark?.tone === "urgent")).toBe(true);

    act(() => {
      result.current.vm.setToneFilter("");
      result.current.vm.setKindFilter("notes");
    });
    expect(result.current.vm.visible.length).toBeGreaterThanOrEqual(2);

    act(() => {
      result.current.vm.focusNextMatch();
    });
    expect(result.current.vm.selectedSet.size).toBe(1);

    act(() => {
      result.current.vm.updateLinkMeta("lib:a->lib:b", { arrow: true });
    });
    expect(result.current.vm.boardLayout.linkMeta?.["lib:a->lib:b"]).toEqual({ arrow: true });
  });

  it("cria vínculo vivo com Agenda/Meta, importa Markdown e gera flashcards da moldura", () => {
    const { result } = renderHook(() => useBoardWithStore(), { wrapper: createWrapper() });

    act(() => {
      result.current.vm.changeMode("planning");
      const count = result.current.vm.importMarkdown(
        "# Sprint\n## Entrega 1\nValidar fluxo completo",
      );
      expect(count).toBe(2);
    });

    const noteItem = result.current.vm.cardItems.find((i) => i.title === "Entrega 1");
    expect(noteItem).toBeDefined();

    act(() => {
      result.current.vm.setSelectedIds([noteItem!.id]);
    });
    act(() => {
      result.current.vm.runCommand("promote-task");
    });

    const linkedNote = result.current.vm.cardItems.find((i) => i.id === noteItem!.id);
    expect(linkedNote?.layout?.linkedTaskId).toBeDefined();
    expect(result.current.vm.linkedBadgeByItemId.get(noteItem!.id)).toBe("Agenda · Pendente");

    const frameItem = result.current.vm.frameItems.find((f) => f.title === "Sprint");
    expect(frameItem).toBeDefined();

    act(() => {
      result.current.vm.setSelectedIds([frameItem!.id]);
    });
    act(() => {
      result.current.vm.runCommand("frame-flashcards");
    });

    const updatedDoc = result.current.caderno.state.library.find(
      (i) => i.id === result.current.documentItem.id,
    );
    expect(updatedDoc?.reviews?.some((r) => r.question === "Entrega 1")).toBe(true);
  });

  it("filtra e dispara comandos na BoardCommandPalette", () => {
    const onCommand = jest.fn();
    const onClosePalette = jest.fn();

    render(
      <BoardCommandPalette
        paletteOpen
        onClosePalette={onClosePalette}
        importMdOpen={false}
        onCloseImportMd={jest.fn()}
        onOpenImportMd={jest.fn()}
        onCommand={onCommand}
        onImportMarkdown={jest.fn()}
        hasSelection
        hasSingleFrame
        hasSingleItem={false}
      />,
    );

    const search = screen.getByLabelText("Buscar comando do quadro");
    fireEvent.change(search, { target: { value: "flashcard" } });
    fireEvent.click(screen.getByRole("button", { name: /Gerar flashcards desta moldura/i }));

    expect(onCommand).toHaveBeenCalledWith("frame-flashcards");
    expect(onClosePalette).toHaveBeenCalled();
  });
});
