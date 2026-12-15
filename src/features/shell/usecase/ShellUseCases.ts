import { getTodayISO } from "@/shared/lib/date";
import { ValidationError } from "@/shared/model/errors/DomainErrors";
import type { AgendaTask, CadernoState } from "@/shared/types/domain";
import {
  backupSchema,
  MAX_ACCOUNT_STATE_BYTES,
  MAX_BACKUP_FILE_BYTES,
  type BackupExportPayload,
  type BackupFileExport,
  type ParsedBackupResult,
} from "@/features/shell/model/backupSchema";
import type { IRecoveryDataSource } from "@/features/shell/model/IRecoveryDataSource";
import {
  DEFAULT_SHELL_PREFERENCES,
  SCREEN_RESULTS,
  SHELL_FIRST_MODULE_OPTIONS,
  VALID_SPACE_ICONS,
  type CreateSpaceInput,
  type DueTaskNotification,
  type IssueRecoveryInput,
  type IssueRecoveryResult,
  type QuickSearchSelectionTarget,
  type SearchResult,
  type ShellPreferences,
} from "@/features/shell/model/ShellTypes";
import type { IShellUseCases } from "@/features/shell/usecase/IShellUseCases";

const ALLOWED_THEMES = new Set(["claro", "grafite", "preto", "contraste"]);
const ALLOWED_SHORTCUTS = new Set(["k", "j", "off"]);
const ALLOWED_FIRST_MODULES = new Set(
  SHELL_FIRST_MODULE_OPTIONS.map((item) => item.href),
);
const MIN_RECOVERY_PASSWORD_LENGTH = 8;
const MAX_RECOVERY_PASSWORD_LENGTH = 256;

