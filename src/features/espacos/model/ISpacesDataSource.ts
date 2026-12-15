import type {
  CustomSpace,
  SpaceIconName,
  SpaceNoteItem,
} from "@/shared/types/domain";

/**
 * Contrato puro de fonte de dados para espaços customizados.
 * Desacopla casos de uso da origem concreta dos dados (memória, store ou API).
 */
export interface ISpacesDataSource {
  listSpaces(): Promise<CustomSpace[]>;
  getSpaceBySlug(slug: string): Promise<CustomSpace | null>;
  updateSpaceIcon(slug: string, icon: SpaceIconName): Promise<CustomSpace>;
  updateSpaceName(slug: string, name: string): Promise<CustomSpace>;
  updateNotes(slug: string, notes: SpaceNoteItem[]): Promise<SpaceNoteItem[]>;
  deleteSpace(slug: string): Promise<void>;
}
