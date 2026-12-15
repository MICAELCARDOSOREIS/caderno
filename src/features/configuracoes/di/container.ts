import { sharedContainer } from "@/shared/di/container";
import { HttpSettingsDataSource } from "@/features/configuracoes/infra/HttpSettingsDataSource";
import { MemorySettingsDataSource } from "@/features/configuracoes/infra/MemorySettingsDataSource";
import type { ISettingsDataSource } from "@/features/configuracoes/model/ISettingsDataSource";
import type { ISettingsUseCases } from "@/features/configuracoes/usecase/ISettingsUseCases";
import { SettingsUseCases } from "@/features/configuracoes/usecase/SettingsUseCases";

function createSettingsDataSource(): ISettingsDataSource {
  if (sharedContainer.mode === "memory") {
    return new MemorySettingsDataSource();
  }
  return new HttpSettingsDataSource(sharedContainer.httpClient);
}

const settingsDataSource: ISettingsDataSource = createSettingsDataSource();

/**
 * Instância única dos casos de uso de Configurações composta pelo container da feature.
 */
export const settingsUseCases: ISettingsUseCases = new SettingsUseCases(
  settingsDataSource,
);
