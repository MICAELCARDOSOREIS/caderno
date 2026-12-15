import {
  AuthError,
  DataSourceError,
  DomainError,
} from "@/shared/model/errors/DomainErrors";
import type {
  AuthCredentials,
  AuthSessionResult,
  RecoveryResetInput,
  RegisterInput,
} from "@/features/auth/model/AuthTypes";
import type { IAuthDataSource } from "@/features/auth/model/IAuthDataSource";

export type StoreLoginFn = (
  email: string,
  password: string,
  name?: string,
) => Promise<void>;

/**
 * Adaptador de infraestrutura que sincroniza o contexto global do Caderno
 * durante login/cadastro em uma única chamada de sessão, delegando recuperação
 * ao DataSource HTTP.
 */
export class CadernoStoreAuthDataSource implements IAuthDataSource {
  constructor(
    private readonly storeLogin: StoreLoginFn,
    private readonly recoveryDataSource: IAuthDataSource,
  ) {}

  async login(credentials: AuthCredentials): Promise<AuthSessionResult> {
    try {
      await this.storeLogin(credentials.email, credentials.password);
      return {
        user: {
          name: "",
          email: credentials.email,
          authenticated: true,
        },
        revision: 0,
      };
    } catch (error) {
      throw this.translateError(error);
    }
  }

  async register(input: RegisterInput): Promise<AuthSessionResult> {
    try {
      await this.storeLogin(input.email, input.password, input.name);
      return {
        user: {
          name: input.name,
          email: input.email,
          authenticated: true,
        },
        revision: 0,
      };
    } catch (error) {
      throw this.translateError(error);
    }
  }

  async resetPassword(input: RecoveryResetInput): Promise<void> {
    return this.recoveryDataSource.resetPassword(input);
  }

  private translateError(error: unknown): DomainError {
    if (error instanceof DomainError) {
      return error;
    }
    if (error instanceof TypeError || error instanceof SyntaxError) {
      return new DataSourceError("Falha na conexão. Tente novamente.");
    }
    if (error instanceof Error && error.message.trim().length > 0) {
      return new AuthError(error.message);
    }
    return new DataSourceError("Falha na conexão. Tente novamente.");
  }
}
