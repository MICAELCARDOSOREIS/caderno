import type {
  IssueRecoveryInput,
  IssueRecoveryResult,
} from "@/features/shell/model/ShellTypes";

/**
 * Contrato da camada de dados para operações de recuperação de conta no Shell.
 */
export interface IRecoveryDataSource {
  issueRecoveryCode(input: IssueRecoveryInput): Promise<IssueRecoveryResult>;
}
