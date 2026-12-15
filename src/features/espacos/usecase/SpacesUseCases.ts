import {
  DataSourceError,
  ValidationError,
} from "@/shared/model/errors/DomainErrors";
import type {
  CustomSpace,
  SpaceIconName,
  SpaceNoteItem,
} from "@/shared/types/domain";
import type { ISpacesDataSource } from "../model/ISpacesDataSource";
import {
  SPACE_ICON_METADATA,
  VALID_SPACE_ICONS,
  type LinkEntityType,
  type SpaceAvailableOption,
  type SpaceIconMetadata,
  type SpaceLinkedItems,
  type SpaceMapBranch,
  type SpaceMarkdownExport,
  type SpaceNoteFilter,
  type SpaceNotesImportResult,
  type SpaceShortcut,
  type SpaceSummary,
  type SpaceWorkspaceSnapshot,
} from "../model/SpaceTypes";
import type { ISpacesUseCases } from "./ISpacesUseCases";

/**
 * Implementação pura dos casos de uso da feature Espaços.
 * Livre de React, Next.js e transporte HTTP.
 */
export class SpacesUseCases implements ISpacesUseCases {
  private noteSequence = 0;

  constructor(private readonly spacesDataSource: ISpacesDataSource) {}

  resolveSpaceBySlug(spaces: CustomSpace[], slug: string): CustomSpace | null {
    const normalizedSlug = slug.trim();
    if (!normalizedSlug) return null;
    return spaces.find((item) => item.slug === normalizedSlug) ?? null;
  }

  getSpaceMetadata(icon: SpaceIconName): SpaceIconMetadata {
    return SPACE_ICON_METADATA[icon] ?? SPACE_ICON_METADATA.projetos;
  }

  getLinkedItems(
    spaceId: string,
    snapshot: Omit<SpaceWorkspaceSnapshot, "spaces">,
  ): SpaceLinkedItems {
    return {
      tasks: snapshot.tasks.filter((task) => task.spaceId === spaceId),
      goals: snapshot.goals.filter((goal) => goal.spaceId === spaceId),
      ideas: snapshot.ideas.filter((idea) => idea.spaceId === spaceId),
      library: snapshot.library.filter(
        (item) => !item.trashed && !item.archived && item.spaceId === spaceId,
      ),
    };
  }

  getAvailableLinkOptions(
    spaceId: string,
    entityType: LinkEntityType,
    snapshot: Omit<SpaceWorkspaceSnapshot, "spaces">,
  ): SpaceAvailableOption[] {
    switch (entityType) {
      case "task":
        return snapshot.tasks
          .filter((task) => task.spaceId !== spaceId)
          .map((task) => ({ id: task.id, label: `${task.title} (${task.time})` }));
      case "goal":
        return snapshot.goals
          .filter((goal) => goal.spaceId !== spaceId)
          .map((goal) => ({
            id: goal.id,
            label: `${goal.title} (${goal.current}/${goal.target})`,
          }));
      case "idea":
        return snapshot.ideas
          .filter((idea) => idea.spaceId !== spaceId)
          .map((idea) => ({ id: idea.id, label: idea.title }));
      case "library":
        return snapshot.library
          .filter((item) => !item.trashed && !item.archived)
          .filter((item) => item.spaceId !== spaceId)
          .map((item) => ({
            id: item.id,
            label: `${item.title} (${item.type})`,
          }));
    }
  }

  computeSpaceSummary(
    notes: SpaceNoteItem[],
    linkedItems: SpaceLinkedItems,
  ): SpaceSummary {
    const totalNotes = notes.length;
    const completedNotes = notes.filter((note) => note.completed).length;
    const tasksCount = linkedItems.tasks.length;
    const goalsCount = linkedItems.goals.length;
    const ideasCount = linkedItems.ideas.length;
    const libraryCount = linkedItems.library.length;

    return {
      totalNotes,
      completedNotes,
      pendingNotes: totalNotes - completedNotes,
      tasksCount,
      goalsCount,
      ideasCount,
      libraryCount,
      totalLinked: tasksCount + goalsCount + ideasCount + libraryCount,
    };
  }

  buildRelatedShortcuts(
    space: CustomSpace,
    snapshot: Omit<SpaceWorkspaceSnapshot, "spaces">,
  ): SpaceShortcut[] {
    const linked = this.getLinkedItems(space.id, snapshot);
    const pendingTasks = snapshot.tasks.filter((task) => !task.completed).length;
    const totalIdeas = snapshot.ideas.length;
    const activeGoals = snapshot.goals.filter(
      (goal) => goal.current < goal.target,
    ).length;
    const totalLibrary = snapshot.library.filter(
      (item) => !item.trashed && !item.archived,
    ).length;

    return [
      {
        href: "/agenda",
        title: "Agenda",
        countLabel: linked.tasks.length
          ? `${linked.tasks.length} neste espaço`
          : `${pendingTasks} pendentes`,
        description: "Ver compromissos e tarefas programadas.",
        highlighted: space.icon === "projetos",
      },
      {
        href: "/ideias",
        title: "Ideias",
        countLabel: linked.ideas.length
          ? `${linked.ideas.length} neste espaço`
          : `${totalIdeas} salvas`,
        description: "Explorar notas rápidas e rascunhos.",
        highlighted: space.icon === "ideias",
      },
      {
        href: "/metas",
        title: "Metas",
        countLabel: linked.goals.length
          ? `${linked.goals.length} neste espaço`
          : `${activeGoals} em andamento`,
        description: "Acompanhar etapas e metas ativas.",
        highlighted: space.icon === "metas",
      },
      {
        href: "/biblioteca",
        title: "Biblioteca",
        countLabel: linked.library.length
          ? `${linked.library.length} neste espaço`
          : `${totalLibrary} materiais`,
        description: "Consultar documentos, livros e links.",
        highlighted: space.icon === "leitura",
      },
    ];
  }

