import type { Metadata } from "next";
import { LEGAL_DOCUMENTS, LegalDocumentView } from "@/features/institucional";

export const metadata: Metadata = {
  title: "Política de Cookies — Caderno.",
  description:
    "Inventário exato do cookie essencial de sessão e do armazenamento local do Caderno. — sem rastreadores publicitários.",
  icons: { icon: "/caderno-192.png", apple: "/caderno-192.png" },
  openGraph: {
    title: "Política de Cookies — Caderno.",
    description:
      "Apenas o cookie essencial de autenticação e o armazenamento local necessário para preferências e cópia offline.",
    type: "article",
    locale: "pt_BR",
    siteName: "Caderno.",
  },
};

export default function CookiesPage() {
  return <LegalDocumentView document={LEGAL_DOCUMENTS.cookies} />;
}
