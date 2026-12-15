import type { Metadata } from "next";
import { LEGAL_DOCUMENTS, LegalDocumentView } from "@/features/institucional";

export const metadata: Metadata = {
  title: "Sobre o Caderno.",
  description:
    "A filosofia monocromática com seis papéis semânticos por trás do Caderno., organizador pessoal gratuito e sem anúncios.",
  icons: { icon: "/caderno-192.png", apple: "/caderno-192.png" },
  openGraph: {
    title: "Sobre o Caderno.",
    description:
      "Base monocromática com seis papéis semânticos. Nenhuma cor aparece por enfeite.",
    type: "article",
    locale: "pt_BR",
    siteName: "Caderno.",
  },
};

export default function SobrePage() {
  return <LegalDocumentView document={LEGAL_DOCUMENTS.sobre} />;
}
