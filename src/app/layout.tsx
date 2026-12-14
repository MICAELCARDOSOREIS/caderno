import { InstallListener } from "@/features/shell";
import type { Metadata } from "next";
import { Inter, Kalam } from "next/font/google";
import "./globals.css";
import { CadernoProvider } from "@/shared/lib/caderno-store";

const handwriting = Kalam({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-note",
  display: "swap",
  preload: false,
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  manifest: "/manifest.webmanifest",
  icons: { apple: "/caderno-192.png" },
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
    <html lang="pt-BR" className={`${inter.variable} ${handwriting.variable}`}>
      <body>
        <CadernoProvider><InstallListener />{children}</CadernoProvider>
      </body>
    </html>
  );
}
