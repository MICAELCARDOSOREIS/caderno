import type { Metadata } from "next";
import { HelpCenterView } from "@/features/institucional";

export const metadata: Metadata = {
  title: "Central de Ajuda — Caderno.",
  description:
    "Guias passo a passo e solução de problemas para Foco, Agenda, Diário, Hábitos, Biblioteca, Chat IA, recuperação de conta e offline.",
  icons: { icon: "/caderno-192.png", apple: "/caderno-192.png" },
  openGraph: {
    title: "Central de Ajuda — Caderno.",
    description:
      "Encontre rapidamente como usar cada recurso do Caderno. e resolver dúvidas comuns.",
    type: "website",
    locale: "pt_BR",
    siteName: "Caderno.",
  },
};

export default function AjudaPage() {
  return <HelpCenterView />;
}
