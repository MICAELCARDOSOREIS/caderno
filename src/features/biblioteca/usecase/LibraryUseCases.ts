import { purgeableLibraryFileIds, purgeableLibraryItemIds } from "@/shared/lib/library-trash";
import { DataSourceError, ValidationError } from "@/shared/model/errors/DomainErrors";
import type { LibraryItem, ReviewCard } from "@/shared/types/domain";
import { STUDY_MODES } from "../model/boardConstants";
import type { ILibraryDataSource } from "../model/ILibraryDataSource";
import type {
  AddLibraryItemInput,
  LibraryFileUsage,
  LibraryFilter,
  StudyMode,
} from "../model/libraryTypes";
import {
  catalog,
  docxText,
  duplicate,
  excerpts,
  grade,
  gradeDifficulty,
  matches,
  parseCards,
  pdfDocument,
  type ReviewDifficulty,
} from "./libraryCatalog";

export interface CatalogFilterInput {
  all: LibraryItem[];
  section: string;
  collection: string;
  tag: string;
  searchQuery: string;
  activeFilter: LibraryFilter;
  order: string;
}

export interface CatalogProjection {
  active: LibraryItem[];
  roots: Map<string, LibraryItem>;
  allRoots: Map<string, LibraryItem>;
  children: Map<string, LibraryItem[]>;
  allChildren: Map<string, LibraryItem[]>;
  filteredItems: LibraryItem[];
  counts: Record<LibraryFilter, number>;
  collections: string[];
  tags: string[];
  reading: LibraryItem[];
  purgeableItems: LibraryItem[];
  purgeableFileIds: string[];
}

export interface PreparedCatalogImport {
  freshRoots: Omit<LibraryItem, "id" | "addedLabel">[];
  freshChildren: (Omit<LibraryItem, "id" | "addedLabel"> & { originalBoardId: string })[];
  rootIdMap: Array<{ oldId?: string; item: Omit<LibraryItem, "id" | "addedLabel"> }>;
  importedCount: number;
  skippedDuplicates: number;
}

export interface ILibraryUseCases {
  projectCatalog(input: CatalogFilterInput): CatalogProjection;
  getFileUsage(signal?: AbortSignal): Promise<LibraryFileUsage>;
  processAndUploadAttachment(file: File, accountEmail: string): Promise<Partial<LibraryItem>>;
  validateNewItem(
    input: AddLibraryItemInput,
    existingLibrary: LibraryItem[],
  ): {
    isDuplicate: boolean;
    draft: Omit<LibraryItem, "id" | "addedLabel">;
  };
  prepareCatalogImport(
    rawText: string,
    fileSize: number,
    existingLibrary: LibraryItem[],
    fullStateWithoutLibrary: Record<string, unknown>,
  ): {
    rootItems: Array<{ oldId?: string; item: Omit<LibraryItem, "id" | "addedLabel"> }>;
    childItems: Array<{ oldBoardId: string; item: Omit<LibraryItem, "id" | "addedLabel"> }>;
    importedCount: number;
    skippedDuplicates: number;
  };
  runStudyAi(params: {
    mode: StudyMode;
    query: string;
    lastRequest: string;
    previousResult: string;
    sources: LibraryItem[];
    model: string;
  }): Promise<{ request: string; content: string }>;
  buildStudyExcerpts(items: LibraryItem[], query: string): string;
  parseReviewCards(text: string): { question: string; answer: string }[];
  gradeReviewCard(card: ReviewCard, correct: boolean, today: string): ReviewCard;
  gradeReviewByDifficulty(card: ReviewCard, rating: ReviewDifficulty, today: string): ReviewCard;
}

export class LibraryUseCases implements ILibraryUseCases {
  constructor(private readonly dataSource: ILibraryDataSource) {}