  buildMindMapBranches(
    notes: SpaceNoteItem[],
    linkedItems: SpaceLinkedItems,
  ): SpaceMapBranch[] {
    return [
      {
        title: "Anotações",
        items: notes
          .slice(0, 6)
          .map((note) => (note.completed ? `✓ ${note.text}` : note.text)),
      },
      ...(linkedItems.tasks.length
        ? [
            {
              title: "Agenda",
              items: linkedItems.tasks
                .slice(0, 6)
                .map((task) => `${task.time} · ${task.title}`),
            },
          ]
        : []),
      ...(linkedItems.ideas.length
        ? [
            {
              title: "Ideias",
              items: linkedItems.ideas.slice(0, 6).map((idea) => idea.title),
            },
          ]
        : []),
      ...(linkedItems.goals.length
        ? [
            {
              title: "Metas",
              items: linkedItems.goals
                .slice(0, 6)
                .map((goal) => `${goal.title} (${goal.current}/${goal.target})`),
            },
          ]
        : []),
      ...(linkedItems.library.length
        ? [
            {
              title: "Biblioteca",
              items: linkedItems.library.slice(0, 6).map((item) => item.title),
            },
          ]
        : []),
    ];
  }

  validateNoteText(rawText: string): string {
    const trimmed = rawText.trim();
    if (!trimmed) {
      throw new ValidationError("Informe o texto da anotação.");
    }
    return trimmed;
  }

  validateSpaceIcon(icon: string): SpaceIconName {
    if (!VALID_SPACE_ICONS.includes(icon as SpaceIconName)) {
      throw new ValidationError("Tipo de espaço inválido.");
    }
    return icon as SpaceIconName;
  }

  validateSpaceName(name: string): string {
    const trimmed = name.trim();
    if (!trimmed) {
      throw new ValidationError("Informe um nome para o espaço.");
    }
    return trimmed;
  }

  createNote(notes: SpaceNoteItem[], rawText: string): SpaceNoteItem[] {
    const text = this.validateNoteText(rawText);
    const created: SpaceNoteItem = {
      id: this.nextNoteId(),
      text,
      completed: false,
    };
    return [created, ...notes];
  }

  toggleNote(notes: SpaceNoteItem[], noteId: string): SpaceNoteItem[] {
    const validId = this.requireNoteId(notes, noteId);
    return notes.map((note) =>
      note.id === validId ? { ...note, completed: !note.completed } : note,
    );
  }

  editNote(
    notes: SpaceNoteItem[],
    noteId: string,
    rawText: string,
  ): SpaceNoteItem[] {
    const validId = this.requireNoteId(notes, noteId);
    const text = this.validateNoteText(rawText);
    return notes.map((note) =>
      note.id === validId ? { ...note, text } : note,
    );
  }

  removeNote(notes: SpaceNoteItem[], noteId: string): SpaceNoteItem[] {
    const validId = this.requireNoteId(notes, noteId);
    return notes.filter((note) => note.id !== validId);
  }

  clearCompletedNotes(notes: SpaceNoteItem[]): SpaceNoteItem[] {
    return notes.filter((note) => !note.completed);
  }

  filterNotes(
    notes: SpaceNoteItem[],
    filter: SpaceNoteFilter,
  ): SpaceNoteItem[] {
    if (filter === "pending") {
      return notes.filter((note) => !note.completed);
    }
    if (filter === "done") {
      return notes.filter((note) => note.completed);
    }
    return notes;
  }

  parseMarkdownNotes(rawMarkdown: string): SpaceNoteItem[] {
    const imported: SpaceNoteItem[] = [];

    for (const line of rawMarkdown.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;

      const checkedMatch = trimmed.match(/^-\s*\[([xX ])\]\s+(.*)$/);
      if (checkedMatch) {
        const text = checkedMatch[2].trim();
        if (text) {
          imported.push({
            id: this.nextNoteId(),
            text,
            completed: checkedMatch[1].toLowerCase() === "x",
          });
        }
        continue;
      }

      const clean = trimmed.replace(/^[-*]\s+/, "").trim();
      if (clean) {
        imported.push({
          id: this.nextNoteId(),
          text: clean,
          completed: false,
        });
      }
    }

    return imported;
  }

