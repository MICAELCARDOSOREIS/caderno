import { ValidationError } from "@/shared/model/errors/DomainErrors";
import type { IdeaItem, TaskCategory } from "@/shared/types/domain";
import type { IIdeasDataSource } from "../model/IIdeasDataSource";
import type {
  CreateIdeaInput,
  IdeaSearchOptions,
  IdeaSectionedResult,
  MarkdownImportInput,
  PreparedIdeaInput,
  PromoteIdeaToGoalInput,
  PromoteIdeaToTaskInput,
  PromotedGoalInput,
  PromotedTaskInput,
  UpdateIdeaInput,
} from "../model/IdeaTypes";
import type { IIdeasUseCases } from "./IIdeasUseCases";

const MAX_TAGS_PER_IDEA = 10;
const MAX_TAG_LENGTH = 30;
const MAX_MARKDOWN_TITLE_LENGTH = 120;
const MAX_MARKDOWN_CONTENT_LENGTH = 2000;
const MIN_GOAL_TARGET = 1;
const MAX_GOAL_TARGET = 50;

function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function assertValidCategory(category: TaskCategory): void {
  if (category !== "work" && category !== "personal") {
    throw new ValidationError("Categoria da ideia inválida.");
  }
}

/**
 * Implementação pura dos casos de uso da feature Ideias.
 * Zero dependências de React, Next.js ou transporte HTTP.
 */
export class IdeasUseCases implements IIdeasUseCases {
  constructor(private readonly ideasDataSource: IIdeasDataSource) {}

