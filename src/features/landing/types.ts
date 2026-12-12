export type PreviewFilter = "tudo" | "trabalho" | "pessoal";

export interface PreviewAgendaItem {
  id: string;
  title: string;
  subtitle: string;
  time: string;
  category: "trabalho" | "pessoal";
  completed: boolean;
}

export interface PreviewHabit {
  id: string;
  label: string;
  completed: boolean;
}

export interface FeatureResource {
  id: string;
  title: string;
  description: string;
  items: string[];
}

export interface ColorRoleDoc {
  id: "focus" | "work" | "personal" | "habit" | "done" | "urgent";
  name: string;
  description: string;
  example: string;
  task: string;
  exampleColor: string;
}
