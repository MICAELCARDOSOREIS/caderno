import React from "react";
import { act, renderHook } from "@testing-library/react";
import { CadernoProvider, useCaderno } from "@/shared/lib/caderno-store";
import type { LibraryItem } from "@/shared/types/domain";
import { MemoryLibraryDataSource } from "../infra/MemoryLibraryDataSource";
import { BoardUseCases } from "../usecase/BoardUseCases";
import { alignObjects, distributeObjects } from "../usecase/boardLayout";
import { useLibraryBoardViewModel } from "../viewmodel/useLibraryBoardViewModel";
import type { BoardObject } from "../model/libraryTypes";

function makeObj(
  id: string,
  x: number,
  y: number,
  w = 150,
  h = 100,
  extra?: Partial<LibraryItem>,
): BoardObject {
  const item: LibraryItem = {
    id,
    title: id,
    addedLabel: "",
    subtitle: "Nota",
    type: "Documento",
    ...extra,
  };
  return {
    item,
    origin: { x, y },
    box: { x, y, w, h },
  };
}

function createWrapper() {
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return <CadernoProvider>{children}</CadernoProvider>;
  };
}

describe("Melhorias do Quadro — UseCases e Layout", () => {
  it("alinha objetos desbloqueados pelos eixos left, center e top", () => {
    const a = makeObj("a", 100, 40, 100, 80);
    const b = makeObj("b", 260, 140, 200, 100);
    const locked = makeObj("c", 500, 300, 120, 90, { layout: { locked: true } });

    const leftUpdates = alignObjects([a, b, locked], "left");
    expect(leftUpdates).toEqual([
      { id: "a", position: { x: 100, y: 40 } },
      { id: "b", position: { x: 100, y: 140 } },
    ]);

    const centerUpdates = alignObjects([a, b], "center");
    // Alvo centroX = 100 + (360) / 2 = 280 -> a: 280 - 50 = 230, b: 280 - 100 = 180
    expect(centerUpdates).toEqual([
      { id: "a", position: { x: 230, y: 40 } },
      { id: "b", position: { x: 180, y: 140 } },
    ]);

    const topUpdates = alignObjects([a, b], "top");
    expect(topUpdates).toEqual([
      { id: "a", position: { x: 100, y: 40 } },
      { id: "b", position: { x: 260, y: 40 } },
    ]);
  });

  it("distribui 3+ objetos uniformemente na horizontal e vertical", () => {
    const a = makeObj("a", 0, 0, 100, 60);
    const b = makeObj("b", 40, 50, 100, 60);
    const c = makeObj("c", 300, 240, 100, 60);

    const hUpdates = distributeObjects([a, b, c], "horizontal");
    // spanX = 400, soma larguras = 300 -> espaço = (400 - 300) / 2 = 50 -> b em x = 150
    expect(hUpdates).toEqual([
      { id: "a", position: { x: 0, y: 0 } },
      { id: "b", position: { x: 150, y: 50 } },
      { id: "c", position: { x: 300, y: 240 } },
    ]);

    const vUpdates = distributeObjects([a, b, c], "vertical");
    // spanY = 300, soma alturas = 180 -> gap = 60 -> b fica em y = 120
    expect(vUpdates).toEqual([
      { id: "a", position: { x: 0, y: 0 } },
      { id: "b", position: { x: 40, y: 120 } },
      { id: "c", position: { x: 300, y: 240 } },
    ]);
  });

  it("gera drafts dos 3 novos templates de estudo e planejamento", () => {
    const uc = new BoardUseCases(new MemoryLibraryDataSource());

    const cornell = uc.buildTemplateDrafts("cornell", "board-1", { x: 0, y: 0 });
    expect(cornell.some((d) => d.layout?.frame)).toBe(true);
    expect(cornell.some((d) => d.title.includes("Tópicos"))).toBe(true);

    const eisenhower = uc.buildTemplateDrafts("eisenhower", "board-1", { x: 0, y: 0 });
    expect(eisenhower.filter((d) => d.layout?.frame)).toHaveLength(1);
    expect(eisenhower.filter((d) => d.mark?.kind === "nota")).toHaveLength(4);

    const weekly = uc.buildTemplateDrafts("weekly-review", "board-1", { x: 0, y: 0 });
    expect(weekly.some((d) => d.layout?.frame)).toBe(true);
    expect(weekly.filter((d) => d.mark?.kind === "nota")).toHaveLength(4);
  });

  it("calcula progresso agregado de moldura a partir de página, kanban e timeline", () => {
    const uc = new BoardUseCases(new MemoryLibraryDataSource());
    const frame = makeObj("f1", 0, 0, 1000, 800, {
      sticky: true,
      layout: { frame: { w: 1000, h: 800 } },
    });
    const page = makeObj("p1", 50, 50, 200, 200, {
      studio: {
        kind: "page",
        icon: "Caderno",
        cover: "Papel",
        columns: false,
        blocks: [
          { id: "t1", type: "tarefa", text: "Ler", done: true },
          { id: "t2", type: "tarefa", text: "Resumir", done: false },
        ],
      },
    });
    const kanban = makeObj("k1", 300, 50, 200, 200, {
      studio: {
        kind: "kanban",
        columns: [
          {
            id: "todo",
            title: "A fazer",
            cards: [{ id: "c2", title: "Pendente" }],
          },
          {
            id: "done",
            title: "Concluído",
            cards: [{ id: "c1", title: "Feito" }],
          },
        ],
      },
    });
    const timeline = makeObj("tl1", 50, 300, 200, 200, {
      studio: {
        kind: "timeline",
        milestones: [
          { id: "m1", period: "Hoje", title: "Marco 1", status: "concluido" },
          { id: "m2", period: "Amanhã", title: "Marco 2", status: "planejado" },
        ],
      },
    });

    const progress = uc.computeFrameProgress([frame, page, kanban, timeline], frame.box);
    expect(progress).toEqual({ done: 3, total: 6 });
  });

  it("exporta quadro completo ou moldura isolada para Markdown", () => {
    const uc = new BoardUseCases(new MemoryLibraryDataSource());
    const doc: LibraryItem = {
      id: "doc-1",
      title: "Quadro de Estudos",
      addedLabel: "",
      subtitle: "",
      type: "Documento",
    };
    const frame = makeObj("f1", 0, 0, 600, 500, {
      title: "Módulo 1",
      sticky: true,
      layout: { frame: { w: 600, h: 500 } },
    });
    const inside = makeObj("n1", 40, 60, 150, 120, {
      title: "Resumo",
      content: "Pontos principais",
    });
    const outside = makeObj("n2", 900, 100, 150, 120, {
      title: "Solta",
      content: "Ideia avulsa",
    });

    const fullMd = uc.exportBoardToMarkdown(doc, [frame, inside, outside]);
    expect(fullMd).toContain("# Quadro de Estudos");
    expect(fullMd).toContain("## Módulo 1");
    expect(fullMd).toContain("## Materiais avulsos");

    const frameMd = uc.exportBoardToMarkdown(doc, [frame, inside, outside], "f1");
    expect(frameMd).toContain("# Módulo 1");
    expect(frameMd).toContain("### Resumo");
    expect(frameMd).not.toContain("Solta");
  });
});

