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
  id: "foco" | "agenda" | "habitos" | "biblioteca";
  title: string;
  description: string;
}

export interface FaqItem {
  question: string;
  answer: string;
}

export interface ColorRoleDoc {
  id: "focus" | "work" | "personal" | "habit" | "done" | "urgent";
  name: string;
  description: string;
  example: string;
  task: string;
  exampleColor: string;
}
