import type { IHttpClient } from "@/shared/infra/http/httpClient";
import { DataSourceError, DomainError } from "@/shared/model/errors/DomainErrors";
import { imageArtSchema, type ImageArt } from "@/shared/types/diary";
import type { IDiaryStickersDataSource } from "../model/IDiaryStickersDataSource";

type ListStickersPayload = {
  stickers?: unknown;
};

/**
 * Implementação HTTP do DataSource de figurinhas do Diário usando `IHttpClient`.
 * Traduz códigos HTTP e falhas de transporte para `DomainError`.
 */
export class HttpDiaryStickersDataSource implements IDiaryStickersDataSource {
  constructor(private readonly httpClient: IHttpClient) {}

  async listStickers(): Promise<ImageArt[]> {
    try {
      const payload = await this.httpClient.get<ListStickersPayload>(
        "/api/diario/figuras",
        {
          cache: "no-store",
          defaultErrorMessage: "Não foi possível carregar as figurinhas da galeria.",
        },
      );
      if (!payload || !Array.isArray(payload.stickers)) {
        return [];
      }
      const result: ImageArt[] = [];
      for (const raw of payload.stickers) {
        const parsed = imageArtSchema.safeParse(raw);
        if (parsed.success) {
          result.push(parsed.data);
        }
      }
      return result;
    } catch (error) {
      if (error instanceof DomainError) {
        throw error;
      }
      throw new DataSourceError("Não foi possível carregar as figurinhas da galeria.");
    }
  }

  async deleteSticker(id: string): Promise<void> {
    try {
      await this.httpClient.delete<void>(
        `/api/diario/figuras/${encodeURIComponent(id)}`,
        {
          defaultErrorMessage: "Não foi possível remover a figurinha da galeria.",
        },
      );
    } catch (error) {
      if (error instanceof DataSourceError && error.status === 404) {
        // Remoção idempotente: se já não existe no backend, considera removida.
        return;
      }
      if (error instanceof DomainError) {
        throw error;
      }
      throw new DataSourceError("Não foi possível remover a figurinha da galeria.");
    }
  }
}
