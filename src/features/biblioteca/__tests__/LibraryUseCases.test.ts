import { DataSourceError, ValidationError } from "@/shared/model/errors/DomainErrors";
import type { LibraryItem } from "@/shared/types/domain";
import { MemoryLibraryDataSource } from "../infra/MemoryLibraryDataSource";
import { BoardUseCases } from "../usecase/BoardUseCases";
import { LibraryUseCases } from "../usecase/LibraryUseCases";
import { ReaderUseCases } from "../usecase/ReaderUseCases";

const baseItems: LibraryItem[] = [
  {
    id: "root-1",
    title: "Arquitetura Limpa",
    subtitle: "Robert Martin",
    addedLabel: "10 dez",
    type: "Livro",
    collection: "Engenharia/Software",
    tags: ["arquitetura"],
    reading: "Lendo",
    page: 50,
    pages: 200,
    accessed: 2000,
  },
  {
    id: "child-1",
    boardId: "root-1",
    title: "Nota do quadro",
    subtitle: "Nota do quadro",
    addedLabel: "10 dez",
    type: "Documento",
    sticky: true,
    content: "Resumo de camadas",
  },
  {
    id: "root-2",
    title: "Item arquivado",
    subtitle: "Antigo",
    addedLabel: "01 dez",
    type: "Documento",
    archived: true,
  },
];

describe("LibraryUseCases, BoardUseCases e ReaderUseCases", () => {
  it("projeta catálogo respeitando filtros, busca, coleções e filhos de quadros", () => {
    const uc = new LibraryUseCases(new MemoryLibraryDataSource());
    const activeOnly = uc.projectCatalog({
      all: baseItems,
      section: "Ativos",
      collection: "",
      tag: "",
      searchQuery: "",
      activeFilter: "Todos",
      order: "Adicionados",
    });

    expect(activeOnly.filteredItems.map((i) => i.id)).toEqual(["root-1"]);
    expect(activeOnly.collections).toEqual(["Engenharia", "Engenharia/Software"]);
    expect(activeOnly.tags).toEqual(["arquitetura"]);

    const searchingChild = uc.projectCatalog({
      all: baseItems,
      section: "Ativos",
      collection: "",
      tag: "",
      searchQuery: "camadas",
      activeFilter: "Todos",
      order: "Adicionados",
    });
    expect(searchingChild.filteredItems.map((i) => i.id)).toEqual(["child-1"]);
  });

  it("valida novo item, detecta duplicidade e rejeita anexo inválido ou vazio", async () => {
    const uc = new LibraryUseCases(new MemoryLibraryDataSource());

    expect(() =>
      uc.validateNewItem(
        {
          type: "Documento",
          title: "   ",
          subtitle: "",
          url: "",
          collection: "",
          tagsRaw: "",
          spaceId: "",
        },
        baseItems,
      ),
    ).toThrow(ValidationError);

    expect(() =>
      uc.validateNewItem(
        {
          type: "Link",
          title: "Inválido",
          subtitle: "",
          url: "ftp://exemplo.com",
          collection: "",
          tagsRaw: "",
          spaceId: "",
        },
        baseItems,
      ),
    ).toThrow(ValidationError);

    const dupCheck = uc.validateNewItem(
      {
        type: "Livro",
        title: "arquitetura limpa",
        subtitle: "",
        url: "",
        collection: "Estudos",
        tagsRaw: "clean, ddd",
        spaceId: "",
      },
      baseItems,
    );
    expect(dupCheck.isDuplicate).toBe(true);
    expect(dupCheck.draft.tags).toEqual(["clean", "ddd"]);

    const txtFile = new File(["Conteúdo markdown"], "nota.md", { type: "text/markdown" });
    Object.defineProperty(txtFile, "text", { value: async () => "Conteúdo markdown" });
    const uploaded = await uc.processAndUploadAttachment(txtFile, "user@caderno.app");
    expect(uploaded.fileName).toBe("nota.md");
    expect(uploaded.content).toBe("Conteúdo markdown");
    expect(uploaded.fileId).toBeTruthy();

    const invalidFile = new File(["abc"], "imagem.png", { type: "image/png" });
    await expect(uc.processAndUploadAttachment(invalidFile, "user@caderno.app")).rejects.toThrow(
      ValidationError,
    );
  });

  it("executa estudo com IA usando MemoryLibraryDataSource e falha se resposta vier vazia", async () => {
    const ds = new MemoryLibraryDataSource({ aiReply: "1. Conceito principal" });
    const uc = new LibraryUseCases(ds);

    const studyResult = await uc.runStudyAi({
      mode: "Resumir",
      query: "arquitetura",
      lastRequest: "",
      previousResult: "",
      sources: [baseItems[0]],
      model: "custom:1",
    });
    expect(studyResult.content).toBe("1. Conceito principal");

    const emptyDs = new MemoryLibraryDataSource({ aiReply: "" });
    const emptyUc = new LibraryUseCases(emptyDs);
    await expect(
      emptyUc.runStudyAi({
        mode: "Resumir",
        query: "arquitetura",
        lastRequest: "",
        previousResult: "",
        sources: [baseItems[0]],
        model: "custom:1",
      }),
    ).rejects.toThrow(DataSourceError);
  });

  it("gera resultados locais, aplica fallback externo e prepara clusters no BoardUseCases", async () => {
    class FailingAskAiDataSource extends MemoryLibraryDataSource {
      async askAi(): Promise<never> {
        throw new DataSourceError("Offline");
      }
    }
    const failingDs = new FailingAskAiDataSource();
    const boardUc = new BoardUseCases(failingDs);

    const localSummary = boardUc.buildLocalAiResult(
      "summary",
      "",
      [baseItems[0]],
      "Quadro Teste",
    );
    expect(localSummary.kind).toBe("summary");

    const fallback = await boardUc.runExternalAi(
      "mindmap",
      "Domínio, Infra",
      [],
      "Quadro Teste",
      { model: "custom:1", instruction: "Gere mapa", key: "k" },
    );
    expect(fallback.usedFallback).toBe(true);
    expect(fallback.result.kind).toBe("mindmap");

    const cluster = boardUc.buildClusterDrafts(
      [{ title: "Grupo 1", itemIds: ["child-1"] }],
      "root-1",
      { x: 100, y: 100 },
      baseItems,
    );
    expect(cluster.frames).toHaveLength(1);
    expect(cluster.frames[0].members).toHaveLength(1);
  });

  it("carrega texto remoto e extrai sumário no ReaderUseCases", async () => {
    const ds = new MemoryLibraryDataSource({
      files: { "file-1": "# Título\n\n## Seção\n\nTexto" },
      aiReply: "Resumo gerado",
    });
    const readerUc = new ReaderUseCases(ds);

    const loaded = await readerUc.loadContent({
      id: "doc-remoto",
      title: "Remoto",
      subtitle: "",
      addedLabel: "",
      type: "Documento",
      fileId: "file-1",
      fileName: "notas.md",
      truncated: true,
    });
    expect(loaded).toBe("# Título\n\n## Seção\n\nTexto");
    expect(readerUc.extractOutline(String(loaded))).toHaveLength(2);

    const aiReply = await readerUc.runAiInstruction({
      title: "Remoto",
      content: String(loaded),
      selectedText: "",
      instruction: "Resumir",
      model: "custom:1",
    });
    expect(aiReply).toBe("Resumo gerado");
  });
});
