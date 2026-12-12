import type { Metadata } from "next";
import { HabitosView } from "@/features/habitos";

export const metadata: Metadata = {
  title: "Hábitos — Caderno.",
  description: "Acompanhe pequenas metas que fazem parte da sua rotina.",
};

export default function HabitosPage() {
  return <HabitosView />;
}
