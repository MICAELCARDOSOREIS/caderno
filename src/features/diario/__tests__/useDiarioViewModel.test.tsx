import React from "react";
import { act, renderHook } from "@testing-library/react";
import { CadernoProvider } from "@/shared/lib/caderno-store";
import { INITIAL_CADERNO_STATE } from "@/shared/lib/seed";
import { ValidationError } from "@/shared/model/errors/DomainErrors";
import type { ImageArt } from "@/shared/types/diary";
import { MemoryDiaryStickersDataSource } from "../infra/MemoryDiaryStickersDataSource";
import { DiaryUseCases } from "../usecase/DiaryUseCases";
import type { IDiaryUseCases } from "../usecase/IDiaryUseCases";
import { useDiarioViewModel } from "../viewmodel/useDiarioViewModel";
import { useDiaryStickersViewModel } from "../viewmodel/useDiaryStickersViewModel";

function createWrapper(initialState = structuredClone(INITIAL_CADERNO_STATE)) {
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return <CadernoProvider initialState={initialState}>{children}</CadernoProvider>;
  };
}

describe("useDiarioViewModel & useDiaryStickersViewModel", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.history.replaceState(null, "", "/diario");
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("gerencia volumes, escala persistida, navegação e resumo no useDiarioViewModel", () => {
    const useCases = new DiaryUseCases(new MemoryDiaryStickersDataSource());
    const { result } = renderHook(() => useDiarioViewModel(useCases), {
      wrapper: createWrapper(),
    });

    expect(result.current[0].active).toBe("principal");
    expect(result.current[0].scale).toBe(1);
    expect(result.current[0].canShrink).toBe(false);
    expect(result.current[0].canGrow).toBe(true);

    act(() => {
      result.current[1].growScale();
    });
    expect(result.current[0].scale).toBe(1.15);
    expect(window.localStorage.getItem("caderno-diary-scale")).toBe("1.15");

    act(() => {
      result.current[1].resetScale();
    });
    expect(result.current[0].scale).toBe(1);

    let createdId: string | null = null;
    act(() => {
      createdId = result.current[1].createJournal("Estudos");
    });
    expect(createdId).not.toBeNull();
    expect(result.current[0].active).toBe(createdId);
    expect(result.current[0].summary.volumeTitle).toBe("Estudos");

    let renamed = false;
    act(() => {
      renamed = result.current[1].renameJournal(createdId!, "Leituras");
    });
    expect(renamed).toBe(true);
    expect(result.current[0].summary.volumeTitle).toBe("Leituras");

    let duplicateCreated: string | null = "unexpected";
    act(() => {
      duplicateCreated = result.current[1].createJournal("leituras");
    });
    expect(duplicateCreated).toBeNull();
    expect(result.current[0].error).toBe("Já existe um diário com esse nome.");

    act(() => {
      result.current[1].turn(1);
      result.current[1].setFlap(true);
    });
    expect(result.current[0].page).toBe(1);
    expect(result.current[0].flap).toBe(true);

    act(() => {
      result.current[1].removeJournal(createdId!);
    });
    expect(result.current[0].active).toBe("principal");
    expect(result.current[0].journals).toHaveLength(0);
  });

  it("captura DomainError de UseCase injetado no useDiarioViewModel", () => {
    const base = new DiaryUseCases(new MemoryDiaryStickersDataSource());
    const spyUseCases: IDiaryUseCases = {
      listSavedStickers: () => base.listSavedStickers(),
      deleteSavedSticker: (id) => base.deleteSavedSticker(id),
      isDuplicateJournalName: (n, j, a, m) => base.isDuplicateJournalName(n, j, a, m),
      validateJournalName: () => {
        throw new ValidationError("Nome bloqueado pelo fake.");
      },
      canCreateJournal: (j) => base.canCreateJournal(j),
      assertCanCreateJournal: (j) => base.assertCanCreateJournal(j),
      slugifyVolume: (v) => base.slugifyVolume(v),
      buildDiaryMarkdown: (t, e) => base.buildDiaryMarkdown(t, e),
      getSheets: (e) => base.getSheets(e),
      sameSheet: (a, b) => base.sameSheet(a, b),
      countWords: (t) => base.countWords(t),
      buildPersistedEntry: (p, i, d) => base.buildPersistedEntry(p, i, d),
      validateSheetDraft: (d) => base.validateSheetDraft(d),
      prepareSheetNavigation: (p, i, d, t, e) => base.prepareSheetNavigation(p, i, d, t, e),
      computeSheetRemoval: (p, i) => base.computeSheetRemoval(p, i),
      validateCoverStickers: (s) => base.validateCoverStickers(s),
      clampPageIndex: (t, l) => base.clampPageIndex(t, l),
      getNextScale: (c, d) => base.getNextScale(c, d),
      parseSavedScale: (r) => base.parseSavedScale(r),
      resolveDeepLink: (p) => base.resolveDeepLink(p),
      pageLeft: (x, s, side) => base.pageLeft(x, s, side),
      rotationFactor: (deg) => base.rotationFactor(deg),
      normalizeAngle: (v) => base.normalizeAngle(v),
      positionSticker: (item, m) => base.positionSticker(item, m),
      addStickerToSheet: (st, art, m) => base.addStickerToSheet(st, art, m),
      updateStickerInSheet: (st, idx, p, m) => base.updateStickerInSheet(st, idx, p, m),
      removeStickerFromSheet: (st, idx) => base.removeStickerFromSheet(st, idx),
      countStickerUsage: (d, j, id) => base.countStickerUsage(d, j, id),
      collectAvailableGeneratedArt: (p) => base.collectAvailableGeneratedArt(p),
      formatCivilDate: (k) => base.formatCivilDate(k),
      formatWeekday: (k) => base.formatWeekday(k),
      formatMonthYear: (k) => base.formatMonthYear(k),
      buildYearWall: (y, d, t) => base.buildYearWall(y, d, t),
      buildVolumeSummary: (p) => base.buildVolumeSummary(p),
      buildWeeklyReviewSummary: (p) => base.buildWeeklyReviewSummary(p),
    };

    const { result } = renderHook(() => useDiarioViewModel(spyUseCases), {
      wrapper: createWrapper(),
    });

    act(() => {
      result.current[1].createJournal("Qualquer");
    });

    expect(result.current[0].error).toBe("Nome bloqueado pelo fake.");
  });

  it("gerencia rascunho, figurinhas e galeria assíncrona no useDiaryStickersViewModel", async () => {
    const stickerId = "c".repeat(64);
    const savedSticker: ImageArt = {
      kind: "image",
      id: stickerId,
      label: "Lua",
      style: "selo",
    };
    const ds = new MemoryDiaryStickersDataSource([savedSticker]);
    const useCases = new DiaryUseCases(ds);
    const select = jest.fn();

    const { result } = renderHook(
      () =>
        useDiaryStickersViewModel(
          {
            journalId: "principal",
            date: "2026-12-15",
            index: 0,
            select,
            autoLoadInTest: true,
          },
          useCases,
        ),
      { wrapper: createWrapper() },
    );

    act(() => {
      result.current[1].updateTitle("Noite calma");
      result.current[1].updateText("Três palavras escritas");
      result.current[1].addSticker(0);
    });

    expect(result.current[0].dirty).toBe(true);
    expect(result.current[0].wordCount).toBe(3);
    expect(result.current[0].stickers).toHaveLength(1);

    await act(async () => {
      result.current[1].setTrayOpen(true);
    });

    expect(result.current[0].galleryLoaded).toBe(true);
    expect(result.current[0].savedGallery).toEqual([savedSticker]);
    expect(result.current[0].generatedArt).toContainEqual(savedSticker);

    let removed = false;
    await act(async () => {
      removed = await result.current[1].removeStickerFromGallery(savedSticker);
    });

    expect(removed).toBe(true);
    expect(result.current[0].savedGallery).toEqual([]);
  });
});
