import { workspaceBlockSchema } from "@/shared/lib/workspace-block";
import { z } from "zod";
import { actionSchema } from "@/shared/lib/assistant-actions";
import { boardLayoutSchema, boardMarkSchema, graphLink, studioSchema } from "@/shared/lib/studio";
import { artSchema, diarySchema, journalsSchema } from "@/shared/types/diary";
import { readingStates } from "@/shared/types/domain";

const text = z.string();
const id = text.min(1);
const flag = z.boolean();
const number = z.number();
const category = z.enum(["work", "personal"]);
const task = { id, title: text, completed: flag };
const spaceId = id.optional();
const goalId = id.optional();
const time = text.regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const link = text.regex(/^https?:\/\//i);

export const MAX_BACKUP_FILE_BYTES = 15_000_000;
export const MAX_ACCOUNT_STATE_BYTES = 4_999_900;

export const backupSchema = z.object({
  version: z.literal(1),
  diary: diarySchema,
  journals: journalsSchema,
  links: z.array(graphLink).optional(),
  tasks: z.array(
    z.object({
      ...task,
      subtitle: text,
      category,
      date: z.iso.date(),
      time,
      goalId,
      spaceId,
      urgent: flag.optional(),
      recurrence: z.enum(["none", "daily", "weekly", "monthly"]).optional(),
      monthDay: number.int().min(1).max(31).optional(),
      inProgress: flag.optional(),
      subtasks: z.array(z.object(task)).optional(),
    }),
  ),
  habits: z.array(
    z.object({
      id,
      title: text,
      description: text,
      frequency: z.enum(["Diário", "Semanal"]),
      completedToday: flag,
      dates: z.array(text).optional(),
      goalId,
    }),
  ),
  ideas: z.array(
    z.object({
      id,
      title: text,
      content: text,
      category,
      pinned: flag,
      draft: flag,
      dateLabel: text,
      spaceId,
    }),
  ),
  goals: z.array(
    z.object({
      id,
      title: text,
      description: text,
      badgeLabel: z.enum(["Projeto", "Foco", "Leitura"]),
      role: z.enum(["work", "focus", "personal"]),
      current: number,
      target: number.positive(),
      unitLabel: text,
      spaceId,
    }),
  ),
  spaces: z.array(
    z.object({
      id,
      slug: text,
      name: text,
      icon: z.enum(["projetos", "ideias", "metas", "leitura"]),
      notes: z.array(z.object({ id, text, completed: flag })).optional(),
    }),
  ),
  library: z.array(
    z.object({
      boardId: id.optional(),
      boardDocument: z.object({
        title: text.trim().min(1).max(180),
        pages: z.array(text).min(1),
        width: number.min(280).max(1600),
        x: number.nonnegative().optional(),
        y: number.nonnegative(),
      }).optional(),
      block: workspaceBlockSchema.optional(),
      position: z.object({ x: number, y: number }).optional(),
      typography: z.object({
        font: z.enum(["sans-serif", "serif", "monospace"]).optional(),
        size: number.min(10).max(48).optional(),
        align: z.enum(["left", "center", "right", "justify"]).optional(),
        spacing: number.min(1).max(3).optional(),
      }).optional(),
      sheetWidth: number.min(280).max(1600).optional(),
      layout: boardLayoutSchema.optional(),
      mark: boardMarkSchema.optional(),
      sticky: flag.optional(),
      studio: studioSchema.optional(),
      id,
      title: text,
      type: z.enum(["Livro", "Link", "Documento"]),
      subtitle: text,
      addedLabel: text,
      spaceId,
      url: link.optional(),
      cover: text.regex(/^https:\/\//i).optional(),
      fileId: text.regex(/^[a-f0-9]{64}$/).optional(),
      fileName: text.optional(),
      content: text.optional(),
      author: text.optional(),
      collection: text.optional(),
      favorite: flag.optional(),
      pinned: flag.optional(),
      trashed: flag.optional(),
      archived: flag.optional(),
      accessed: number.optional(),
      editedAt: number.optional(),
      isBoard: flag.optional(),
      truncated: flag.optional(),
      notes: text.optional(),
      tags: z.array(text).optional(),
      highlights: z.array(text).optional(),
      page: number.optional(),
      pages: number.optional(),
      year: number.optional(),
      rating: number.optional(),
      reading: z.enum(readingStates).optional(),
      related: z.array(id).optional(),
      versions: z
        .array(z.object({ savedAt: number, title: text, content: text }))
        .max(5)
        .optional(),
      reviews: z
        .array(
          z.object({
            id,
            question: text.min(1),
            answer: text.min(1),
            due: z.iso.date(),
            step: number.int().min(0).max(5),
          }),
        )
        .optional(),
      bookmarks: z.array(number.int().positive()).optional(),
      stickyNotes: z
        .array(
          z.object({
            id,
            text,
            createdAt: text,
            quote: text.optional(),
            x: number.optional(),
            y: number.optional(),
            color: z.enum(["focus", "habit", "personal", "work"]),
          }),
        )
        .optional(),
    }),
  ),
  conversations: z.array(
    z.object({
      id,
      title: text,
      dateLabel: text,
      messages: z.array(
        z.object({
          art: artSchema.optional(),
          id,
          sender: z.enum(["user", "assistant"]),
          content: text,
          timestamp: text,
          source: text.optional(),
          proposals: z
            .array(
              z.object({
                action: actionSchema,
                status: z.enum(["applied", "dismissed"]).optional(),
                error: text.optional(),
              }),
            )
            .optional(),
          suggestedTask: z
            .object({
              title: text,
              subtitle: text,
              category,
              time,
              applied: flag.optional(),
            })
            .optional(),
        }),
      ),
    }),
  ),
  focus: z.object({
    priorityTitle: text,
    priorityDescription: text,
    durationMinutes: number.positive(),
    goalId,
    sessions: z
      .array(
        z.object({
          id,
          date: text,
          minutes: number,
          label: text,
          goalId,
        }),
      )
      .optional(),
  }),
});

export type BackupData = z.infer<typeof backupSchema>;

export type BackupExportPayload = BackupData & {
  exportedAt: string;
};

export interface BackupFileExport {
  filename: string;
  content: string;
  mimeType: string;
}

export interface BackupSummary {
  tasksCount: number;
  libraryCount: number;
  conversationsCount: number;
  diaryPagesCount: number | null;
  journalsCount: number | null;
}

export interface ParsedBackupResult {
  data: BackupData;
  summary: BackupSummary;
}
