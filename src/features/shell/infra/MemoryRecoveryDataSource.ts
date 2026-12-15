import { AuthError } from "@/shared/model/errors/DomainErrors";
import type { IRecoveryDataSource } from "@/features/shell/model/IRecoveryDataSource";
import type {
  IssueRecoveryInput,
  IssueRecoveryResult,
} from "@/features/shell/model/ShellTypes";

export interface MemoryRecoveryOptions {
  validPassword?: string;
  fixedCode?: string;
}

/**
 * Implementação em memória do DataSource de recuperação para testes e modo offline.
 */
export class MemoryRecoveryDataSource implements IRecoveryDataSource {
  private sequence = 0;

  constructor(private readonly options: MemoryRecoveryOptions = {}) {}

  async issueRecoveryCode(
    input: IssueRecoveryInput,
  ): Promise<IssueRecoveryResult> {
    if (
      this.options.validPassword !== undefined &&
      input.password !== this.options.validPassword
    ) {
      throw new AuthError("Confira sua senha e a conexão e tente novamente.");
    }

    if (this.options.fixedCode) {
      return { code: this.options.fixedCode };
    }

    this.sequence += 1;
    const suffix = this.sequence.toString(16).padStart(8, "0");
    return { code: `caderno0000000000000000000000000${suffix}` };
  }
}
