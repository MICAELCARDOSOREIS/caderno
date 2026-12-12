import type { Metadata } from "next";
import { FocoView } from "@/features/foco";

export const metadata: Metadata = {
  title: "Foco do Dia — Caderno.",
  description:
    "Uma prioridade de cada vez. Reserve alguns minutos para o que importa.",
};

export default function FocoPage() {
  return <FocoView />;
}
