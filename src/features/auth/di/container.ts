import { sharedContainer } from "@/shared/di/container";
import {
  CadernoStoreAuthDataSource,
  type StoreLoginFn,
} from "@/features/auth/infra/CadernoStoreAuthDataSource";
import { HttpAuthDataSource } from "@/features/auth/infra/HttpAuthDataSource";
import { MemoryAuthDataSource } from "@/features/auth/infra/MemoryAuthDataSource";
import type { IAuthDataSource } from "@/features/auth/model/IAuthDataSource";
import { AuthUseCases } from "@/features/auth/usecase/AuthUseCases";
import type { IAuthUseCases } from "@/features/auth/usecase/IAuthUseCases";

function createAuthDataSource(): IAuthDataSource {
  if (sharedContainer.mode === "memory") {
    return new MemoryAuthDataSource();
  }
  return new HttpAuthDataSource(sharedContainer.httpClient);
}

const authDataSource: IAuthDataSource = createAuthDataSource();

/**
 * Instância única dos casos de uso de autenticação composta pelo container da feature.
 */
export const authUseCases: IAuthUseCases = new AuthUseCases(authDataSource);

/**
 * Resolve os casos de uso opcionalmente sincronizados com o store global do Caderno
 * no modo HTTP, mantendo o modo em memória isolado para testes.
 */
export function resolveAuthUseCases(storeLogin?: StoreLoginFn): IAuthUseCases {
  if (!storeLogin || sharedContainer.mode === "memory") {
    return authUseCases;
  }
  return new AuthUseCases(
    new CadernoStoreAuthDataSource(storeLogin, authDataSource),
  );
}
