import type { ImageArt } from "@/shared/types/diary";
import type { IDiaryStickersDataSource } from "../model/IDiaryStickersDataSource";

/**
 * Implementação em memória do DataSource de figurinhas do Diário.
 * Usada em testes automatizados e quando `sharedContainer.mode === "memory"`.
 */
export class MemoryDiaryStickersDataSource implements IDiaryStickersDataSource {
  private stickers: ImageArt[];

  constructor(initialStickers: ImageArt[] = []) {
    this.stickers = initialStickers.map((item) => ({ ...item }));
  }

  async listStickers(): Promise<ImageArt[]> {
    return this.stickers.map((item) => ({ ...item }));
  }

  async deleteSticker(id: string): Promise<void> {
    this.stickers = this.stickers.filter((item) => item.id !== id);
  }
}
