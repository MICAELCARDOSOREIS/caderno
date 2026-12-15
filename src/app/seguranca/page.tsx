import type { Metadata } from "next";
import { LEGAL_DOCUMENTS, LegalDocumentView } from "@/features/institucional";

export const metadata: Metadata = {
  title: "Segurança e Seus Dados — Caderno.",
  description:
    "Proteções técnicas do Caderno.: hash scrypt, cifragem AES-256-GCM em repouso, cópia offline cifrada e controle de revisão.",
  icons: { icon: "/caderno-192.png", apple: "/caderno-192.png" },
  openGraph: {
    title: "Segurança e Seus Dados — Caderno.",
    description:
      "Conheça como senhas, sessões, backups, cópia offline e integrações de IA são protegidos no Caderno.",
    type: "article",
    locale: "pt_BR",
    siteName: "Caderno.",
  },
};

export default function SegurancaPage() {
  return <LegalDocumentView document={LEGAL_DOCUMENTS.seguranca} />;
}
