import type { AgendaTask, CadernoState } from "@/shared/types/domain";
import type {
  BackupFileExport,
  ParsedBackupResult,
} from "@/features/shell/model/backupSchema";
import type {
  CreateSpaceInput,
  DueTaskNotification,
  IssueRecoveryInput,
  IssueRecoveryResult,
  QuickSearchSelectionTarget,
  SearchResult,
  ShellPreferences,
} from "@/features/shell/model/ShellTypes";

/**
 * Contrato dos casos de uso puros da feature Shell.
 */
export interface IShellUseCases {
  buildBackupExportJson(
    state: CadernoState,
    options?: { todayISO?: string; exportedAt?: string },
  ): BackupFileExport;
  buildMarkdownSummary(
    state: CadernoState,
    todayISO?: string,
  ): BackupFileExport;
  parseAndValidateBackup(
    rawJson: string,
    currentState: CadernoState,
    fileSizeBytes?: number,
  ): ParsedBackupResult;

  buildSearchItems(state: CadernoState): SearchResult[];
  filterSearchResults(items: SearchResult[], query: string): SearchResult[];
  resolveSearchSelection(item: SearchResult): QuickSearchSelectionTarget;

  validateCreateSpace(input: CreateSpaceInput): CreateSpaceInput;

  validateRecoveryPassword(password: string): string;
  issueRecoveryCode(input: IssueRecoveryInput): Promise<IssueRecoveryResult>;

  sortNavItemsByFirst<T extends { href: string }>(
    items: readonly T[],
    firstHref: string,
  ): T[];
  formatShortcutLabel(shortcut: string): string;
  findDueTaskNotifications(
    tasks: AgendaTask[],
    todayISO: string,
    hhmm: string,
    alreadyNotifiedKeys: ReadonlySet<string>,
  ): DueTaskNotification[];
  shouldRecordCompletedFocusSession(durationMinutes: number): boolean;

  normalizePreferences(raw?: Partial<ShellPreferences> | null): ShellPreferences;
  getPreferencesStorageKey(email: string): string;
}
