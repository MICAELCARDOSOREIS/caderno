import type { CadernoState } from "@/shared/types/domain";

export interface CadernoSnapshot {
  state: CadernoState;
  revision: number;
}

export interface FetchSessionOptions {
  signal?: AbortSignal;
  /** Quando definido, converte HTTP 401 em snapshot anônimo durante a hidratação inicial. */
  fallbackOnUnauthorized?: CadernoSnapshot;
}

export interface AuthenticateInput {
  email: string;
  password: string;
  name?: string;
}

export interface PurgeLibraryFilesInput {
  ownerEmail: string;
  fileIds: string[];
  revision: number;
}

export interface ICadernoDataSource {
  fetchSession(options?: FetchSessionOptions): Promise<CadernoSnapshot>;
  saveState(state: CadernoState, revision: number): Promise<number>;
  authenticate(input: AuthenticateInput): Promise<CadernoSnapshot>;
  logout(): Promise<void>;
  purgeLibraryFiles(input: PurgeLibraryFilesInput): Promise<CadernoSnapshot>;
}
