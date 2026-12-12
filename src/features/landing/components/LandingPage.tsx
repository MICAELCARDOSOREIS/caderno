import { ArrowDown, ArrowUpRight } from "lucide-react";
import { Today } from "./Today";
import Link from "next/link";
import { FocusTimer, FocusTimerProvider } from "./FocusTimer";
import { ColorGuide } from "./ColorGuide";
import styles from "./landing.module.css";
import { RECURSOS } from "../data/landing-data";
import { EditorialPaperBackdrop } from "./EditorialPaperBackdrop";
import { InteractivePreview } from "./InteractivePreview";

export function LandingPage() {
  return (
    <FocusTimerProvider>
      <LandingContent />
    </FocusTimerProvider>
  );
}

function LandingContent() {
  return (
    <div className={`${styles.page} min-h-screen bg-white text-[#111111]`}>
      <div className="relative flex min-h-svh flex-col overflow-hidden bg-[#121212] text-[#F5F5F5]">
        <EditorialPaperBackdrop />

        <header className="relative z-10 mx-auto flex w-full max-w-[1440px] items-center justify-between px-5 py-5 sm:px-10">
          <Link
            href="/"
            className="text-[18px] font-bold tracking-tight text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
          >
            Caderno.
          </Link>

          <nav aria-label="Principal" className="flex items-center gap-4 text-sm sm:gap-7">
            <a href="#recursos" className="hidden hover:underline md:block">Recursos</a>
            <Link href="/entrar" className="py-2 hover:underline">Entrar</Link>
            <Link href="/criar-conta" className="border border-white/40 px-3 py-2 text-xs font-medium transition-colors hover:bg-white hover:text-[#111111] sm:px-5 sm:text-sm">
              Começar agora
            </Link>
          </nav>
        </header>

        <section
          aria-labelledby="hero-title"
          className="relative z-10 mx-auto grid w-full max-w-[1440px] flex-1 content-between gap-7 px-5 pt-7 pb-5 sm:px-10 sm:pb-8 lg:grid-cols-[1.5fr_1fr] lg:grid-rows-[1fr_auto] lg:items-center lg:gap-x-20 lg:gap-y-8"
        >
          <div className="grid gap-5">
            <h1 id="hero-title" className="text-[clamp(2.4rem,min(5vw,9svh),5rem)] leading-[1.02] font-semibold tracking-[-0.055em] text-balance">
              Seu dia começa com uma prioridade.
            </h1>
            <p className="max-w-lg text-pretty text-base leading-relaxed text-[#B5B5B2]">
              Escolha uma tarefa para os próximos 25 minutos. Mantenha a agenda e os hábitos à vista enquanto você se concentra.
            </p>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-sm font-medium">
              <Link href="/criar-conta" className="inline-flex items-center gap-4 bg-white px-5 py-3.5 text-[#111111] transition-colors hover:bg-[#E4E4E2]">
                Criar meu caderno <ArrowUpRight size={17} aria-hidden="true" />
              </Link>
              <a href="#previa" className="inline-flex items-center gap-2 py-3 hover:underline">
                Explorar prévia ao vivo <ArrowDown size={16} aria-hidden="true" />
              </a>
            </div>
          </div>

          <aside aria-label="Exemplo de rotina" className="grid gap-5 border-y border-white/25 bg-[#121212]/70 px-4 py-5 sm:px-7 sm:py-7">
            <div className="flex min-h-5 flex-wrap justify-between gap-2 text-sm text-[#B5B5B2]">
              <strong className="text-white">Hoje</strong>
              <Today />
            </div>
            <div className="grid gap-1 border-y border-white/15 py-5">
              <span className="text-xs font-medium text-(--role-focus)">Foco do Dia</span>
              <div className="flex flex-wrap items-center justify-between gap-x-2 text-lg font-medium tracking-tight">
                Revisar proposta
                <FocusTimer compact />
              </div>
            </div>
            <ul className="grid gap-3 text-sm">
              <li className="flex gap-5"><span className="font-mono text-(--role-work)"><span className="sr-only">Trabalho </span>14:00</span>Enviar relatório</li>
              <li className="flex gap-5"><span className="font-mono text-(--role-personal)"><span className="sr-only">Pessoal </span>18:30</span>Fazer compras</li>
            </ul>
          </aside>

          <svg
            aria-hidden="true"
            viewBox="0 0 500 84"
            className="block w-full fill-white font-extrabold lg:col-span-2"
          >
            <text x="-4" y="78" fontSize="100" letterSpacing="-5" textLength="504" lengthAdjust="spacingAndGlyphs">
              CADERNO.
            </text>
          </svg>
        </section>
      </div>

      <main>
        <section
          id="previa"
          aria-labelledby="previa-heading"
          className="mx-auto max-w-[1200px] px-5 pt-12 pb-4 sm:px-10 sm:pt-20"
        >
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="lg:col-span-3">
              <span className="text-sm font-medium text-[#111111] underline decoration-[#111111]/40 underline-offset-4">
                Prévia interativa
              </span>
            </div>

            <div className="min-w-0 lg:col-span-9">
              <h2
                id="previa-heading"
                className="max-w-[680px] text-[2rem] leading-[1.12] font-semibold tracking-[-0.025em] text-[#111111] sm:text-[2.5rem]"
              >
                Experimente um dia no Caderno.
              </h2>
              <p className="mt-4 text-[14px] text-[#5C5C5A]">
                Inicie o cronômetro, filtre compromissos ou marque um hábito. Você pode testar tudo aqui sem criar conta.
              </p>

              <InteractivePreview />
            </div>
          </div>
        </section>



        {/* Seção Clara: Recursos */}
        <section
          id="recursos"
          aria-labelledby="recursos-heading"
          className="mx-auto max-w-[1200px] px-6 py-14 sm:px-10 sm:py-20"
        >
          <div className="mb-8">
            <h2
              id="recursos-heading"
              className="text-sm font-medium text-[#111111] underline decoration-[#111111]/40 underline-offset-4"
            >
              Recursos
            </h2>
          </div>

          <div className="grid grid-cols-1 border-t border-[#E4E4E2] md:grid-cols-3 md:divide-x md:divide-[#E4E4E2]">
            {RECURSOS.map((recurso, index) => (
              <div
                key={recurso.id}
                className={`py-5 md:py-10 ${
                  index === 0
                    ? "md:pr-8"
                    : index === 1
                      ? "border-t border-[#E4E4E2] md:border-t-0 md:px-8"
                      : "border-t border-[#E4E4E2] md:border-t-0 md:pl-8"
                }`}
              >
                <h3 className="text-[1.75rem] font-semibold tracking-[-0.02em] text-[#111111]">
                  {recurso.title}
                </h3>
                <p className="mt-3 min-h-[60px] text-sm leading-[1.5] text-[#5C5C5A]">
                  {recurso.description}
                </p>

                <div className="mt-8">
                  <p className="pb-3 text-xs font-medium text-[#60605E]">
                    Inclui
                  </p>
                  <ul className="divide-y divide-[#E4E4E2] border-y border-[#E4E4E2]">
                    {recurso.items.map((item) => (
                      <li
                        key={item}
                        className="py-2.5 text-sm text-[#111111]"
                      >
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>
        </section>

        <ColorGuide />

        {/* CTA Final Escuro */}
        <section
          aria-labelledby="cta-heading"
          className="relative overflow-hidden bg-[#121212] text-white"
        >
          <EditorialPaperBackdrop />
          <div className="relative z-10 mx-auto flex w-full max-w-[1440px] flex-col justify-between gap-8 px-6 py-14 sm:flex-row sm:items-end sm:px-10 sm:py-28">
            <h2
              id="cta-heading"
              className="max-w-[520px] text-[2.25rem] leading-[1.05] font-bold tracking-[-0.03em] text-white sm:text-[3.5rem]"
            >
              Vamos organizar seu dia com clareza.
            </h2>

            <Link
              href="/hoje"
              className="inline-flex shrink-0 items-center gap-2.5 self-start bg-white px-4 py-2.5 text-sm font-medium text-[#111111] transition-colors hover:bg-[#EAEAE8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:self-end"
            >
              <span>Abrir meu Caderno</span>
              <span
                aria-hidden="true"
                className="h-3 w-3 shrink-0 bg-[#111111]"
              />
            </Link>
          </div>
        </section>


      </main>

      {/* Footer Claro */}
      <footer className="bg-white text-[#111111]">
        <div className="mx-auto grid max-w-[1200px] grid-cols-1 gap-8 px-6 py-12 sm:grid-cols-3 sm:px-10 sm:py-16">
          <div>
            <p className="text-sm font-medium text-[#60605E]">Menu</p>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <a
                  href="#recursos"
                  className="text-[#111111] hover:underline"
                >
                  Recursos
                </a>
              </li>
              <li>
                <a
                  href="#sistema-de-cores"
                  className="text-[#111111] hover:underline"
                >
                  Sistema de cores
                </a>
              </li>
              <li>
                <a href="#previa" className="text-[#111111] hover:underline">
                  Prévia ao vivo
                </a>
              </li>
            </ul>
          </div>

          <div>
            <p className="text-sm font-medium text-[#60605E]">Espaços</p>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link href="/hoje" className="text-[#111111] hover:underline">
                  Hoje
                </Link>
              </li>
              <li>
                <Link href="/foco" className="text-[#111111] hover:underline">
                  Foco do Dia
                </Link>
              </li>
              <li>
                <Link
                  href="/habitos"
                  className="text-[#111111] hover:underline"
                >
                  Hábitos
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <p className="text-sm font-medium text-[#60605E]">Caderno</p>
            <ul className="mt-3 space-y-2 text-sm text-[#111111]">
              <li>Organizador pessoal</li>
              <li>2026</li>
            </ul>
          </div>
        </div>
      </footer>
    </div>
  );
}
