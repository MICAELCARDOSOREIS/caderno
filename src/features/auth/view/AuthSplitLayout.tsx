import Link from "next/link";
import React from "react";

interface AuthSplitLayoutProps {
  children: React.ReactNode;
}

/**
 * Layout dividido 50/50 das telas de autenticação:
 * painel esquerdo escuro editorial (CADERNO.) e painel direito claro (#FFFFFF).
 */
export function AuthSplitLayout({ children }: AuthSplitLayoutProps) {
  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2 bg-[var(--surface-light-bg)] text-[var(--text-light-primary)]">
      {/* Painel esquerdo escuro com textura editorial */}
      <aside
        aria-label="Identidade Caderno"
        className="relative overflow-hidden bg-[#121212] text-[var(--text-dark-primary)] px-6 py-4 sm:px-12 sm:py-10 flex flex-col justify-between min-h-[156px] lg:min-h-screen"
      >
        {/* Camadas sutis de papel escuro em diagonal */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-80"
          style={{
            background:
              "linear-gradient(155deg, #191919 0%, #121212 42%, #181818 42.3%, #111111 75%, #161616 75.3%, #0e0e0e 100%)",
          }}
        />

        {/* Cabeçalho do painel esquerdo */}
        <div className="relative z-10 flex items-center justify-between gap-4">
          <Link
            href="/"
            className="text-lg font-bold tracking-[-0.02em] text-[var(--text-dark-primary)] hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
          >
            Caderno.
          </Link>
          <span className="text-xs sm:text-sm text-[var(--text-dark-secondary)]">
            Organizador pessoal
          </span>
        </div>

        {/* Rodapé do painel esquerdo */}
        <div className="relative z-10 mt-3 sm:mt-7 lg:mt-0">
          <p className="text-base sm:text-xl font-normal leading-snug text-[var(--text-dark-primary)] max-w-[22rem]">
            Um espaço calmo para seu foco, sua agenda e seus hábitos.
          </p>
          <p
            aria-hidden="true"
            className="mt-2 sm:mt-5 font-extrabold tracking-[-0.04em] leading-[0.86] text-[var(--text-dark-primary)] select-none text-[clamp(2.75rem,7.2vw,6.25rem)]"
          >
            CADERNO.
          </p>
        </div>
      </aside>

      {/* Painel direito claro com formulário */}
      <main className="bg-[var(--surface-light-bg)] text-[var(--text-light-primary)] px-6 py-5 sm:px-12 sm:py-10 flex flex-col">
        <div className="flex justify-end">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm text-[var(--text-light-primary)] hover:opacity-70 transition-opacity focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#111111]"
          >
            <span aria-hidden="true">←</span>
            <span>Voltar ao início</span>
          </Link>
        </div>

        <div className="flex-1 flex items-center justify-center py-6 lg:py-0">
          <div className="w-full max-w-[440px]">{children}</div>
        </div>
      </main>
    </div>
  );
}
