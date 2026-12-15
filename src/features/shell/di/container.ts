import { sharedContainer } from "@/shared/di/container";
import { HttpRecoveryDataSource } from "@/features/shell/infra/HttpRecoveryDataSource";
import { MemoryRecoveryDataSource } from "@/features/shell/infra/MemoryRecoveryDataSource";
import type { IRecoveryDataSource } from "@/features/shell/model/IRecoveryDataSource";
import type { IShellUseCases } from "@/features/shell/usecase/IShellUseCases";
import { ShellUseCases } from "@/features/shell/usecase/ShellUseCases";

function createRecoveryDataSource(): IRecoveryDataSource {
  if (sharedContainer.mode === "memory") {
    return new MemoryRecoveryDataSource();
  }
  return new HttpRecoveryDataSource(sharedContainer.httpClient);
}

const recoveryDataSource: IRecoveryDataSource = createRecoveryDataSource();

/**
 * Instância única dos casos de uso do Shell composta pelo container da feature.
 */
export const shellUseCases: IShellUseCases = new ShellUseCases(
  recoveryDataSource,
);
