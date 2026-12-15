import type { IHttpClient } from "@/shared/infra/http/httpClient";
import { DataSourceError, DomainError } from "@/shared/model/errors/DomainErrors";
import type { IRecoveryDataSource } from "@/features/shell/model/IRecoveryDataSource";
import type {
  IssueRecoveryInput,
  IssueRecoveryResult,
} from "@/features/shell/model/ShellTypes";

const DEFAULT_RECOVERY_ERROR =
  "Confira sua senha e a conexão e tente novamente.";

/**
 * Implementação HTTP do DataSource de recuperação de conta usando `IHttpClient`.
 */
export class HttpRecoveryDataSource implements IRecoveryDataSource {
  constructor(private readonly httpClient: IHttpClient) {}

  async issueRecoveryCode(
    input: IssueRecoveryInput,
  ): Promise<IssueRecoveryResult> {
    try {
      const payload = await this.httpClient.post<Partial<IssueRecoveryResult>>(
        "/api/recovery",
        {
          action: "issue",
          password: input.password,
        },
        { defaultErrorMessage: DEFAULT_RECOVERY_ERROR },
      );

      if (typeof payload?.code !== "string" || payload.code.trim().length === 0) {
        throw new DataSourceError(
          DEFAULT_RECOVERY_ERROR,
          "INVALID_RECOVERY_RESPONSE",
        );
      }

      return { code: payload.code };
    } catch (error) {
      if (error instanceof DomainError) {
        throw error;
      }
      throw new DataSourceError(DEFAULT_RECOVERY_ERROR);
    }
  }
}
