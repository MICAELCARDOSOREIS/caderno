import type {
  AuthenticateInput,
  CadernoSnapshot,
  FetchSessionOptions,
  ICadernoDataSource,
  PurgeLibraryFilesInput,
} from "@/shared/model/datasources/ICadernoDataSource";
import { AuthError, ValidationError } from "@/shared/model/errors/DomainErrors";
import type { CadernoState } from "@/shared/types/domain";
import type { ICadernoSyncUseCases } from "@/shared/usecase/ICadernoSyncUseCases";

export class CadernoSyncUseCases implements ICadernoSyncUseCases {
  constructor(private readonly dataSource: ICadernoDataSource) {}

  async loadSession(options?: FetchSessionOptions): Promise<CadernoSnapshot> {
    return this.dataSource.fetchSession(options);
  }

  async saveState(state: CadernoState, revision: number): Promise<number> {
    if (!state.user.authenticated) {
      throw new AuthError("Entre na conta para salvar alterações.");
    }
    if (!Number.isSafeInteger(revision) || revision < 0) {
      throw new ValidationError("Revisão inválida para salvamento.");
    }
    return this.dataSource.saveState(state, revision);
  }

  async authenticate(input: AuthenticateInput): Promise<CadernoSnapshot> {
    if (!input.email.trim()) {
      throw new ValidationError("Informe um e-mail válido.");
    }
    if (!input.password) {
      throw new ValidationError("Informe sua senha.");
    }
    return this.dataSource.authenticate(input);
  }

  async logout(): Promise<void> {
    return this.dataSource.logout();
  }

  async purgeLibraryFiles(input: PurgeLibraryFilesInput): Promise<CadernoSnapshot> {
    if (!input.ownerEmail.trim()) {
      throw new AuthError("Entre na conta para esvaziar a lixeira.");
    }
    if (!Number.isSafeInteger(input.revision) || input.revision < 0) {
      throw new ValidationError("Revisão inválida ao esvaziar a lixeira.");
    }
    return this.dataSource.purgeLibraryFiles(input);
  }
}
