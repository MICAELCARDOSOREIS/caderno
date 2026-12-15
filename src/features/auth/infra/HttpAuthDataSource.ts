import type { IHttpClient } from "@/shared/infra/http/httpClient";
import { DataSourceError, DomainError } from "@/shared/model/errors/DomainErrors";
import type {
  AuthCredentials,
  AuthSessionResult,
  AuthUser,
  RecoveryResetInput,
  RegisterInput,
} from "@/features/auth/model/AuthTypes";
import type { IAuthDataSource } from "@/features/auth/model/IAuthDataSource";

type SessionApiPayload = {
  state?: {
    user?: Partial<AuthUser>;
  };
  revision?: number;
};

function mapSessionPayload(
  payload: SessionApiPayload | undefined,
  fallbackEmail: string,
  fallbackName = "",
): AuthSessionResult {
  const user = payload?.state?.user;
  return {
    user: {
      name: typeof user?.name === "string" ? user.name : fallbackName,
      email: typeof user?.email === "string" ? user.email : fallbackEmail,
      authenticated: Boolean(user?.authenticated ?? true),
    },
    revision: Number(payload?.revision ?? 0),
  };
}

/**
 * Implementação HTTP do DataSource de autenticação usando `IHttpClient`.
 */
export class HttpAuthDataSource implements IAuthDataSource {
  constructor(private readonly httpClient: IHttpClient) {}

  async login(credentials: AuthCredentials): Promise<AuthSessionResult> {
    try {
      const payload = await this.httpClient.post<SessionApiPayload>(
        "/api/session",
        {
          email: credentials.email,
          password: credentials.password,
        },
        { defaultErrorMessage: "Não foi possível entrar." },
      );
      return mapSessionPayload(payload, credentials.email);
    } catch (error) {
      if (error instanceof DomainError) {
        throw error;
      }
      throw new DataSourceError("Falha na conexão. Tente novamente.");
    }
  }

  async register(input: RegisterInput): Promise<AuthSessionResult> {
    try {
      const payload = await this.httpClient.post<SessionApiPayload>(
        "/api/session",
        {
          email: input.email,
          password: input.password,
          name: input.name,
        },
        { defaultErrorMessage: "Não foi possível entrar." },
      );
      return mapSessionPayload(payload, input.email, input.name);
    } catch (error) {
      if (error instanceof DomainError) {
        throw error;
      }
      throw new DataSourceError("Falha na conexão. Tente novamente.");
    }
  }

  async resetPassword(input: RecoveryResetInput): Promise<void> {
    try {
      await this.httpClient.post<void>(
        "/api/recovery",
        {
          action: "reset",
          email: input.email,
          code: input.code,
          password: input.newPassword,
        },
        { defaultErrorMessage: "Confira seu e-mail e o código de recuperação." },
      );
    } catch (error) {
      if (error instanceof DomainError) {
        throw error;
      }
      throw new DataSourceError("Falha na conexão. Tente novamente.");
    }
  }
}
