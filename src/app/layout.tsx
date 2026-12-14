import { InstallListener } from "@/features/shell";
import type { Metadata } from "next";
import { Host_Grotesk, Inter, JetBrains_Mono, Kalam } from "next/font/google";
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

const hostGrotesk = Host_Grotesk({
  weight: ["400", "500", "600", "700"],
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  weight: ["400", "500", "600"],
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  manifest: "/manifest.webmanifest",
  icons: { apple: "/caderno-192.png" },
  title: "Caderno. — Organizador pessoal",
  description:
    "Organizador pessoal para foco, agenda em linha, hábitos diários, biblioteca e mapas mentais em uma conta gratuita.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="pt-BR"
      className={`${inter.variable} ${hostGrotesk.variable} ${jetbrainsMono.variable} ${handwriting.variable}`}
    >
      <body>
        <CadernoProvider><InstallListener />{children}</CadernoProvider>
      </body>
    </html>
  );
}