describe("useLibraryBoardViewModel — Zoom, Promoção e Links Ricos", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  function useBoardWithStore() {
    const caderno = useCaderno();
    const documentItem =
      caderno.state.library.find((i) => i.boardId) ?? caderno.state.library[0];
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

  it("preserva zoom manual ao criar novo item no quadro", () => {
    const { result } = renderHook(() => useBoardWithStore(), { wrapper: createWrapper() });

    act(() => {
      result.current.vm.move({ x: 120, y: 80, zoom: 1.4 });
    });
    expect(result.current.vm.view.zoom).toBe(1.4);

    act(() => {
      result.current.vm.createMermaid();
    });

    expect(result.current.vm.view.zoom).toBe(1.4);
    expect(result.current.vm.view.x).toBe(120);
  });

  it("promove item selecionado para Agenda e Meta e atualiza linkMeta", () => {
    const { result } = renderHook(() => useBoardWithStore(), { wrapper: createWrapper() });

    const beforeTasks = result.current.caderno.state.tasks.length;
    const beforeGoals = result.current.caderno.state.goals.length;

    act(() => {
      result.current.vm.changeMode("planning");
    });

    act(() => {
      result.current.vm.insertMark({ kind: "nota", tone: "work" });
    });

    const createdId = result.current.vm.cardItems.find((i) => i.sticky)?.id;
    expect(createdId).toBeDefined();

    act(() => {
      result.current.vm.setSelectedIds([createdId!]);
    });

    act(() => {
      result.current.vm.runCommand("promote-task");
      result.current.vm.runCommand("promote-goal");
    });

    expect(result.current.caderno.state.tasks).toHaveLength(beforeTasks + 1);
    expect(result.current.caderno.state.goals).toHaveLength(beforeGoals + 1);

    const key = `lib:${result.current.documentItem.id}->lib:${createdId}`;
    act(() => {
      result.current.vm.updateLinkMeta(key, { label: "Depende de", style: "solid" });
    });

    expect(result.current.vm.boardLayout.linkMeta?.[key]).toEqual({
      label: "Depende de",
      style: "solid",
    });
  });
});
