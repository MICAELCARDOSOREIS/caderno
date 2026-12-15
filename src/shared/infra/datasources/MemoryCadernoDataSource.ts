import type {
  AuthenticateInput,
  CadernoSnapshot,
  FetchSessionOptions,
  ICadernoDataSource,
  PurgeLibraryFilesInput,
} from "@/shared/model/datasources/ICadernoDataSource";
import { AuthError, ConflictError } from "@/shared/model/errors/DomainErrors";
import { INITIAL_CADERNO_STATE } from "@/shared/lib/seed";
import type { CadernoState } from "@/shared/types/domain";

const ANONYMOUS_STATE: CadernoState = {
  user: { name: "", email: "", authenticated: false },
  tasks: [],
  habits: [],
  ideas: [],
  goals: [],
  library: [],
  spaces: [],
  conversations: [],
  focus: { priorityTitle: "", priorityDescription: "", durationMinutes: 25 },
};

export class MemoryCadernoDataSource implements ICadernoDataSource {
  private snapshot: CadernoSnapshot;

  constructor(initial?: CadernoSnapshot) {
    this.snapshot = initial
      ? structuredClone(initial)
      : { state: structuredClone(ANONYMOUS_STATE), revision: 0 };
  }

  async fetchSession(options: FetchSessionOptions = {}): Promise<CadernoSnapshot> {
    if (!this.snapshot.state.user.authenticated) {
      if (options.fallbackOnUnauthorized) {
        return structuredClone(options.fallbackOnUnauthorized);
      }
      throw new AuthError("Sessão não autenticada.");
    }
    return structuredClone(this.snapshot);
  }

  async saveState(state: CadernoState, revision: number): Promise<number> {
    if (revision !== this.snapshot.revision) {
      throw new ConflictError(
        "Outra aba alterou seu Caderno. Copie as alterações antes de recarregar.",
      );
    }
    const nextRevision = revision + 1;
    this.snapshot = { state: structuredClone(state), revision: nextRevision };
    return nextRevision;
  }

  async authenticate(input: AuthenticateInput): Promise<CadernoSnapshot> {
    const email = input.email.trim().toLowerCase();
    const name = input.name?.trim() || email.split("@")[0] || "Pessoa";
    this.snapshot = {
      state: {
        ...structuredClone(INITIAL_CADERNO_STATE),
        user: { name, email, authenticated: true },
      },
      revision: this.snapshot.revision + 1,
    };
    return structuredClone(this.snapshot);
  }

  async logout(): Promise<void> {
    this.snapshot = { state: structuredClone(ANONYMOUS_STATE), revision: 0 };
  }

  async purgeLibraryFiles(input: PurgeLibraryFilesInput): Promise<CadernoSnapshot> {
    if (input.revision !== this.snapshot.revision) {
      throw new ConflictError("A biblioteca ainda está sincronizando. Aguarde e tente novamente.");
    }
    const ids = new Set(input.fileIds);
    const nextLibrary = this.snapshot.state.library.filter((item) => {
      if (!item.trashed) return true;
      if (!item.fileId) return false;
      return !ids.has(item.fileId);
    });
    this.snapshot = {
      state: { ...structuredClone(this.snapshot.state), library: nextLibrary },
      revision: this.snapshot.revision + 1,
    };
    return structuredClone(this.snapshot);
  }
}