function foldSearchText(value: string): string {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

/**
 * Implementação pura dos casos de uso da feature Shell.
 * Livre de React, Next.js e chamadas diretas a `fetch`.
 */
export class ShellUseCases implements IShellUseCases {
  constructor(private readonly recoveryDataSource: IRecoveryDataSource) {}

  buildBackupExportJson(
    state: CadernoState,
    options?: { todayISO?: string; exportedAt?: string },
  ): BackupFileExport {
    const today = options?.todayISO ?? getTodayISO();
    const payload: BackupExportPayload = {
      version: 1,
      links: state.links,
      exportedAt: options?.exportedAt ?? new Date().toISOString(),
      tasks: state.tasks,
      habits: state.habits,
      ideas: state.ideas,
      diary: state.diary,
      journals: state.journals,
      goals: state.goals,
      library: state.library,
      spaces: state.spaces,
      conversations: state.conversations,
      focus: state.focus,
    };

    return {
      filename: `caderno-backup-${today}.json`,
      content: JSON.stringify(payload, null, 2),
      mimeType: "application/json",
    };
  }

  buildMarkdownSummary(
    state: CadernoState,
    todayISO?: string,
  ): BackupFileExport {
    const today = todayISO ?? getTodayISO();
    const todayTasks = state.tasks.filter((task) => task.date === today);
    const lines = [
      `# Caderno — Resumo de ${today}`,
      "",
      `## Foco do Dia`,
      `- **Prioridade:** ${state.focus.priorityTitle || "Não definida"} (${state.focus.durationMinutes} min)`,
      state.focus.priorityDescription
        ? `- **Detalhes:** ${state.focus.priorityDescription}`
        : "",
      "",
      `## Tarefas de hoje`,
      ...(todayTasks.length
        ? todayTasks.map(
            (task) =>
              `- [${task.completed ? "x" : " "}] **${task.time}** ${task.title}${task.subtitle ? ` — ${task.subtitle}` : ""}`,
          )
        : ["- Nenhuma tarefa para hoje."]),
      "",
      `## Hábitos`,
      ...(state.habits.length
        ? state.habits.map(
            (habit) =>
              `- [${habit.completedToday ? "x" : " "}] ${habit.title} (${habit.frequency})`,
          )
        : ["- Nenhum hábito cadastrado."]),
      "",
      `## Metas`,
      ...(state.goals.length
        ? state.goals.map(
            (goal) =>
              `- **${goal.title}:** ${goal.current}/${goal.target} ${goal.unitLabel}`,
          )
        : ["- Nenhuma meta cadastrada."]),
      "",
      `## Ideias recentes`,
      ...(state.ideas.slice(0, 10).length
        ? state.ideas
            .slice(0, 10)
            .map(
              (idea) =>
                `- **${idea.title}** (${idea.dateLabel})${idea.content ? `: ${idea.content}` : ""}`,
            )
        : ["- Nenhuma ideia cadastrada."]),
    ].filter((line) => line !== "");

    return {
      filename: `caderno-resumo-${today}.md`,
      content: `${lines.join("\n")}\n`,
      mimeType: "text/markdown;charset=utf-8",
    };
  }

  parseAndValidateBackup(
    rawJson: string,
    currentState: CadernoState,
    fileSizeBytes?: number,
  ): ParsedBackupResult {
    if (fileSizeBytes !== undefined && fileSizeBytes > MAX_BACKUP_FILE_BYTES) {
      throw new ValidationError(
        "Não foi possível ler o arquivo selecionado.",
        "BACKUP_FILE_TOO_LARGE",
      );
    }

    let rawParsed: unknown;
    try {
      rawParsed = JSON.parse(rawJson);
    } catch {
      throw new ValidationError(
        "Não foi possível ler o arquivo selecionado.",
        "BACKUP_INVALID_JSON",
      );
    }

    const parsed = backupSchema.safeParse(rawParsed);
    if (!parsed.success) {
      throw new ValidationError(
        "Arquivo inválido. Selecione um backup JSON gerado pelo Caderno.",
        "BACKUP_SCHEMA_INVALID",
      );
    }

    const merged = {
      ...parsed.data,
      diary: parsed.data.diary ?? currentState.diary,
      journals: parsed.data.journals ?? currentState.journals,
      user: currentState.user,
    };

    const mergedBytes = new TextEncoder().encode(JSON.stringify(merged)).length;
    if (mergedBytes > MAX_ACCOUNT_STATE_BYTES) {
      throw new ValidationError(
        "Os dados excedem o limite de 5 MB da conta.",
        "BACKUP_ACCOUNT_LIMIT",
      );
    }

    return {
      data: parsed.data,
      summary: {
        tasksCount: parsed.data.tasks.length,
        libraryCount: parsed.data.library.length,
        conversationsCount: parsed.data.conversations.length,
        diaryPagesCount: parsed.data.diary
          ? Object.keys(parsed.data.diary).length
          : null,
        journalsCount: parsed.data.journals
          ? parsed.data.journals.length
          : null,
      },
    };
  }

  buildSearchItems(state: CadernoState): SearchResult[] {
    return [
      ...SCREEN_RESULTS,
      {
        id: "settings",
        title: "Configurações",
        section: "Telas",
        subtitle: "Backup e personalização",
        href: "/configuracoes",
      },
      ...state.conversations.map((conversation) => ({
        id: `chat-${conversation.id}`,
        title: conversation.title,
        section: "Conversas",
        subtitle: conversation.dateLabel,
        body: conversation.messages.map((message) => message.content).join(" "),
        href: `/chat?conversa=${encodeURIComponent(conversation.id)}`,
      })),
      ...state.tasks.map((task) => ({
        id: `t-${task.id}`,
        title: task.title,
        body: [
          task.subtitle,
          ...(task.subtasks?.map((subtask) => subtask.title) ?? []),
        ].join(" "),
        subtitle: `${task.date} às ${task.time}`,
        section: "Tarefas",
        href: "/agenda",
      })),
      ...state.habits.map((habit) => ({
        id: `h-${habit.id}`,
        title: habit.title,
        body: habit.description,
        subtitle: habit.frequency,
        section: "Hábitos",
        href: "/habitos",
      })),
      ...state.ideas.map((idea) => ({
        id: `i-${idea.id}`,
        title: idea.title,
        body: idea.content,
        subtitle: idea.content.slice(0, 60) || idea.dateLabel,
        section: "Ideias",
        href: "/ideias",
      })),
      ...state.goals.map((goal) => ({
        id: `g-${goal.id}`,
        title: goal.title,
        body: goal.description,
        subtitle: `${goal.current}/${goal.target} ${goal.unitLabel}`,
        section: "Metas",
        href: "/metas",
      })),
      ...state.library
        .filter((item) => !item.trashed && !item.archived)
        .map((item) => ({
          id: `l-${item.id}`,
          title: item.title,
          body: [
            item.content,
            item.subtitle,
            item.notes,
            item.author,
            item.tags,
            item.reviews?.map((card) => `${card.question} ${card.answer}`),
            item.highlights,
            item.stickyNotes?.map((note) => note.text),
          ].join(" "),
          subtitle: item.type,
          section: "Biblioteca",
          href: `/biblioteca?item=${encodeURIComponent(item.id)}`,
        })),
      ...state.library
        .filter((item) => !item.trashed && !item.archived && (item.reviews?.length ?? 0) > 0)
        .flatMap((item) =>
          (item.reviews ?? []).map((card) => ({
            id: `rev-${item.id}-${card.id}`,
            title: card.question,
            body: card.answer,
            subtitle: `${item.title} · Revisão ${card.due.split("-").reverse().join("/")}`,
            section: "Flashcards",
            href: `/biblioteca?item=${encodeURIComponent(item.id)}`,
          })),
        ),
      ...Object.entries(state.diary ?? {}).flatMap(([date, entry]) => {
        const sheetsList = [
          { title: entry.title ?? "", text: entry.text ?? "" },
          ...(entry.more ?? []),
        ];
        return sheetsList
          .filter((sheet) => sheet.title.trim() || sheet.text.trim())
          .map((sheet, index) => ({
            id: `d-${date}-${index}`,
            title: sheet.title.trim() || `Diário · ${date.split("-").reverse().join("/")}`,
            body: sheet.text,
            subtitle: `${date.split("-").reverse().join("/")} · Folha ${index + 1}`,
            section: "Diário",
            href: `/diario?data=${encodeURIComponent(date)}&folha=${index + 1}`,
          }));
      }),
      ...state.spaces.map((space) => ({
        id: `s-${space.id}`,
        title: space.name,
        body: space.notes?.map((note) => note.text).join(" "),
        subtitle: `${space.notes?.length ?? 0} anotações`,
        section: "Espaços",
        href: `/espacos/${space.slug}`,
      })),
    ];
  }

  filterSearchResults(items: SearchResult[], query: string): SearchResult[] {
    const normalizedQuery = foldSearchText(query.trim());
    if (!normalizedQuery) {
      return items.slice(0, 10);
    }

    return items
      .flatMap((item): Array<{ rank: number; item: SearchResult }> => {
        if (foldSearchText(item.title).includes(normalizedQuery)) {
          return [{ rank: 0, item }];
        }
        const body = item.body ?? "";
        const matchIndex = foldSearchText(body).indexOf(normalizedQuery);
        if (matchIndex >= 0) {
          return [
            {
              rank: 1,
              item: {
                ...item,
                subtitle: body.slice(
                  Math.max(0, matchIndex - 22),
                  matchIndex + 70,
                ),
              },
            },
          ];
        }
        return foldSearchText(`${item.subtitle} ${item.section}`).includes(
          normalizedQuery,
        )
          ? [{ rank: 2, item }]
          : [];
      })
      .sort((a, b) => a.rank - b.rank)
      .slice(0, 40)
      .map((entry) => entry.item);
  }

  resolveSearchSelection(item: SearchResult): QuickSearchSelectionTarget {
    if (
      item.id.startsWith("t-") ||
      item.id.startsWith("chat-") ||
      item.id.startsWith("i-")
    ) {
      const key = item.id.startsWith("t-")
        ? "task"
        : item.id.startsWith("i-")
          ? "idea"
          : "chat";
      return {
        href: item.href,
        highlight: {
          key,
          id: item.id.slice(item.id.indexOf("-") + 1),
        },
      };
    }

    return { href: item.href };
  }

  validateCreateSpace(input: CreateSpaceInput): CreateSpaceInput {
    const name = (input.name ?? "").trim();
    if (!name) {
      throw new ValidationError(
        "Informe um nome para o espaço.",
        "EMPTY_SPACE_NAME",
      );
    }
    if (!VALID_SPACE_ICONS.includes(input.icon)) {
      throw new ValidationError(
        "Ícone de espaço inválido.",
        "INVALID_SPACE_ICON",
      );
    }
    return { name, icon: input.icon };
  }

  validateRecoveryPassword(password: string): string {
    if (
      typeof password !== "string" ||
      password.length < MIN_RECOVERY_PASSWORD_LENGTH ||
      password.length > MAX_RECOVERY_PASSWORD_LENGTH
    ) {
      throw new ValidationError(
        "Confira sua senha e a conexão e tente novamente.",
        "INVALID_RECOVERY_PASSWORD",
      );
    }
    return password;
  }

  async issueRecoveryCode(
    input: IssueRecoveryInput,
  ): Promise<IssueRecoveryResult> {
    const password = this.validateRecoveryPassword(input.password);
    return this.recoveryDataSource.issueRecoveryCode({ password });
  }

  sortNavItemsByFirst<T extends { href: string }>(
    items: readonly T[],
    firstHref: string,
  ): T[] {
    return [...items].sort(
      (a, b) => Number(b.href === firstHref) - Number(a.href === firstHref),
    );
  }

  formatShortcutLabel(shortcut: string): string {
    return shortcut === "off" ? "" : `Ctrl+${shortcut.toUpperCase()}`;
  }

  findDueTaskNotifications(
    tasks: AgendaTask[],
    todayISO: string,
    hhmm: string,
    alreadyNotifiedKeys: ReadonlySet<string>,
  ): DueTaskNotification[] {
    const due: DueTaskNotification[] = [];

    for (const task of tasks) {
      if (task.completed || task.date !== todayISO || task.time !== hhmm) {
        continue;
      }
      const key = `${task.id}-${todayISO}-${hhmm}`;
      if (alreadyNotifiedKeys.has(key)) {
        continue;
      }
      due.push({
        key,
        title: `Lembrete · ${task.time}`,
        detail: task.title,
        route: "/agenda",
        routeLabel: "Agenda",
        role: task.category,
        color:
          task.category === "personal"
            ? "var(--role-personal)"
            : "var(--role-work)",
      });
    }

    return due;
  }

  shouldRecordCompletedFocusSession(durationMinutes: number): boolean {
    return durationMinutes > 15;
  }

  normalizePreferences(
    raw?: Partial<ShellPreferences> | null,
  ): ShellPreferences {
    const theme =
      raw?.theme && ALLOWED_THEMES.has(raw.theme)
        ? raw.theme
        : DEFAULT_SHELL_PREFERENCES.theme;
    const shortcut =
      raw?.shortcut && ALLOWED_SHORTCUTS.has(raw.shortcut)
        ? raw.shortcut
        : DEFAULT_SHELL_PREFERENCES.shortcut;
    const first =
      raw?.first && ALLOWED_FIRST_MODULES.has(raw.first)
        ? raw.first
        : DEFAULT_SHELL_PREFERENCES.first;

    return { theme, shortcut, first };
  }

  getPreferencesStorageKey(email: string): string {
    return `caderno-prefs:${email}`;
  }
}
