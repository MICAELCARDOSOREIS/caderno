import { z } from "zod";

export const blockLabels = {
  slides: "Slides", sheet: "Planilha", chart: "Gráfico", database: "Banco de dados",
  calendar: "Calendário", prototype: "Protótipo", wireframe: "Wireframe",
  storyboard: "Storyboard", moodboard: "Moodboard", media: "Mídia",
  math: "Matemática", code: "Código", geo: "Mapa geográfico", hierarchy: "Organograma",
  study: "Caderno de estudo", quiz: "Simulado", glossary: "Glossário",
  errors: "Caderno de erros", formulas: "Caderno de fórmulas", schedule: "Cronograma",
} as const;
export type BlockKind = keyof typeof blockLabels;
export const workspaceBlockSchema = z.object({
  kind: z.enum(Object.keys(blockLabels) as [BlockKind, ...BlockKind[]]),
  rows: z.array(z.array(z.string().max(50000)).max(26)).max(200),
  variant: z.string().max(80).optional(),
});
export type WorkspaceBlock = z.infer<typeof workspaceBlockSchema>;
export function isBlockKind(value: string): value is BlockKind {
  return Object.hasOwn(blockLabels, value);
}
