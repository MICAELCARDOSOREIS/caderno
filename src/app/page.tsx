import type { Metadata } from "next";
import { LandingPage } from "@/features/landing";

export const metadata: Metadata = {
  title: "Caderno. — Foco, agenda, diário e estudos em um só lugar",
  description:
    "Organizador pessoal monocromático para foco de 25 minutos, agenda 24h, hábitos diários, diário em caderno, biblioteca com mapas mentais e backup livre.",
  icons: {
    icon: "/caderno-192.png",
    apple: "/caderno-192.png",
  },
  openGraph: {
    title: "Caderno. — Foco, agenda, diário e estudos em um só lugar",
    description:
      "Planeje o dia, mantenha hábitos, escreva no diário pautado e organize estudos sem ruído visual. Grátis para começar.",
    type: "website",
    locale: "pt_BR",
    siteName: "Caderno.",
    images: [
      {
        url: "/landing/editorial-desk.png",
        width: 1200,
        height: 675,
        alt: "Caderno. — Foco, agenda, diário e estudos em um só lugar",
      },
    ],
  },
};

export default function HomePage() {
  return <LandingPage />;
}
