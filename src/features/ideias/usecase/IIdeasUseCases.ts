import type { IdeaItem } from "@/shared/types/domain";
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

/**
 * Contrato dos casos de uso da feature Ideias.
 * Centraliza validações, busca, ordenação, importação e promoção para tarefa/meta.
 */
export interface IIdeasUseCases {
  validateTags(tags: string[]): string[];
  prepareCreateIdea(input: CreateIdeaInput): PreparedIdeaInput;
  prepareUpdateIdea(input: UpdateIdeaInput): Partial<Omit<IdeaItem, "id">>;
  prepareMarkdownImport(input: MarkdownImportInput): PreparedIdeaInput;
  filterIdeas(ideas: IdeaItem[], options?: IdeaSearchOptions): IdeaItem[];
  groupIdeas(
    ideas: IdeaItem[],
    options?: IdeaSearchOptions,
  ): IdeaSectionedResult;
  promoteToTask(input: PromoteIdeaToTaskInput): PromotedTaskInput;
  promoteToGoal(input: PromoteIdeaToGoalInput): PromotedGoalInput;

  listIdeas(): Promise<IdeaItem[]>;
  createIdea(input: CreateIdeaInput): Promise<IdeaItem>;
  updateIdea(ideaId: string, input: UpdateIdeaInput): Promise<IdeaItem>;
  togglePinIdea(ideaId: string): Promise<IdeaItem>;
  deleteIdea(ideaId: string): Promise<void>;
}
