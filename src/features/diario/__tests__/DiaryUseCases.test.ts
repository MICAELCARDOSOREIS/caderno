import type { IHttpClient } from "@/shared/infra/http/httpClient";
import {
  AuthError,
  DataSourceError,
  QuotaExceededError,
  ValidationError,
} from "@/shared/model/errors/DomainErrors";
import {
  MAX_EXTRA_SHEETS_PER_DAY,
  MAX_JOURNALS,
  MAX_STICKERS_PER_SHEET,
  type ImageArt,
  type Journal,
} from "@/shared/types/diary";
import { HttpDiaryStickersDataSource } from "../infra/HttpDiaryStickersDataSource";
import { MemoryDiaryStickersDataSource } from "../infra/MemoryDiaryStickersDataSource";
import { DiaryUseCases } from "../usecase/DiaryUseCases";

const SAMPLE_ID = "a".repeat(64);
const SAMPLE_IMAGE_ART: ImageArt = {
  kind: "image",
  id: SAMPLE_ID,
  label: "Estrela",
  style: "die-cut",
};

function createFakeHttpClient(overrides: Partial<IHttpClient> = {}): IHttpClient {
  return {
    request: jest.fn(),
    get: jest.fn(),
    post: jest.fn(),
    put: jest.fn(),
    patch: jest.fn(),
    delete: jest.fn(),
    ...overrides,
  };
}

