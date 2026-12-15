import { DataSourceError } from "@/shared/model/errors/DomainErrors";
import type { IdeaItem } from "@/shared/types/domain";
import type { PreparedIdeaInput } from "../model/IdeaTypes";
import type { IIdeasDataSource } from "../model/IIdeasDataSource";

/**
 * Fonte de dados em memória para ideias.
 * Utilizada em testes unitários isolados de casos de uso sem dependência de rede ou DOM.
 */
export class MemoryIdeasDataSource implements IIdeasDataSource {
  private ideas: IdeaItem[];
  private sequence = 0;

  constructor(initialIdeas: IdeaItem[] = []) {
    this.ideas = initialIdeas.map((idea) => ({ ...idea }));
  }

  async listIdeas(): Promise<IdeaItem[]> {
    return this.ideas.map((idea) => ({ ...idea }));
  }

  async createIdea(input: PreparedIdeaInput): Promise<IdeaItem> {
    this.sequence += 1;
    const created: IdeaItem = {
      ...input,
      id: `idea-mem-${this.sequence}`,
      dateLabel: "hoje",
    };
    this.ideas = [created, ...this.ideas];
    return { ...created };
  }

  async updateIdea(
    ideaId: string,
    patch: Partial<Omit<IdeaItem, "id">>,
  ): Promise<IdeaItem> {
    const index = this.ideas.findIndex((idea) => idea.id === ideaId);
    if (index === -1) {
      throw new DataSourceError("Ideia não encontrada.", "IDEA_NOT_FOUND", 404);
    }

    const updated: IdeaItem = {
      ...this.ideas[index],
      ...patch,
    };
    this.ideas = this.ideas.map((idea) => (idea.id === ideaId ? updated : idea));
    return { ...updated };
  }

  async togglePinIdea(ideaId: string): Promise<IdeaItem> {
    const current = this.ideas.find((idea) => idea.id === ideaId);
    if (!current) {
      throw new DataSourceError("Ideia não encontrada.", "IDEA_NOT_FOUND", 404);
    }

    const updated: IdeaItem = {
      ...current,
      pinned: !current.pinned,
    };
    this.ideas = this.ideas.map((idea) => (idea.id === ideaId ? updated : idea));
    return { ...updated };
  }

  async deleteIdea(ideaId: string): Promise<void> {
    const exists = this.ideas.some((idea) => idea.id === ideaId);
    if (!exists) {
      throw new DataSourceError("Ideia não encontrada.", "IDEA_NOT_FOUND", 404);
    }
    this.ideas = this.ideas.filter((idea) => idea.id !== ideaId);
  }
}
