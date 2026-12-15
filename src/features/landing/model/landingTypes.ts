export type PreviewFilter = "tudo" | "trabalho" | "pessoal";

export type PreviewViewId = "hoje" | "diario" | "estudio" | "chat";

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

export interface PreviewStats {
  completedHabits: number;
  habitPercent: number;
  completedCount: number;
  pendingAgendaCount: number;
}

export interface FeatureResource {
  id: "diario" | "foco" | "agenda" | "habitos" | "biblioteca" | "chat";
  eyebrow: string;
  title: string;
  description: string;
  meta: string;
  role: "focus" | "work" | "personal" | "habit";
  featured?: boolean;
}

export interface FaqItem {
  number: string;
  question: string;
  answer: string;
}

export interface HowItWorksStep {
  number: string;
  role: "focus" | "work" | "habit";
  title: string;
  description: string;
}

export interface ProofPillar {
  number: string;
  title: string;
  detail: string;
  role: "focus" | "work" | "personal" | "habit";
}

export interface ColorRoleDoc {
  id: "focus" | "work" | "personal" | "habit" | "done" | "urgent";
  name: string;
  hex: string;
  description: string;
  rule: string;
  example: string;
  task: string;
  exampleColor: string;
}

export interface MindNode {
  id: "foco" | "agenda" | "diario" | "habitos";
  label: string;
  tag: string;
  detail: string;
  stroke: string;
  ink: string;
  bg: string;
  y: number;
}
