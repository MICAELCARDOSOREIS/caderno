import type {
  CustomSpace,
  SpaceIconName,
  SpaceNoteItem,
} from "@/shared/types/domain";
import type {
  LinkEntityType,
  SpaceAvailableOption,
  SpaceIconMetadata,
  SpaceLinkedItems,
  SpaceMapBranch,
  SpaceMarkdownExport,
  SpaceNoteFilter,
  SpaceNotesImportResult,
  SpaceShortcut,
  SpaceSummary,
  SpaceWorkspaceSnapshot,
} from "../model/SpaceTypes";

/**
 * Contrato dos casos de uso da feature Espaços.
 * Concentra resolução por slug, agregação de vínculos, validação de notas e atualização de espaço.
 */
export interface ISpacesUseCases {
  resolveSpaceBySlug(spaces: CustomSpace[], slug: string): CustomSpace | null;
  getSpaceMetadata(icon: SpaceIconName): SpaceIconMetadata;

  getLinkedItems(
    spaceId: string,
    snapshot: Omit<SpaceWorkspaceSnapshot, "spaces">,
  ): SpaceLinkedItems;
  getAvailableLinkOptions(
    spaceId: string,
    entityType: LinkEntityType,
    snapshot: Omit<SpaceWorkspaceSnapshot, "spaces">,
  ): SpaceAvailableOption[];
  computeSpaceSummary(
    notes: SpaceNoteItem[],
    linkedItems: SpaceLinkedItems,
  ): SpaceSummary;
  buildRelatedShortcuts(
    space: CustomSpace,
    snapshot: Omit<SpaceWorkspaceSnapshot, "spaces">,
  ): SpaceShortcut[];
  buildMindMapBranches(
    notes: SpaceNoteItem[],
    linkedItems: SpaceLinkedItems,
  ): SpaceMapBranch[];

  validateNoteText(rawText: string): string;
  validateSpaceIcon(icon: string): SpaceIconName;
  validateSpaceName(name: string): string;

  createNote(notes: SpaceNoteItem[], rawText: string): SpaceNoteItem[];
  toggleNote(notes: SpaceNoteItem[], noteId: string): SpaceNoteItem[];
  editNote(
    notes: SpaceNoteItem[],
    noteId: string,
    rawText: string,
  ): SpaceNoteItem[];
  removeNote(notes: SpaceNoteItem[], noteId: string): SpaceNoteItem[];
  clearCompletedNotes(notes: SpaceNoteItem[]): SpaceNoteItem[];
  filterNotes(notes: SpaceNoteItem[], filter: SpaceNoteFilter): SpaceNoteItem[];

  parseMarkdownNotes(rawMarkdown: string): SpaceNoteItem[];
  importMarkdownNotes(
    notes: SpaceNoteItem[],
    rawMarkdown: string,
  ): SpaceNotesImportResult;
  buildMarkdownExport(
    space: CustomSpace,
    notes: SpaceNoteItem[],
  ): SpaceMarkdownExport;

  listSpaces(): Promise<CustomSpace[]>;
  getSpaceBySlug(slug: string): Promise<CustomSpace | null>;
  addSpaceNote(slug: string, rawText: string): Promise<SpaceNoteItem[]>;
  toggleSpaceNote(slug: string, noteId: string): Promise<SpaceNoteItem[]>;
  editSpaceNote(
    slug: string,
    noteId: string,
    rawText: string,
  ): Promise<SpaceNoteItem[]>;
  removeSpaceNote(slug: string, noteId: string): Promise<SpaceNoteItem[]>;
  clearCompletedSpaceNotes(slug: string): Promise<SpaceNoteItem[]>;
  updateSpaceIcon(slug: string, icon: SpaceIconName): Promise<CustomSpace>;
  updateSpaceName(slug: string, name: string): Promise<CustomSpace>;
  deleteSpace(slug: string): Promise<void>;
}
