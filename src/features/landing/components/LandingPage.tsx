import { ArrowDown, ArrowUpRight } from "lucide-react";
import { Notebook } from "./Notebook";
import { PreviewProvider } from "./PreviewState";
import Link from "next/link";
import { FocusTimerProvider } from "./FocusTimer";
import { ColorGuide } from "./ColorGuide";
import styles from "./landing.module.css";
import { RECURSOS } from "../data/landing-data";
import { EditorialPaperBackdrop } from "./EditorialPaperBackdrop";
import { InteractivePreview } from "./InteractivePreview";

export function LandingPage() {
  return (
    <FocusTimerProvider>
      <PreviewProvider><LandingContent /></PreviewProvider>
    </FocusTimerProvider>
  );
}

function LandingContent() {
  return (
    <div className={`${styles.page} min-h-screen bg-white text-[#111111]`}>
      <div className="relative flex min-h-[min(100svh,950px)] flex-col overflow-hidden bg-[#121212] text-[#F5F5F5]">
        <EditorialPaperBackdrop />

        <header className="relative z-10 mx-auto flex w-full max-w-[1360px] items-center justify-between px-5 py-5 sm:px-10">
          <Link
            href="/"
            className="text-xl sm:text-2xl font-bold tracking-tight text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
          >
            Caderno.
          </Link>

          <nav aria-label="Principal" className="flex items-center gap-3 text-sm sm:gap-7">
            <a href="#previa" className="hidden hover:underline md:block">Prévia</a>
            <a href="#recursos" className="hidden hover:underline md:block">Recursos</a>
            <Link href="/entrar" className="py-2 hover:underline">Entrar</Link>
            <Link href="/criar-conta" className="rounded border border-white/40 px-2 py-2 text-xs font-medium transition-colors hover:bg-white hover:text-[#111111] sm:px-5 sm:text-sm">
              Começar agora
            </Link>
          </nav>
        </header>

        <section
          aria-labelledby="hero-title"
          className="relative z-10 mx-auto grid w-full max-w-[1360px] flex-1 items-center gap-6 px-5 pt-9 pb-10 sm:px-10 lg:grid-cols-[1.07fr_1fr] lg:pt-0"
        >
          <div className="mx-auto w-full max-w-[640px] lg:pb-12">
            <h1 id="hero-title" className="text-[clamp(2.1rem,10vw,4.8rem)] leading-[1.02] font-semibold tracking-[-0.065em] lg:text-[clamp(3.4rem,5.6vw,4.9rem)]">
              Menos distrações.<br />Mais <span className={styles.underline}>foco.</span>
            </h1>
            <p className="mt-7 max-w-[465px] text-pretty text-base leading-relaxed text-[#B5B5B2] sm:text-lg">
              Organize tarefas, agenda e hábitos em um só lugar. Escolha uma prioridade e dedique os próximos 25 minutos a ela.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm font-medium">
              <Link href="/criar-conta" className="inline-flex items-center gap-4 rounded bg-white px-5 py-3.5 text-[#111111] hover:bg-[#E4E4E2]">
                Criar meu caderno <ArrowUpRight size={17} aria-hidden="true" />
              </Link>
              <a href="#previa" className="inline-flex items-center gap-2 py-3 hover:underline">
                Testar sem conta <ArrowDown size={16} aria-hidden="true" />
              </a>
            </div>
          </div>
          <Notebook />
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
              <Link href="/criar-conta" className="mt-6 inline-flex items-center gap-4 rounded bg-[#111111] px-5 py-3.5 text-sm font-medium text-white hover:bg-[#2A2A2A]">
                Criar minha conta <ArrowUpRight size={17} aria-hidden="true" />
              </Link>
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
                <span className="mb-3 block font-mono text-xs text-[#5C5C5A]">0{index + 1}</span>
                <h3 className="text-[1.75rem] font-semibold tracking-[-0.02em] text-[#111111]">
                  {recurso.title}
                </h3>
                <p className="mt-3 min-h-[60px] text-sm leading-[1.5] text-[#5C5C5A]">
                  {recurso.description}
                </p>

              </div>
            ))}
          </div>
        </section>

        <ColorGuide />

        <section id="duvidas" className="mx-auto max-w-[1200px] px-5 py-12 sm:px-10">
          <h2 className="mb-6 text-3xl font-semibold tracking-tight">Dúvidas frequentes</h2>
          {[
            ["Preciso de conta para testar?", "Você pode usar o cronômetro, marcar compromissos e acompanhar hábitos nesta página. Os exemplos não são salvos na sua conta."],
            ["Como começo uma sessão de foco?", "Escolha uma tarefa e aperte o botão de iniciar. O cronômetro começa em 25 minutos. Você pode pausar e retomar quando quiser."],
            ["Como separo trabalho e vida pessoal?", "Use os filtros Trabalho e Pessoal na agenda. Para voltar ao dia completo, selecione Tudo."],
          ].map(([question, answer]) => (
            <details key={question} className="border-t border-[#E4E4E2] py-5">
              <summary className="cursor-pointer font-medium">{question}</summary>
              <p className="mt-3 max-w-2xl leading-relaxed text-[#5C5C5A]">{answer}</p>
            </details>
          ))}
        </section>

        {/* CTA Final Escuro */}
        <section
          aria-labelledby="cta-heading"
          className="relative overflow-hidden bg-[#121212] text-white"
        >
          <EditorialPaperBackdrop />
          <div className="relative z-10 mx-auto flex w-full max-w-[1360px] flex-col justify-between gap-8 px-6 py-14 sm:flex-row sm:items-end sm:px-10 sm:py-28">
            <h2
              id="cta-heading"
              className="max-w-[520px] text-[2.25rem] leading-[1.05] font-bold tracking-[-0.03em] text-white sm:text-[3.5rem]"
            >
              Qual é a sua prioridade de hoje?
            </h2>

            <Link
              href="/criar-conta"
              className="inline-flex shrink-0 items-center gap-2.5 self-start bg-white px-4 py-2.5 text-sm font-medium text-[#111111] transition-colors hover:bg-[#EAEAE8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:self-end"
            >
              <span>Começar meu caderno</span>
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
            <p className="text-sm font-medium text-[#60605E]">Ajuda e acesso</p>
            <ul className="mt-3 space-y-2 text-sm">
              <li><a className="hover:underline" href="#duvidas">Dúvidas frequentes</a></li>
              <li><Link className="hover:underline" href="/entrar">Entrar na conta</Link></li>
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
