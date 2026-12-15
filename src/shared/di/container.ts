import { HttpCadernoDataSource } from "@/shared/infra/datasources/HttpCadernoDataSource";
import { MemoryCadernoDataSource } from "@/shared/infra/datasources/MemoryCadernoDataSource";
import { httpClient, type IHttpClient } from "@/shared/infra/http/httpClient";
import type { ICadernoDataSource } from "@/shared/model/datasources/ICadernoDataSource";
import { CadernoSyncUseCases } from "@/shared/usecase/CadernoSyncUseCases";
import type { ICadernoSyncUseCases } from "@/shared/usecase/ICadernoSyncUseCases";

export type DataSourceMode = "http" | "memory";

/**
 * Resolve o modo de infraestrutura compartilhada conforme ambiente.
 * Mantém fallback seguro para `memory` quando configurado explicitamente via variável pública.
 */
export function resolveDataSourceMode(): DataSourceMode {
  if (process.env.NEXT_PUBLIC_DATA_SOURCE === "memory") {
    return "memory";
  }
  return "http";
}

export interface SharedContainer {
  readonly mode: DataSourceMode;
  readonly httpClient: IHttpClient;
  readonly cadernoDataSource: ICadernoDataSource;
  readonly cadernoSyncUseCases: ICadernoSyncUseCases;
}

const mode = resolveDataSourceMode();
const cadernoDataSource: ICadernoDataSource =
  mode === "memory" ? new MemoryCadernoDataSource() : new HttpCadernoDataSource(httpClient);
const cadernoSyncUseCases: ICadernoSyncUseCases = new CadernoSyncUseCases(cadernoDataSource);

/**
 * Composition Root compartilhado (`src/shared/`).
 * Regra de fronteira: `src/shared` nunca importa `src/features/*`; cada feature compõe
 * seus próprios DataSources/UseCases em `src/features/<feature>/di/container.ts`.
 */
export const sharedContainer: SharedContainer = {
  mode,
  httpClient,
  cadernoDataSource,
  cadernoSyncUseCases,
};
