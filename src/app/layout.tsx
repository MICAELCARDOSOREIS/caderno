import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { CadernoProvider } from "@/shared/lib/caderno-store";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Caderno. — Organizador pessoal",
  description:
    "Um espaço calmo em preto e branco para o seu foco, sua agenda e seus hábitos — onde cada cor tem uma única responsabilidade.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" className={inter.variable}>
      <body>
        <CadernoProvider>{children}</CadernoProvider>
      </body>
    </html>
  );
}
