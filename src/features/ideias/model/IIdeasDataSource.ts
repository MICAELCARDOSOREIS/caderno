import type { IdeaItem } from "@/shared/types/domain";
import type { PreparedIdeaInput } from "./IdeaTypes";

/**
 * Contrato puro de fonte de dados para ideias.
 * Desacopla casos de uso da camada de persistência ou rede.
 */
export interface IIdeasDataSource {
  listIdeas(): Promise<IdeaItem[]>;
  createIdea(input: PreparedIdeaInput): Promise<IdeaItem>;
  updateIdea(
    ideaId: string,
    patch: Partial<Omit<IdeaItem, "id">>,
  ): Promise<IdeaItem>;
  togglePinIdea(ideaId: string): Promise<IdeaItem>;
  deleteIdea(ideaId: string): Promise<void>;
}