  validateTags(tags: string[]): string[] {
    const normalized: string[] = [];
    const seen = new Set<string>();

    for (const rawTag of tags) {
      const cleaned = rawTag.trim().replace(/^#+/, "").toLowerCase();
      if (!cleaned) {
        throw new ValidationError("Tags não podem ficar vazias.");
      }
      if (cleaned.length > MAX_TAG_LENGTH) {
        throw new ValidationError(
          `Cada tag deve ter no máximo ${MAX_TAG_LENGTH} caracteres.`,
        );
      }
      if (!/^[\p{L}\p{N}_-]+$/u.test(cleaned)) {
        throw new ValidationError(
          "Tags devem conter apenas letras, números, hífens ou sublinhados.",
        );
      }
      if (!seen.has(cleaned)) {
        seen.add(cleaned);
        normalized.push(cleaned);
      }
    }

    if (normalized.length > MAX_TAGS_PER_IDEA) {
      throw new ValidationError(
        `Limite máximo de ${MAX_TAGS_PER_IDEA} tags por ideia excedido.`,
      );
    }

    return normalized;
  }

  prepareCreateIdea(input: CreateIdeaInput): PreparedIdeaInput {
    const trimmedTitle = input.title.trim();
    if (!trimmedTitle) {
      throw new ValidationError("Informe um título para a ideia.");
    }

    assertValidCategory(input.category);

    if (input.tags !== undefined) {
      this.validateTags(input.tags);
    }

    const spaceId = input.spaceId?.trim();

    return {
      title: trimmedTitle,
      content: input.content.trim(),
      category: input.category,
      pinned: Boolean(input.pinned),
      draft: Boolean(input.draft),
      ...(spaceId ? { spaceId } : {}),
    };
  }

  prepareUpdateIdea(input: UpdateIdeaInput): Partial<Omit<IdeaItem, "id">> {
    const patch: Partial<Omit<IdeaItem, "id">> = {};

    if (input.title !== undefined) {
      const trimmedTitle = input.title.trim();
      if (!trimmedTitle) {
        throw new ValidationError("Informe um título para a ideia.");
      }
      patch.title = trimmedTitle;
    }

    if (input.content !== undefined) {
      patch.content = input.content.trim();
    }

    if (input.category !== undefined) {
      assertValidCategory(input.category);
      patch.category = input.category;
    }

    if (input.pinned !== undefined) {
      patch.pinned = input.pinned;
    }

    if (input.draft !== undefined) {
      patch.draft = input.draft;
    }

    if (input.spaceId !== undefined) {
      const trimmedSpace = input.spaceId.trim();
      patch.spaceId = trimmedSpace || undefined;
    }

    if (input.tags !== undefined) {
      this.validateTags(input.tags);
    }

    return patch;
  }

  prepareMarkdownImport(input: MarkdownImportInput): PreparedIdeaInput {
    const lines = input.rawText.split(/\r?\n/);
    const headingIdx = lines.findIndex((line) => /^#\s+/.test(line.trim()));

    const title =
      headingIdx >= 0
        ? lines[headingIdx]
            .trim()
            .replace(/^#+\s*/, "")
            .slice(0, MAX_MARKDOWN_TITLE_LENGTH)
        : input.fileName.replace(/\.(md|txt)$/i, "").trim().slice(0, MAX_MARKDOWN_TITLE_LENGTH);

    if (!title) {
      throw new ValidationError(
        "Não foi possível extrair um título válido do arquivo importado.",
      );
    }

    const content = lines
      .filter((_, idx) => idx !== headingIdx)
      .join("\n")
      .trim()
      .slice(0, MAX_MARKDOWN_CONTENT_LENGTH);

    return {
      title,
      content,
      category: "personal",
      pinned: false,
      draft: false,
    };
  }

  filterIdeas(ideas: IdeaItem[], options?: IdeaSearchOptions): IdeaItem[] {
    const filter = options?.filter ?? "all";
    const normalizedQuery = normalizeText(options?.query?.trim() ?? "");
    const sortBy = options?.sortBy ?? "recent";

    const filtered = ideas.filter((idea) => {
      if (filter === "pinned" && !idea.pinned) return false;
      if (filter === "drafts" && !idea.draft) return false;

      if (!normalizedQuery) return true;
      const titleMatch = normalizeText(idea.title).includes(normalizedQuery);
      const contentMatch = normalizeText(idea.content).includes(normalizedQuery);
      return titleMatch || contentMatch;
    });

    if (sortBy === "pinned_first") {
      return [...filtered].sort((a, b) => Number(b.pinned) - Number(a.pinned));
    }

    if (sortBy === "title_asc") {
      return [...filtered].sort((a, b) =>
        a.title.localeCompare(b.title, "pt-BR", { sensitivity: "base" }),
      );
    }

    return filtered;
  }

  groupIdeas(
    ideas: IdeaItem[],
    options?: IdeaSearchOptions,
  ): IdeaSectionedResult {
    const filter = options?.filter ?? "all";
    const filtered = this.filterIdeas(ideas, options);

    const pinned =
      filter === "drafts" ? [] : filtered.filter((idea) => idea.pinned);

    const recent =
      filter === "pinned"
        ? []
        : filter === "drafts"
          ? filtered
          : filtered.filter((idea) => !idea.pinned);

    return { filtered, pinned, recent };
  }

  promoteToTask(input: PromoteIdeaToTaskInput): PromotedTaskInput {
    const title = input.idea.title.trim();
    if (!title) {
      throw new ValidationError(
        "A ideia precisa de um título para ser convertida em tarefa.",
      );
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) {
      throw new ValidationError(
        "Informe uma data válida no formato YYYY-MM-DD.",
      );
    }

    const time = input.time?.trim() || "09:00";
    if (!/^\d{2}:\d{2}$/.test(time)) {
      throw new ValidationError("Informe um horário válido no formato HH:mm.");
    }

    const spaceId = input.idea.spaceId?.trim();

    return {
      title,
      subtitle: input.idea.content.trim().slice(0, 140),
      category: input.idea.category,
      date: input.date,
      time,
      ...(spaceId ? { spaceId } : {}),
    };
  }

  promoteToGoal(input: PromoteIdeaToGoalInput): PromotedGoalInput {
    const title = input.idea.title.trim();
    if (!title) {
      throw new ValidationError(
        "A ideia precisa de um título para ser convertida em meta.",
      );
    }

    const rawTarget = input.target ?? 4;
    const parsedTarget =
      typeof rawTarget === "number"
        ? rawTarget
        : Number.parseInt(String(rawTarget), 10);

    if (
      !Number.isFinite(parsedTarget) ||
      parsedTarget < MIN_GOAL_TARGET ||
      parsedTarget > MAX_GOAL_TARGET
    ) {
      throw new ValidationError(
        `O total de etapas da meta deve estar entre ${MIN_GOAL_TARGET} e ${MAX_GOAL_TARGET}.`,
      );
    }

    const unitLabel = (input.unitLabel ?? "etapas").trim();
    if (!unitLabel) {
      throw new ValidationError("Informe uma unidade válida para a meta.");
    }

    const isWork = input.idea.category === "work";
    const spaceId = input.idea.spaceId?.trim();

    return {
      title,
      description: input.idea.content.trim().slice(0, 200),
      badgeLabel: isWork ? "Projeto" : "Leitura",
      role: isWork ? "work" : "personal",
      current: 0,
      target: Math.trunc(parsedTarget),
      unitLabel,
      ...(spaceId ? { spaceId } : {}),
    };
  }

  async listIdeas(): Promise<IdeaItem[]> {
    return this.ideasDataSource.listIdeas();
  }

  async createIdea(input: CreateIdeaInput): Promise<IdeaItem> {
    const payload = this.prepareCreateIdea(input);
    return this.ideasDataSource.createIdea(payload);
  }

  async updateIdea(ideaId: string, input: UpdateIdeaInput): Promise<IdeaItem> {
    if (!ideaId.trim()) {
      throw new ValidationError("Identificador da ideia inválido.");
    }
    const patch = this.prepareUpdateIdea(input);
    return this.ideasDataSource.updateIdea(ideaId, patch);
  }

  async togglePinIdea(ideaId: string): Promise<IdeaItem> {
    if (!ideaId.trim()) {
      throw new ValidationError("Identificador da ideia inválido.");
    }
    return this.ideasDataSource.togglePinIdea(ideaId);
  }

  async deleteIdea(ideaId: string): Promise<void> {
    if (!ideaId.trim()) {
      throw new ValidationError("Identificador da ideia inválido.");
    }
    return this.ideasDataSource.deleteIdea(ideaId);
  }
}