  projectCatalog(input: CatalogFilterInput): CatalogProjection {
    const { all, section, collection, tag, searchQuery, activeFilter, order } = input;
    const trash = section === "Lixeira";

    const active = all.filter((i) => !i.archived && !i.trashed);
    const roots = new Map(active.filter((item) => !item.boardId).map((item) => [item.id, item]));
    const allRoots = new Map(all.filter((item) => !item.boardId).map((item) => [item.id, item]));

    const children = new Map<string, LibraryItem[]>();
    const allChildren = new Map<string, LibraryItem[]>();
    for (const item of all) {
      if (!item.boardId) continue;
      const allGroup = allChildren.get(item.boardId) ?? [];
      allGroup.push(item);
      allChildren.set(item.boardId, allGroup);
      if (item.archived || item.trashed || !roots.has(item.boardId)) continue;
      const group = children.get(item.boardId) ?? [];
      group.push(item);
      children.set(item.boardId, group);
    }

    const purgeableItemIds = purgeableLibraryItemIds(all);
    const purgeableItems = all.filter((item) => purgeableItemIds.has(item.id));
    const purgeableFileIds = [...purgeableLibraryFileIds(all)];

    const library = all
      .filter((i) => {
        const parent = i.boardId ? allRoots.get(i.boardId) : undefined;
        if (trash) return i.trashed && !parent?.trashed;
        if (i.trashed) return false;
        if (parent?.archived || parent?.trashed) return false;
        if (section === "Arquivados") return i.archived;
        if (i.archived) return false;
        if (
          section === "Ativos" &&
          !searchQuery.trim() &&
          !collection &&
          !tag &&
          i.boardId &&
          roots.has(i.boardId)
        ) {
          return false;
        }
        if (section === "Favoritos") return i.favorite;
        if (section === "Recentes") return i.accessed;
        return section === "Ativos" || section === i.reading;
      })
      .filter(
        (i) =>
          (!collection ||
            i.collection === collection ||
            i.collection?.startsWith(collection + "/")) &&
          (!tag || i.tags?.includes(tag)) &&
          matches(i, searchQuery),
      );

    const counts: Record<LibraryFilter, number> = {
      Todos: library.length, Quadros: 0, Arquivos: 0, Livros: 0, Links: 0, Favoritos: 0,
    };
    const filteredItems = library
      .filter(item => {
        const group = item.type === "Link" ? "Links" : item.type === "Livro" ? "Livros"
          : item.isBoard || item.studio || (!item.fileId && item.content === undefined && !item.url)
            ? "Quadros" : "Arquivos";
        counts[group]++;
        if (item.favorite) counts.Favoritos++;
        return activeFilter === "Todos" || activeFilter === group ||
          (activeFilter === "Favoritos" && item.favorite);
      })
      .sort((a, b) => {
        if (section === "Recentes" || order === "Último acesso") {
          return (b.accessed || 0) - (a.accessed || 0);
        }
        return (
          Number(!!b.pinned) - Number(!!a.pinned) ||
          (order === "Última edição" ? (b.editedAt ?? 0) - (a.editedAt ?? 0) : 0) ||
          (order === "Título" ? a.title.localeCompare(b.title, "pt-BR") : 0)
        );
      });

    const collections = [
      ...new Set(
        all
          .flatMap(
            (i) =>
              i.collection
                ?.split("/")
                .map((_, n, parts) => parts.slice(0, n + 1).join("/")) ?? [],
          )
          .filter(Boolean),
      ),
    ];

    const tags = [...new Set(all.flatMap((i) => i.tags ?? []))];

    const reading = active
      .filter((i) => i.reading === "Lendo")
      .sort((a, b) => (b.accessed || 0) - (a.accessed || 0));

    return {
      active,
      roots,
      allRoots,
      children,
      allChildren,
      filteredItems,
      counts,
      collections,
      tags,
      reading,
      purgeableItems,
      purgeableFileIds,
    };
  }

  async getFileUsage(signal?: AbortSignal): Promise<LibraryFileUsage> {
    return this.dataSource.getFileUsage(signal);
  }

  async processAndUploadAttachment(
    file: File,
    accountEmail: string,
  ): Promise<Partial<LibraryItem>> {
    if (file.size > 15 * 1024 ** 2 || !file.size) {
      throw new ValidationError("Escolha um arquivo não vazio de até 15 MB.");
    }

    let content = "";
    let pages: number | undefined;
    let truncated = false;
    const limit = 60000;

    if (/\.pdf$/i.test(file.name)) {
      const doc = await pdfDocument(await file.arrayBuffer());
      try {
        pages = doc.numPages;
        for (let n = 1; n <= pages; n++) {
          if (content.length >= limit || n > 200) {
            truncated = true;
            break;
          }
          const page = await doc.getPage(n);
          const text = await page.getTextContent();
          content +=
            "\n[p. " +
            n +
            "] " +
            text.items.map((i) => ("str" in i ? i.str : "")).join(" ");
          page.cleanup();
        }
      } finally {
        await doc.destroy();
      }
    } else if (/\.docx$/i.test(file.name)) {
      content = await docxText(await file.arrayBuffer());
    } else if (/\.(md|txt|markdown)$/i.test(file.name)) {
      content = await file.text();
    } else {
      throw new ValidationError("Use PDF, DOCX, Markdown ou TXT.");
    }

    const { id: fileId } = await this.dataSource.uploadFile(file, accountEmail);
    return {
      fileName: file.name,
      fileId,
      content: content.slice(0, limit),
      pages,
      truncated: truncated || content.length > limit,
    };
  }