  importMarkdownNotes(
    notes: SpaceNoteItem[],
    rawMarkdown: string,
  ): SpaceNotesImportResult {
    const imported = this.parseMarkdownNotes(rawMarkdown);
    if (imported.length === 0) {
      return { nextNotes: notes, importedCount: 0 };
    }
    return {
      nextNotes: [...imported, ...notes],
      importedCount: imported.length,
    };
  }

  buildMarkdownExport(
    space: CustomSpace,
    notes: SpaceNoteItem[],
  ): SpaceMarkdownExport {
    const meta = this.getSpaceMetadata(space.icon);
    const content =
      [
        `# ${space.name}`,
        "",
        meta.description,
        "",
        "## Anotações",
        ...(notes.length
          ? notes.map((note) => `- [${note.completed ? "x" : " "}] ${note.text}`)
          : ["- Nenhuma anotação ainda."]),
      ].join("\n") + "\n";

    return {
      filename: `${space.slug}.md`,
      content,
    };
  }

  async listSpaces(): Promise<CustomSpace[]> {
    return this.spacesDataSource.listSpaces();
  }

  async getSpaceBySlug(slug: string): Promise<CustomSpace | null> {
    const normalizedSlug = slug.trim();
    if (!normalizedSlug) return null;
    return this.spacesDataSource.getSpaceBySlug(normalizedSlug);
  }

  async addSpaceNote(slug: string, rawText: string): Promise<SpaceNoteItem[]> {
    const validSlug = this.requireSlug(slug);
    this.validateNoteText(rawText);
    const space = await this.requireSpaceBySlug(validSlug);
    const nextNotes = this.createNote(space.notes ?? [], rawText);
    return this.spacesDataSource.updateNotes(validSlug, nextNotes);
  }

  async toggleSpaceNote(
    slug: string,
    noteId: string,
  ): Promise<SpaceNoteItem[]> {
    const validSlug = this.requireSlug(slug);
    const space = await this.requireSpaceBySlug(validSlug);
    const nextNotes = this.toggleNote(space.notes ?? [], noteId);
    return this.spacesDataSource.updateNotes(validSlug, nextNotes);
  }

  async editSpaceNote(
    slug: string,
    noteId: string,
    rawText: string,
  ): Promise<SpaceNoteItem[]> {
    const validSlug = this.requireSlug(slug);
    this.validateNoteText(rawText);
    const space = await this.requireSpaceBySlug(validSlug);
    const nextNotes = this.editNote(space.notes ?? [], noteId, rawText);
    return this.spacesDataSource.updateNotes(validSlug, nextNotes);
  }

  async removeSpaceNote(
    slug: string,
    noteId: string,
  ): Promise<SpaceNoteItem[]> {
    const validSlug = this.requireSlug(slug);
    const space = await this.requireSpaceBySlug(validSlug);
    const nextNotes = this.removeNote(space.notes ?? [], noteId);
    return this.spacesDataSource.updateNotes(validSlug, nextNotes);
  }

  async clearCompletedSpaceNotes(slug: string): Promise<SpaceNoteItem[]> {
    const validSlug = this.requireSlug(slug);
    const space = await this.requireSpaceBySlug(validSlug);
    const nextNotes = this.clearCompletedNotes(space.notes ?? []);
    return this.spacesDataSource.updateNotes(validSlug, nextNotes);
  }

  async updateSpaceIcon(
    slug: string,
    icon: SpaceIconName,
  ): Promise<CustomSpace> {
    const validSlug = this.requireSlug(slug);
    const validIcon = this.validateSpaceIcon(icon);
    return this.spacesDataSource.updateSpaceIcon(validSlug, validIcon);
  }

  async updateSpaceName(slug: string, name: string): Promise<CustomSpace> {
    const validSlug = this.requireSlug(slug);
    const validName = this.validateSpaceName(name);
    return this.spacesDataSource.updateSpaceName(validSlug, validName);
  }

  async deleteSpace(slug: string): Promise<void> {
    const validSlug = this.requireSlug(slug);
    return this.spacesDataSource.deleteSpace(validSlug);
  }

  private nextNoteId(): string {
    this.noteSequence += 1;
    return `note-${Date.now()}-${this.noteSequence}`;
  }

  private requireSlug(slug: string): string {
    const trimmed = slug.trim();
    if (!trimmed) {
      throw new ValidationError("Identificador do espaço inválido.");
    }
    return trimmed;
  }

  private requireNoteId(notes: SpaceNoteItem[], noteId: string): string {
    const trimmed = noteId.trim();
    if (!trimmed) {
      throw new ValidationError("Identificador da anotação inválido.");
    }
    const exists = notes.some((note) => note.id === trimmed);
    if (!exists) {
      throw new ValidationError("Anotação não encontrada.");
    }
    return trimmed;
  }

  private async requireSpaceBySlug(slug: string): Promise<CustomSpace> {
    const space = await this.spacesDataSource.getSpaceBySlug(slug);
    if (!space) {
      throw new DataSourceError("Espaço não encontrado.", "SPACE_NOT_FOUND", 404);
    }
    return space;
  }
}
