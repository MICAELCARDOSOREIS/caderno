import type {
  AuthCredentials,
  AuthSessionResult,
  RecoveryResetInput,
  RegisterInput,
} from "@/features/auth/model/AuthTypes";

/**
 * Casos de uso da feature de autenticação.
 */
export interface IAuthUseCases {
  validateLogin(credentials: AuthCredentials): AuthCredentials;
  validateRegister(input: RegisterInput): RegisterInput;
  validateResetPassword(input: RecoveryResetInput): RecoveryResetInput;
  login(credentials: AuthCredentials): Promise<AuthSessionResult>;
  register(input: RegisterInput): Promise<AuthSessionResult>;
  resetPassword(input: RecoveryResetInput): Promise<void>;
  resetPasswordAndLogin(input: RecoveryResetInput): Promise<AuthSessionResult>;
}
