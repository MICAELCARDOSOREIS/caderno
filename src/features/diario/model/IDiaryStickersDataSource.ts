import type { ImageArt } from "@/shared/types/diary";

/**
 * Contrato de acesso ao acervo persistido de figurinhas geradas pelo usuário no Diário.
 */
export interface IDiaryStickersDataSource {
  listStickers(): Promise<ImageArt[]>;
  deleteSticker(id: string): Promise<void>;
}
