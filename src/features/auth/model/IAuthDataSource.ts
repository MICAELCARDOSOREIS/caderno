import type {
  AuthCredentials,
  AuthSessionResult,
  RecoveryResetInput,
  RegisterInput,
} from "@/features/auth/model/AuthTypes";

/**
 * Contrato da camada de dados para operações de autenticação e recuperação de conta.
 */
export interface IAuthDataSource {
  login(credentials: AuthCredentials): Promise<AuthSessionResult>;
  register(input: RegisterInput): Promise<AuthSessionResult>;
  resetPassword(input: RecoveryResetInput): Promise<void>;
}
