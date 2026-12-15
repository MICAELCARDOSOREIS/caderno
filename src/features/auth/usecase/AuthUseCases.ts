import { ValidationError } from "@/shared/model/errors/DomainErrors";
import type {
  AuthCredentials,
  AuthSessionResult,
  RecoveryResetInput,
  RegisterInput,
} from "@/features/auth/model/AuthTypes";
import type { IAuthDataSource } from "@/features/auth/model/IAuthDataSource";
import type { IAuthUseCases } from "@/features/auth/usecase/IAuthUseCases";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 256;
const MAX_EMAIL_LENGTH = 254;
const MAX_NAME_LENGTH = 120;

/**
 * Regras de negócio e validações de domínio para autenticação, cadastro e recuperação de senha.
 */
export class AuthUseCases implements IAuthUseCases {
  constructor(private readonly authDataSource: IAuthDataSource) {}

  validateLogin(credentials: AuthCredentials): AuthCredentials {
    const email = this.validateEmail(credentials.email);
    if (!credentials.password) {
      throw new ValidationError("Digite sua senha para entrar.", "EMPTY_PASSWORD");
    }
    return {
      email,
      password: credentials.password,
    };
  }

  validateRegister(input: RegisterInput): RegisterInput {
    const name = this.validateName(input.name);
    const email = this.validateEmail(input.email);
    this.validateNewPassword(
      input.password,
      "A senha deve ter pelo menos 8 caracteres.",
      "INVALID_PASSWORD",
    );
    return {
      name,
      email,
      password: input.password,
    };
  }

  validateResetPassword(input: RecoveryResetInput): RecoveryResetInput {
    const email = this.validateEmail(input.email);
    if (!input.newPassword) {
      throw new ValidationError("Digite sua senha para entrar.", "EMPTY_PASSWORD");
    }
    this.validateNewPassword(
      input.newPassword,
      "Use pelo menos 8 caracteres na nova senha.",
      "INVALID_NEW_PASSWORD",
    );
    const code = (input.code ?? "").trim();
    if (!code) {
      throw new ValidationError(
        "Confira seu e-mail e o código de recuperação.",
        "INVALID_RECOVERY_CODE",
      );
    }
    return {
      email,
      code,
      newPassword: input.newPassword,
    };
  }

  async login(credentials: AuthCredentials): Promise<AuthSessionResult> {
    const validated = this.validateLogin(credentials);
    return this.authDataSource.login(validated);
  }

  async register(input: RegisterInput): Promise<AuthSessionResult> {
    const validated = this.validateRegister(input);
    return this.authDataSource.register(validated);
  }

  async resetPassword(input: RecoveryResetInput): Promise<void> {
    const validated = this.validateResetPassword(input);
    await this.authDataSource.resetPassword(validated);
  }

  async resetPasswordAndLogin(
    input: RecoveryResetInput,
  ): Promise<AuthSessionResult> {
    const validated = this.validateResetPassword(input);
    await this.authDataSource.resetPassword(validated);
    return this.authDataSource.login({
      email: validated.email,
      password: validated.newPassword,
    });
  }

  private validateEmail(rawEmail: string): string {
    const email = (rawEmail ?? "").trim();
    if (!email || email.length > MAX_EMAIL_LENGTH || !EMAIL_REGEX.test(email)) {
      throw new ValidationError("Informe um e-mail válido.", "INVALID_EMAIL");
    }
    return email;
  }

  private validateName(rawName: string): string {
    const name = (rawName ?? "").trim();
    if (!name || name.length > MAX_NAME_LENGTH) {
      throw new ValidationError("Informe seu nome completo.", "INVALID_NAME");
    }
    return name;
  }

  private validateNewPassword(
    password: string,
    message: string,
    code: string,
  ): void {
    if (
      !password ||
      password.length < MIN_PASSWORD_LENGTH ||
      password.length > MAX_PASSWORD_LENGTH
    ) {
      throw new ValidationError(message, code);
    }
  }
}