  validateNewItem(input: AddLibraryItemInput, existingLibrary: LibraryItem[]) {
    const trimmedUrl = input.url.trim();
    let address: URL | undefined;
    if (trimmedUrl || input.type === "Link") {
      try {
        address = new URL(trimmedUrl);
      } catch {
        throw new ValidationError("Cole um endereço completo, como https://exemplo.com.");
      }
      if (!/^https?:\/\//i.test(trimmedUrl)) {
        throw new ValidationError("Use um endereço que comece com https:// ou http://.");
      }
    }
    const trimmedTitle = input.title.trim() || (input.type === "Link" ? address?.hostname : "");
    if (!trimmedTitle) {
      throw new ValidationError("Informe um título para o material.");
    }
    const trimmedSubtitle = input.subtitle.trim() || "Material salvo na biblioteca";

    const collection = input.collection.trim();
    const tags = input.tagsRaw
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);

    const isDuplicate = existingLibrary.some((i) =>
      duplicate(i, { title: trimmedTitle, url: trimmedUrl }),
    );

    return {
      isDuplicate,
      draft: {
        collection,
        tags,
        type: input.type,
        title: trimmedTitle,
        subtitle: trimmedSubtitle,
        ...(trimmedUrl ? { url: trimmedUrl } : {}),
        ...(input.spaceId ? { spaceId: input.spaceId } : {}),
      },
    };
  }

  prepareCatalogImport(
    rawText: string,
    fileSize: number,
    existingLibrary: LibraryItem[],
    fullStateWithoutLibrary: Record<string, unknown>,
  ) {
    if (fileSize > 4000000) {
      throw new ValidationError("Use um catálogo JSON válido de até 4 MB.");
    }

    let entries: ReturnType<typeof catalog.parse>;
    try {
      entries = catalog.parse(JSON.parse(rawText));
    } catch {
      throw new ValidationError("Use um catálogo JSON válido de até 4 MB.");
    }

    const existing = [...existingLibrary];
    const fresh = entries.filter((i) => {
      if (existing.some((j) => duplicate(i, j))) return false;
      existing.push({ ...i, id: "", addedLabel: "" });
      return true;
    });

    const approxSize =
      new Blob([JSON.stringify({ ...fullStateWithoutLibrary, library: existing })]).size +
      fresh.length * 80;
    if (approxSize > 4800000) {
      throw new ValidationError("Catálogo excede o espaço disponível.");
    }

    const rootItems: Array<{ oldId?: string; item: Omit<LibraryItem, "id" | "addedLabel"> }> = [];
    const childItems: Array<{ oldBoardId: string; item: Omit<LibraryItem, "id" | "addedLabel"> }> =
      [];

    for (const entry of [...fresh].reverse()) {
      if (!entry.boardId) {
        const { id, ...item } = entry;
        rootItems.push({ oldId: id, item });
      }
    }

    for (const entry of fresh) {
      if (entry.boardId) {
        const { id: _ignoredId, boardId, ...item } = entry;
        void _ignoredId;
        childItems.push({ oldBoardId: boardId, item });
      }
    }

    return {
      rootItems,
      childItems,
      importedCount: fresh.length,
      skippedDuplicates: entries.length - fresh.length,
    };
  }

  buildStudyExcerpts(items: LibraryItem[], query: string): string {
    return excerpts(items, query);
  }

  async runStudyAi(params: {
    mode: StudyMode;
    query: string;
    lastRequest: string;
    previousResult: string;
    sources: LibraryItem[];
    model: string;
  }): Promise<{ request: string; content: string }> {
    const request = STUDY_MODES[params.mode] + " " + params.query;
    const preview = excerpts(params.sources, params.query);
    const data = await this.dataSource.askAi(
      [
        {
          role: "user",
          content:
            request +
            "\nContexto anterior: " +
            params.lastRequest.slice(0, 900) +
            " " +
            params.previousResult.slice(0, 3000) +
            "\nFontes:\n" +
            preview,
        },
      ],
      { model: params.model },
    );

    if (data.local || !data.content) {
      throw new DataSourceError(
        "Configure um provedor de IA no Chat para consultar os materiais.",
      );
    }

    return { request, content: data.content };
  }

  parseReviewCards(text: string): { question: string; answer: string }[] {
    return parseCards(text);
  }

  gradeReviewCard(card: ReviewCard, correct: boolean, today: string): ReviewCard {
    return grade(card, correct, today);
  }

  gradeReviewByDifficulty(
    card: ReviewCard,
    rating: ReviewDifficulty,
    today: string,
  ): ReviewCard {
    return gradeDifficulty(card, rating, today);
  }
}
