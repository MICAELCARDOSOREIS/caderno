import type { Metadata } from "next";
import { LEGAL_DOCUMENTS, LegalDocumentView } from "@/features/institucional";

export const metadata: Metadata = {
  title: "Termos de Uso — Caderno.",
  description:
    "Condições de uso do Caderno., propriedade integral do seu conteúdo, recuperação de conta e limites técnicos.",
  icons: { icon: "/caderno-192.png", apple: "/caderno-192.png" },
  openGraph: {
    title: "Termos de Uso — Caderno.",
    description:
      "Tudo o que você escreve continua sendo seu. Regras diretas sobre conta, exportação e uso opcional de IA.",
    type: "article",
    locale: "pt_BR",
    siteName: "Caderno.",
  },
};

export default function TermosPage() {
  return <LegalDocumentView document={LEGAL_DOCUMENTS.termos} />;
}
