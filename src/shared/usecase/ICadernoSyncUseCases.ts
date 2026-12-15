import type {
  AuthenticateInput,
  CadernoSnapshot,
  FetchSessionOptions,
  PurgeLibraryFilesInput,
} from "@/shared/model/datasources/ICadernoDataSource";
import type { CadernoState } from "@/shared/types/domain";

export interface ICadernoSyncUseCases {
  loadSession(options?: FetchSessionOptions): Promise<CadernoSnapshot>;
  saveState(state: CadernoState, revision: number): Promise<number>;
  authenticate(input: AuthenticateInput): Promise<CadernoSnapshot>;
  logout(): Promise<void>;
  purgeLibraryFiles(input: PurgeLibraryFilesInput): Promise<CadernoSnapshot>;
}
