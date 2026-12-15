import { DataSourceError } from "@/shared/model/errors/DomainErrors";
import type {
  CustomSpace,
  SpaceIconName,
  SpaceNoteItem,
} from "@/shared/types/domain";
import type { ISpacesDataSource } from "../model/ISpacesDataSource";

function cloneSpace(space: CustomSpace): CustomSpace {
  return {
    ...space,
    notes: space.notes ? space.notes.map((note) => ({ ...note })) : [],
  };
}

/**
 * Fonte de dados em memória para espaços customizados.
 * Utilizada em testes isolados de UseCases e desenvolvimento sem rede.
 */
export class MemorySpacesDataSource implements ISpacesDataSource {
  private spaces: CustomSpace[];

  constructor(initialSpaces: CustomSpace[] = []) {
    this.spaces = initialSpaces.map(cloneSpace);
  }

  async listSpaces(): Promise<CustomSpace[]> {
    return this.spaces.map(cloneSpace);
  }

  async getSpaceBySlug(slug: string): Promise<CustomSpace | null> {
    const found = this.spaces.find((space) => space.slug === slug);
    return found ? cloneSpace(found) : null;
  }

  async updateSpaceIcon(slug: string, icon: SpaceIconName): Promise<CustomSpace> {
    const index = this.spaces.findIndex((space) => space.slug === slug);
    if (index === -1) {
      throw new DataSourceError("Espaço não encontrado.", "SPACE_NOT_FOUND", 404);
    }

    const updated: CustomSpace = {
      ...cloneSpace(this.spaces[index]),
      icon,
    };
    this.spaces = this.spaces.map((space) =>
      space.slug === slug ? updated : space,
    );
    return cloneSpace(updated);
  }

  async updateSpaceName(slug: string, name: string): Promise<CustomSpace> {
    const index = this.spaces.findIndex((space) => space.slug === slug);
    if (index === -1) {
      throw new DataSourceError("Espaço não encontrado.", "SPACE_NOT_FOUND", 404);
    }

    const updated: CustomSpace = {
      ...cloneSpace(this.spaces[index]),
      name,
    };
    this.spaces = this.spaces.map((space) =>
      space.slug === slug ? updated : space,
    );
    return cloneSpace(updated);
  }

  async updateNotes(
    slug: string,
    notes: SpaceNoteItem[],
  ): Promise<SpaceNoteItem[]> {
    const index = this.spaces.findIndex((space) => space.slug === slug);
    if (index === -1) {
      throw new DataSourceError("Espaço não encontrado.", "SPACE_NOT_FOUND", 404);
    }

    const clonedNotes = notes.map((note) => ({ ...note }));
    const updated: CustomSpace = {
      ...cloneSpace(this.spaces[index]),
      notes: clonedNotes,
    };
    this.spaces = this.spaces.map((space) =>
      space.slug === slug ? updated : space,
    );
    return clonedNotes.map((note) => ({ ...note }));
  }

  async deleteSpace(slug: string): Promise<void> {
    const exists = this.spaces.some((space) => space.slug === slug);
    if (!exists) {
      throw new DataSourceError("Espaço não encontrado.", "SPACE_NOT_FOUND", 404);
    }
    this.spaces = this.spaces.filter((space) => space.slug !== slug);
  }
}
