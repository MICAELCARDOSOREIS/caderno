import Link from "next/link";
import { RECURSOS, SISTEMA_DE_CORES } from "../data/landing-data";
import { EditorialPaperBackdrop } from "./EditorialPaperBackdrop";
import { InteractivePreview } from "./InteractivePreview";

export function LandingPage() {
  return (
    <div className="min-h-screen bg-white text-[#111111]">
      {/* Bloco Escuro: Header + Hero */}
      <div className="relative overflow-hidden bg-[#121212] text-[#F5F5F5]">
        <EditorialPaperBackdrop />

        <header className="relative z-10 mx-auto flex max-w-[1200px] items-center justify-between px-4 py-5 sm:px-10">
          <Link
            href="/"
            className="text-[18px] font-bold tracking-tight text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
          >
            Caderno.
          </Link>

          <div className="flex items-center gap-3 sm:gap-6">
          <Link href="/entrar" className="py-2 text-sm hover:underline">Entrar</Link>
          <Link
            href="/criar-conta"
            className="inline-flex items-center gap-2 bg-white px-2 sm:px-4 py-2 text-[12px] font-medium text-[#111111] transition-colors hover:bg-[#EAEAE8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <span>Começar agora</span>
            <span
              aria-hidden="true"
              className="h-3 w-3 shrink-0 bg-[#111111]"
            />
          </Link>
          </div>
        </header>

        <section
          aria-labelledby="hero-title"
          className="relative z-10 mx-auto max-w-[1200px] px-6 pt-16 pb-8 sm:px-10 sm:pt-24 sm:pb-10"
        >
          <div className="max-w-[460px] space-y-5">
            <div className="space-y-0.5">
              <p className="text-[12px] font-medium text-[#F5F5F5]">
                Organizador pessoal
              </p>
              <p className="text-sm text-[#B5B5B2]">
                Foco, agenda e hábitos
              </p>
            </div>

            <p className="text-[18px] leading-[1.35] font-medium tracking-[-0.01em] text-[#F5F5F5] sm:text-[20px]">
              Um espaço calmo em preto e branco para o seu foco, sua agenda e
              seus hábitos — onde cada cor tem uma única responsabilidade.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/criar-conta"
                className="inline-flex items-center gap-2 bg-white px-2 sm:px-4 py-2.5 text-[12px] font-medium text-[#111111] transition-colors hover:bg-[#EAEAE8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <span>Criar meu caderno</span>
                <span
                  aria-hidden="true"
                  className="h-2.5 w-2.5 shrink-0 bg-[#111111]"
                />
              </Link>

              <a
                href="#previa"
                className="inline-flex items-center border border-[#3A3A3A] bg-transparent px-4 py-2.5 text-[12px] font-medium text-[#F5F5F5] transition-colors hover:border-[#5C5C5A] hover:bg-white/[0.04] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                Explorar prévia ao vivo
              </a>
            </div>
          </div>

          <h1
            id="hero-title"
            className="mt-14 select-none text-[clamp(2.75rem,15.6vw,11.75rem)] leading-[0.86] font-extrabold tracking-[-0.045em] text-white sm:mt-20"
          >
            CADERNO.
          </h1>
        </section>
      </div>

      {/* Seção Clara: Prévia Interativa */}
      <main>
        <section
          id="previa"
          aria-labelledby="previa-heading"
          className="mx-auto max-w-[1200px] px-6 py-12 sm:px-10 sm:py-24"
        >
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="lg:col-span-3">
              <span className="text-[12px] font-medium text-[#111111] underline decoration-[#111111]/40 underline-offset-4">
                Prévia interativa
              </span>
            </div>

            <div className="lg:col-span-9">
              <h2
                id="previa-heading"
                className="max-w-[680px] text-[2rem] leading-[1.12] font-semibold tracking-[-0.025em] text-[#111111] sm:text-[2.5rem]"
              >
                Bom dia, Marina. Veja como um dia inteiro cabe sem ruído.
              </h2>
              <p className="mt-4 text-[14px] text-[#5C5C5A]">
                Inicie o cronômetro de foco, filtre entre trabalho e vida
                pessoal ou marque seus hábitos direto abaixo.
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
              className="text-[12px] font-medium text-[#111111] underline decoration-[#111111]/40 underline-offset-4"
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
                <p className="mt-3 min-h-[60px] text-[13px] leading-[1.5] text-[#5C5C5A]">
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
                        className="py-2.5 text-[12px] text-[#111111]"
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

        {/* Seção Clara: Sistema de Cores */}
        <section
          id="sistema-de-cores"
          aria-labelledby="cores-heading"
          className="mx-auto max-w-[1200px] px-6 py-16 sm:px-10 sm:py-24"
        >
          <div className="mb-10 grid grid-cols-1 gap-4 sm:grid-cols-12 sm:items-baseline">
            <div className="sm:col-span-3">
              <h2
                id="cores-heading"
                className="text-[12px] font-medium text-[#111111] underline decoration-[#111111]/40 underline-offset-4"
              >
                Sistema de cores
              </h2>
            </div>
            <p className="text-[13px] text-[#5C5C5A] sm:col-span-9">
              Base monocromática com seis papéis semânticos. Nenhuma cor aparece
              por enfeite.
            </p>
          </div>

          <ul className="divide-y divide-[#E4E4E2] border-y border-[#E4E4E2]">
            {SISTEMA_DE_CORES.map((role) => (
              <li
                key={role.id}
                className="grid grid-cols-1 items-center gap-2 py-5 sm:grid-cols-12 sm:gap-4"
              >
                <div className="flex items-center gap-3 sm:col-span-7">
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: role.dotColor }}
                  />
                  <span className="text-[1.5rem] font-medium tracking-[-0.02em] text-[#111111] sm:text-[2rem]">
                    {role.name}
                  </span>
                </div>

                <p className="pl-5 text-[12px] text-[#5C5C5A] sm:col-span-4 sm:pl-0">
                  {role.description}
                </p>

                <span
                  className="tabular-nums pl-5 text-[12px] font-medium sm:col-span-1 sm:pl-0 sm:text-right"
                  style={{ color: role.exampleColor }}
                >
                  {role.example}
                </span>
              </li>
            ))}
          </ul>
        </section>

        {/* CTA Final Escuro */}
        <section
          aria-labelledby="cta-heading"
          className="relative overflow-hidden bg-[#121212] text-white"
        >
          <EditorialPaperBackdrop />
          <div className="relative z-10 mx-auto flex max-w-[1200px] flex-col justify-between gap-8 px-6 py-14 sm:flex-row sm:items-end sm:px-10 sm:py-28">
            <h2
              id="cta-heading"
              className="max-w-[520px] text-[2.25rem] leading-[1.05] font-bold tracking-[-0.03em] text-white sm:text-[3.5rem]"
            >
              Vamos organizar seu dia com clareza.
            </h2>

            <Link
              href="/hoje"
              className="inline-flex shrink-0 items-center gap-2.5 self-start bg-white px-4 py-2.5 text-[12px] font-medium text-[#111111] transition-colors hover:bg-[#EAEAE8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:self-end"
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
            <p className="text-[12px] font-medium text-[#60605E]">Menu</p>
            <ul className="mt-3 space-y-2 text-[12px]">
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
            <p className="text-[12px] font-medium text-[#60605E]">Espaços</p>
            <ul className="mt-3 space-y-2 text-[12px]">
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
            <p className="text-[12px] font-medium text-[#60605E]">Caderno</p>
            <ul className="mt-3 space-y-2 text-[12px] text-[#111111]">
              <li>Organizador pessoal</li>
              <li>2026</li>
            </ul>
          </div>
        </div>
      </footer>
    </div>
  );
}
