import type { Metadata } from "next";
import { LEGAL_DOCUMENTS, LegalDocumentView } from "@/features/institucional";

export const metadata: Metadata = {
  title: "Política de Privacidade — Caderno.",
  description:
    "Como o Caderno. trata, protege, cifra e permite exportar seus dados pessoais em conformidade com a LGPD.",
  icons: { icon: "/caderno-192.png", apple: "/caderno-192.png" },
  openGraph: {
    title: "Política de Privacidade — Caderno.",
    description:
      "Coleta mínima, Diário isolado da IA, cifragem em repouso e exportação livre em JSON e Markdown.",
    type: "article",
    locale: "pt_BR",
    siteName: "Caderno.",
  },
};

export default function PrivacidadePage() {
  return <LegalDocumentView document={LEGAL_DOCUMENTS.privacidade} />;
}