describe("DiaryUseCases & DataSources", () => {
  it("lista e remove figurinhas no MemoryDiaryStickersDataSource e valida id na exclusão", async () => {
    const ds = new MemoryDiaryStickersDataSource([SAMPLE_IMAGE_ART]);
    const useCases = new DiaryUseCases(ds);

    expect(await useCases.listSavedStickers()).toEqual([SAMPLE_IMAGE_ART]);

    await expect(useCases.deleteSavedSticker("   ")).rejects.toThrow(ValidationError);

    await useCases.deleteSavedSticker(SAMPLE_ID);
    expect(await useCases.listSavedStickers()).toEqual([]);
  });

  it("traduz falhas HTTP no HttpDiaryStickersDataSource e trata 404 como remoção idempotente", async () => {
    const get = jest
      .fn()
      .mockResolvedValueOnce({ stickers: [SAMPLE_IMAGE_ART, { invalid: true }] })
      .mockRejectedValueOnce(new AuthError("Não autorizado"));

    const del = jest
      .fn()
      .mockRejectedValueOnce(new DataSourceError("Não encontrado", "HTTP_DATASOURCE_ERROR", 404))
      .mockRejectedValueOnce(new Error("boom"));

    const ds = new HttpDiaryStickersDataSource(createFakeHttpClient({ get, delete: del }));

    expect(await ds.listStickers()).toEqual([SAMPLE_IMAGE_ART]);
    await expect(ds.listStickers()).rejects.toThrow(AuthError);

    await expect(ds.deleteSticker(SAMPLE_ID)).resolves.toBeUndefined();
    await expect(ds.deleteSticker(SAMPLE_ID)).rejects.toThrow(DataSourceError);
  });

  it("valida nomes duplicados, vazios, longos e limite máximo de volumes", () => {
    const useCases = new DiaryUseCases(new MemoryDiaryStickersDataSource());
    const journals: Journal[] = [
      { id: "j-1", name: "Viagens", entries: {} },
    ];

    expect(() => useCases.validateJournalName("   ", journals, "principal", "new")).toThrow(
      ValidationError,
    );
    expect(() =>
      useCases.validateJournalName("x".repeat(37), journals, "principal", "new"),
    ).toThrow(ValidationError);
    expect(() =>
      useCases.validateJournalName("meu diário", journals, "principal", "new"),
    ).toThrow(ValidationError);
    expect(() =>
      useCases.validateJournalName("viagens", journals, "principal", "new"),
    ).toThrow(ValidationError);

    expect(useCases.validateJournalName("  Viagens  ", journals, "j-1", "rename")).toBe("Viagens");

    const fullList: Journal[] = Array.from({ length: MAX_JOURNALS }, (_, i) => ({
      id: `j-${i}`,
      name: `Diário ${i}`,
      entries: {},
    }));
    expect(useCases.canCreateJournal(fullList)).toBe(false);
    expect(() => useCases.assertCanCreateJournal(fullList)).toThrow(QuotaExceededError);
  });

  it("orquestra rascunho de folha, navegação para nova folha, exclusão e validação de limites", () => {
    const useCases = new DiaryUseCases(new MemoryDiaryStickersDataSource());

    expect(useCases.buildPersistedEntry([{ title: "", text: "" }], 0, { title: "  ", text: "" })).toBeNull();
    expect(
      useCases.buildPersistedEntry([{ title: "", text: "" }], 0, { title: "Dia", text: "Bom" }),
    ).toEqual({ title: "Dia", text: "Bom" });

    expect(() =>
      useCases.validateSheetDraft({ title: "a".repeat(101), text: "" }),
    ).toThrow(ValidationError);

    const nav = useCases.prepareSheetNavigation(
      [{ title: "Folha 1", text: "Texto" }],
      0,
      { title: "Folha 1", text: "Texto editado" },
      1,
      { title: "Folha 1", text: "Texto" },
    );
    expect(nav.nextIndex).toBe(1);
    expect(nav.nextPages).toHaveLength(2);
    expect(nav.entryToPersist).toEqual({
      title: "Folha 1",
      text: "Texto editado",
      more: [{ title: "", text: "" }],
    });

    const maxPages = Array.from({ length: MAX_EXTRA_SHEETS_PER_DAY + 1 }, () => ({
      title: "",
      text: "",
    }));
    expect(() =>
      useCases.prepareSheetNavigation(maxPages, 0, { title: "", text: "" }, maxPages.length),
    ).toThrow(QuotaExceededError);

    const removed = useCases.computeSheetRemoval(
      [
        { title: "1", text: "A" },
        { title: "2", text: "B" },
      ],
      1,
    );
    expect(removed).toEqual({
      nextIndex: 0,
      nextSheet: { title: "1", text: "A" },
    });
  });

  it("posiciona, limita, conta uso e deduplica figurinhas", () => {
    const useCases = new DiaryUseCases(new MemoryDiaryStickersDataSource());

    const added = useCases.addStickerToSheet([], 0, { cols: 2, bookWidth: 600, bookHeight: 400 });
    expect(added).toHaveLength(1);

    const updated = useCases.updateStickerInSheet(added, 0, { x: 120, size: 80, angle: 195 });
    expect(updated[0].size).toBe(55);
    expect(updated[0].x).toBeLessThanOrEqual(100);
    expect(useCases.normalizeAngle(195)).toBe(-165);
    expect(useCases.removeStickerFromSheet(updated, 0)).toBeUndefined();

    const fullStickers = Array.from({ length: MAX_STICKERS_PER_SHEET }, () => added[0]);
    expect(() => useCases.addStickerToSheet(fullStickers, 0)).toThrow(QuotaExceededError);

    const usage = useCases.countStickerUsage(
      { "2026-12-14": { title: "", text: "", stickers: [{ art: SAMPLE_IMAGE_ART, x: 10, y: 10, size: 30, angle: 0 }] } },
      [{ id: "j-1", name: "Extra", entries: { "2026-12-15": { title: "", text: "", stickers: [{ art: SAMPLE_IMAGE_ART, x: 10, y: 10, size: 30, angle: 0 }] } } }],
      SAMPLE_ID,
    );
    expect(usage).toBe(2);

    const sol = { label: "Sol", paths: [{ d: "M0 0 L10 10", fill: "#FFAA55" }] };
    const available = useCases.collectAvailableGeneratedArt({
      savedGallery: [SAMPLE_IMAGE_ART],
      galleryLoaded: true,
      deletedIds: [],
      conversations: [
        {
          messages: [
            { art: sol },
            { art: sol },
            { art: SAMPLE_IMAGE_ART },
            {
              art: {
                kind: "image",
                id: "b".repeat(64),
                label: "Órfã",
              },
            },
          ],
        },
      ],
    });
    expect(available).toHaveLength(2);
  });

  it("gera resumo do volume, mural anual, busca sem acentos, deep link e markdown", () => {
    const useCases = new DiaryUseCases(new MemoryDiaryStickersDataSource());

    const summary = useCases.buildVolumeSummary({
      diary: {
        "2026-12-10": { title: "Café da manhã", text: "Férias tranquilas na serra" },
        "2026-12-15": { title: "Hoje", text: "Duas palavras" },
      },
      today: "2026-12-15",
      search: "ferias",
      userName: "Micael Reis",
      volumeName: "Caderno de Viagens",
    });

    expect(summary.initials).toBe("MR");
    expect(summary.volumeTitle).toBe("Caderno de Viagens");
    expect(summary.writtenDates).toEqual(["2026-12-15", "2026-12-10"]);
    expect(summary.matches).toHaveLength(1);
    expect(summary.matches[0].key).toBe("2026-12-10");
    expect(summary.words).toBe(6);
    expect(summary.days35).toHaveLength(35);
    expect(summary.writtenInWindow).toBe(2);
    expect(summary.yearWall.writtenDays).toBe(2);

    const deepLink = useCases.resolveDeepLink({
      paramJournal: "principal",
      paramDate: "2026-12-10",
      paramSheet: "1",
      journals: [],
      today: "2026-12-15",
    });
    expect(deepLink).toEqual({
      ready: true,
      journalId: "principal",
      deepLink: { date: "2026-12-10", sheet: 1 },
    });

    expect(useCases.buildDiaryMarkdown("Viagens", {
      "2026-12-10": { title: "Dia", text: "Nota" },
    })).toContain("# Viagens");

    const weeklySummary = useCases.buildWeeklyReviewSummary({
      todayISO: "2026-12-15",
      tasks: [
        {
          id: "t1",
          title: "Estudar MVVM",
          subtitle: "",
          category: "work",
          date: "2026-12-14",
          time: "09:00",
          completed: true,
        },
      ],
      habits: [
        {
          id: "h1",
          title: "Leitura",
          description: "",
          frequency: "Diário",
          completedToday: true,
        },
      ],
      goals: [
        {
          id: "g1",
          title: "Projeto X",
          description: "",
          badgeLabel: "Projeto",
          role: "work",
          current: 2,
          target: 5,
          unitLabel: "etapas",
        },
      ],
      focusSessions: [{ id: "f1", date: "2026-12-15", minutes: 50, label: "Foco" }],
    });
    expect(weeklySummary).toContain("Tarefas concluídas na semana: 1/1");
    expect(weeklySummary).toContain("Minutos de foco acumulados: 50 min");
    expect(weeklySummary).toContain("Projeto X: 2/5 etapas");
  });
});
