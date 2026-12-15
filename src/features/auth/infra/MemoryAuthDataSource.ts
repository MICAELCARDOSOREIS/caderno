import {
  AuthError,
  ConflictError,
  ValidationError,
} from "@/shared/model/errors/DomainErrors";
import type {
  AuthCredentials,
  AuthSessionResult,
  RecoveryResetInput,
  RegisterInput,
} from "@/features/auth/model/AuthTypes";
import type { IAuthDataSource } from "@/features/auth/model/IAuthDataSource";

export type MemoryUserRecord = {
  name: string;
  email: string;
  password: string;
  recoveryCode?: string;
};

export type MemoryAuthSeed = {
  users?: MemoryUserRecord[];
};

/**
 * Implementação em memória do DataSource de autenticação para testes e modo offline.
 */
export class MemoryAuthDataSource implements IAuthDataSource {
  private readonly users = new Map<string, MemoryUserRecord>();
  private revision = 0;

  constructor(seed?: MemoryAuthSeed) {
    for (const user of seed?.users ?? []) {
      const key = user.email.trim().toLowerCase();
      this.users.set(key, {
        name: user.name,
        email: key,
        password: user.password,
        recoveryCode: user.recoveryCode,
      });
    }
  }

  async login(credentials: AuthCredentials): Promise<AuthSessionResult> {
    const key = credentials.email.trim().toLowerCase();
    const record = this.users.get(key);
    if (!record || record.password !== credentials.password) {
      throw new AuthError("E-mail ou senha incorretos.");
    }
    return {
      user: {
        name: record.name,
        email: record.email,
        authenticated: true,
      },
      revision: this.revision,
    };
  }

  async register(input: RegisterInput): Promise<AuthSessionResult> {
    const key = input.email.trim().toLowerCase();
    if (this.users.has(key)) {
      throw new ConflictError("E-mail já cadastrado.");
    }
    const record: MemoryUserRecord = {
      name: input.name,
      email: key,
      password: input.password,
    };
    this.users.set(key, record);
    this.revision += 1;
    return {
      user: {
        name: record.name,
        email: record.email,
        authenticated: true,
      },
      revision: this.revision,
    };
  }

  async resetPassword(input: RecoveryResetInput): Promise<void> {
    const key = input.email.trim().toLowerCase();
    const record = this.users.get(key);
    if (!record || !record.recoveryCode || record.recoveryCode !== input.code) {
      throw new ValidationError("Confira seu e-mail e o código de recuperação.");
    }
    record.password = input.newPassword;
    record.recoveryCode = undefined;
  }
}
