import type { IHttpClient } from "@/shared/infra/http/httpClient";
import type {
  AuthenticateInput,
  CadernoSnapshot,
  FetchSessionOptions,
  ICadernoDataSource,
  PurgeLibraryFilesInput,
} from "@/shared/model/datasources/ICadernoDataSource";
import {
  AuthError,
  ConflictError,
  DataSourceError,
  DomainError,
  QuotaExceededError,
} from "@/shared/model/errors/DomainErrors";
import type { CadernoState } from "@/shared/types/domain";

type SaveStateResponse = { revision: number };
type LibraryPurgeErrorDetails = {
  failedIds?: string[];
  invalidIds?: string[];
};

export class HttpCadernoDataSource implements ICadernoDataSource {
  constructor(private readonly client: IHttpClient) {}

  async fetchSession(options: FetchSessionOptions = {}): Promise<CadernoSnapshot> {
    try {
      return await this.client.get<CadernoSnapshot>("/api/session", {
        cache: "no-store",
        signal: options.signal,
        defaultErrorMessage: "Não foi possível carregar a sessão.",
      });
    } catch (err) {
      if (
        options.fallbackOnUnauthorized &&
        err instanceof AuthError &&
        err.status === 401
      ) {
        return options.fallbackOnUnauthorized;
      }
      throw err;
    }
  }

  async saveState(state: CadernoState, revision: number): Promise<number> {
    const payload = { state, revision };
    const serializedSize = JSON.stringify(payload).length;

    try {
      const response = await this.client.put<SaveStateResponse>("/api/data", payload, {
        keepalive: serializedSize < 16000,
        defaultErrorMessage: "Não foi possível salvar. Confira sua conexão.",
      });
      if (typeof response?.revision !== "number" || !Number.isSafeInteger(response.revision)) {
        throw new DataSourceError("O servidor retornou uma revisão inválida ao salvar.");
      }
      return response.revision;
    } catch (err) {
      if (err instanceof ConflictError) {
        throw new ConflictError(
          "Outra aba alterou seu Caderno. Copie as alterações antes de recarregar.",
          err.code,
          err.status,
        );
      }
      if (err instanceof QuotaExceededError && err.status === 413) {
        throw new QuotaExceededError(
          "O Caderno excedeu 5 MB. Reduza o conteúdo para salvar.",
          err.code,
          err.status,
        );
      }
      if (err instanceof DomainError) throw err;
      throw new DataSourceError("Não foi possível salvar. Confira sua conexão.");
    }
  }

  async authenticate(input: AuthenticateInput): Promise<CadernoSnapshot> {
    return this.client.post<CadernoSnapshot>(
      "/api/session",
      { email: input.email, password: input.password, name: input.name },
      { defaultErrorMessage: "Não foi possível entrar." },
    );
  }

  async logout(): Promise<void> {
    await this.client.delete<void>("/api/session", {
      defaultErrorMessage: "Não foi possível sair. Confira sua conexão e tente sair novamente.",
    });
  }

  async purgeLibraryFiles(input: PurgeLibraryFilesInput): Promise<CadernoSnapshot> {
    try {
      const result = await this.client.request<Partial<CadernoSnapshot>>("/api/library/files", {
        method: "DELETE",
        headers: {
          "X-Library-Account": encodeURIComponent(input.ownerEmail),
        },
        body: {
          ids: input.fileIds,
          revision: input.revision,
        },
        defaultErrorMessage: "Não foi possível esvaziar a lixeira.",
      });

      if (!result?.state || typeof result.revision !== "number" || !Number.isSafeInteger(result.revision)) {
        throw new DataSourceError("O servidor retornou um estado inválido ao esvaziar a lixeira.");
      }

      return { state: result.state, revision: result.revision };
    } catch (err) {
      if (err instanceof DomainError) {
        const details = err.details as LibraryPurgeErrorDetails | undefined;
        if (details?.failedIds?.length) {
          throw new DataSourceError(
            `Não foi possível remover ${details.failedIds.length} anexo(s). Tente novamente.`,
          );
        }
        if (err instanceof ConflictError || details?.invalidIds?.length) {
          throw new ConflictError("A biblioteca ainda está sincronizando. Aguarde e tente novamente.");
        }
        throw err;
      }
      throw new DataSourceError("Não foi possível esvaziar a lixeira.");
    }
  }
}
