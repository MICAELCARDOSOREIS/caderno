import {
  ArrowDown,
  ArrowRight,
  Calendar,
  Clock,
  Plus,
  Sparkles,
  Target,
} from "lucide-react";
import Link from "next/link";
import { PreviewProvider } from "./PreviewState";
import { FocusTimerProvider } from "./FocusTimer";
import { ColorGuide } from "./ColorGuide";
import { EditorialShowcase } from "./EditorialShowcase";
import { HeroMindMapCanvas } from "./HeroMindMapCanvas";
import { HeroQuickStart } from "./HeroQuickStart";
import { InteractivePreview } from "./InteractivePreview";
import { FeatureVisual } from "./FeatureVisuals";
import { MobileNav } from "./MobileNav";
import { ProofRibbon } from "./ProofRibbon";
import styles from "./landingStyles";
import {
  COMO_FUNCIONA,
  DUVIDAS_FREQUENTES,
  RECURSOS,
} from "../model/landingData";
import type { FeatureResource, HowItWorksStep } from "../model/landingTypes";

const STEP_ACCENTS: Record<HowItWorksStep["role"], string> = {
  focus: "var(--l-focus)",
  work: "var(--l-work)",
  habit: "var(--l-habit)",
};

const COMPACT_ICONS: Record<
  Exclude<FeatureResource["id"], "diario" | "biblioteca">,
  { icon: typeof Clock; color: string; bg: string }
> = {
  foco: { icon: Clock, color: "var(--l-focus-ink)", bg: "var(--l-focus-tint)" },
  agenda: { icon: Calendar, color: "var(--l-work-ink)", bg: "var(--l-work-tint)" },
  habitos: { icon: Target, color: "var(--l-habit-ink)", bg: "var(--l-habit-tint)" },
  chat: { icon: Sparkles, color: "var(--l-habit-ink)", bg: "var(--l-habit-tint)" },
};

export function LandingPage() {
  return <LandingContent />;
}

function LandingContent() {
  const featuredModules = RECURSOS.filter((r) => r.featured);
  const compactModules = RECURSOS.filter(
    (r): r is FeatureResource & { id: "foco" | "agenda" | "habitos" | "chat" } =>
      !r.featured,
  );

  return (
    <div className={styles.page}>
      <a href="#conteudo-principal" className={styles.skipLink}>
        Pular para o conteúdo
      </a>

      {/* Barra superior branca flutuante em cápsula limpa */}
      <header className={styles.navOuter}>
        <div className={styles.navWrap}>
          <div className={styles.navBar}>
            <div className={styles.navLeft}>
              <Link href="/" className={styles.brand}>
                <span aria-hidden="true" className={styles.brandMark} />
                <span>Caderno.</span>
              </Link>

              <nav aria-label="Principal" className={styles.navLinks}>
                <a href="#previa" className={styles.navLink}>
                  Prévia
                </a>
                <a href="#recursos" className={styles.navLink}>
                  Recursos
                </a>
                <a href="#como-funciona" className={styles.navLink}>
                  Como funciona
                </a>
                <a href="#sistema-de-cores" className={styles.navLink}>
                  Cores
                </a>
                <Link href="/ajuda" className={styles.navLink}>
                  Ajuda
                </Link>
              </nav>
            </div>

            <div className={styles.navActions}>
              <Link href="/entrar" className={styles.navLogin}>
                Entrar
              </Link>
              <a href="#previa" className={styles.btnNavOutline}>
                Ver prévia
              </a>
              <Link href="/criar-conta" className={styles.btnNavPrimary}>
                <span className={styles.btnNavFull}>Comece gratuitamente</span>
                <span className={styles.btnNavShort}>Criar conta</span>
              </Link>
              <MobileNav />
            </div>
          </div>
        </div>
      </header>

      <main id="conteudo-principal">
        {/* Hero Editorial Claro 2 Colunas: Tipografia + Início Rápido à esquerda, Canvas Interativo de Mapa Mental à direita */}
        <section aria-labelledby="hero-title" className={styles.hero}>
          <div className={styles.wrap}>
            <div className={styles.heroGrid}>
              <div className={styles.heroCopy}>
                <h1 id="hero-title" className={`${styles.heroTitle} ${styles.stagger1}`}>
                  Foco, agenda e estudos no mesmo caderno.
                </h1>

                <p className={`${styles.heroLead} ${styles.stagger2}`}>
                  Chega de pular entre cinco apps para organizar o dia. Reúna prioridade em blocos de 25 minutos, agenda 24h, hábitos, diário privado e mapas mentais em um espaço silencioso.
                </p>

                <div className={`${styles.heroFormWrap} ${styles.stagger3}`}>
                  <HeroQuickStart />
                </div>

                <div className={`${styles.heroSubRow} ${styles.stagger3}`}>
                  <span className={styles.heroMeta}>
                    Grátis para começar · Sem anúncios · Seus dados em JSON e Markdown
                  </span>
                  <a href="#previa" className={styles.heroSubLink}>
                    <span>Testar sem conta</span>
                    <ArrowDown size={14} aria-hidden="true" className={styles.arrowDownIcon} />
                  </a>
                </div>
              </div>

              <div className={`${styles.heroCanvasSlot} ${styles.staggerStage}`}>
                <HeroMindMapCanvas />
              </div>
            </div>
          </div>
        </section>

        {/* Índice estruturado de 4 pilares em faixa branca */}
        <ProofRibbon />

        {/* Prévia interativa do aplicativo escuro real */}
        <section
          id="previa"
          aria-labelledby="previa-heading"
          className={styles.sectionCanvas}
        >
          <div className={styles.wrap}>
            <div className={`${styles.sectionHead} ${styles.sectionHeadRow}`}>
              <div className="max-w-2xl">
                <p className={styles.sectionEyebrow}>Prévia ao vivo</p>
                <h2 id="previa-heading" className={`${styles.h2} mt-2.5`}>
                  Teste um dia real no Caderno.{" "}
                  <span className={`muted ${styles.h2Muted}`}>
                    Inicie o cronômetro, marque hábitos e explore os módulos direto aqui.
                  </span>
                </h2>
              </div>

              <Link href="/criar-conta" className={styles.textLink}>
                <span>Criar meu caderno</span>
                <ArrowRight size={16} aria-hidden="true" className={styles.arrowIcon} />
              </Link>
            </div>

            <div className="mt-8">
              <FocusTimerProvider>
                <PreviewProvider>
                  <InteractivePreview />
                </PreviewProvider>
              </FocusTimerProvider>
            </div>
          </div>
        </section>

        {/* Recursos em moldura arquitetural única (2 visuais em destaque + 4 módulos enxutos) */}
        <section
          id="recursos"
          aria-labelledby="recursos-heading"
          className={styles.sectionLight}
        >
          <div className={styles.wrap}>
            <div className={`${styles.sectionHead} ${styles.sectionHeadRow}`}>
              <div className="max-w-2xl">
                <p className={styles.sectionEyebrow}>Tudo em um só lugar</p>
                <h2 id="recursos-heading" className={`${styles.h2} mt-2.5`}>
                  Recursos.{" "}
                  <span className={`muted ${styles.h2Muted}`}>
                    Tudo o que sustenta sua rotina, sem ruído visual.
                  </span>
                </h2>
              </div>
              <Link href="/criar-conta" className={styles.textLink}>
                <span>Abrir meu caderno</span>
                <ArrowRight size={16} aria-hidden="true" className={styles.arrowIcon} />
              </Link>
            </div>

            <div className={styles.archFrame}>
              <div className={styles.featuredRow}>
                {featuredModules.map((recurso) => (
                  <article key={recurso.id} className={styles.featuredCell}>
                    <div className={styles.featuredCellHead}>
                      <p className={styles.featureEyebrow}>{recurso.eyebrow}</p>
                      <h3 className={styles.featureTitle}>{recurso.title}</h3>
                      <p className={styles.featureDesc}>{recurso.description}</p>
                    </div>
                    <div className={styles.featuredVisualWrap}>
                      <FeatureVisual id={recurso.id} />
                    </div>
                    <p className={`${styles.mono} ${styles.cellMeta}`}>{recurso.meta}</p>
                  </article>
                ))}
              </div>

              <div className={styles.compactGrid}>
                {compactModules.map((recurso) => {
                  const cfg = COMPACT_ICONS[recurso.id];
                  const Icon = cfg.icon;
                  return (
                    <article key={recurso.id} className={styles.compactCell}>
                      <div className={styles.compactTop}>
                        <span
                          aria-hidden="true"
                          className={styles.compactIconBox}
                          style={{ backgroundColor: cfg.bg, color: cfg.color }}
                        >
                          <Icon size={17} />
                        </span>

                        {recurso.id === "chat" ? (
                          <span
                            aria-hidden="true"
                            className={styles.compactStickerThumb}
                            style={{
                              backgroundImage: "url(/diario/figuras.webp)",
                              backgroundSize: "200% 200%",
                              backgroundPosition: "0% 0%",
                            }}
                          />
                        ) : (
                          <span className={`${styles.mono} ${styles.compactBadge}`}>
                            {recurso.meta}
                          </span>
                        )}
                      </div>

                      <div>
                        <p className={styles.featureEyebrow}>{recurso.eyebrow}</p>
                        <h3 className={styles.compactTitle}>{recurso.title}</h3>
                        <p className={styles.compactDesc}>{recurso.description}</p>
                      </div>

                      {recurso.id === "chat" && (
                        <p className={`${styles.mono} ${styles.cellMeta}`}>{recurso.meta}</p>
                      )}
                    </article>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Como funciona: trilha horizontal limpa de 3 passos */}
        <section
          id="como-funciona"
          aria-labelledby="como-funciona-heading"
          className={styles.sectionCanvas}
        >
          <div className={styles.wrap}>
            <div className={`${styles.sectionHead} ${styles.sectionHeadRow}`}>
              <div className="max-w-2xl">
                <p className={styles.sectionEyebrow}>Como funciona</p>
                <h2 id="como-funciona-heading" className={`${styles.h2} mt-2.5`}>
                  Da primeira página à rotina inteira.
                </h2>
              </div>
              <Link href="/criar-conta" className={styles.btnInk}>
                <span>Começar agora</span>
                <ArrowRight size={15} aria-hidden="true" className={styles.arrowIcon} />
              </Link>
            </div>

            <ol className={styles.stepsStrip}>
              {COMO_FUNCIONA.map((step) => (
                <li key={step.number} className={styles.stepCol}>
                  <div className={styles.stepHeader} aria-hidden="true">
                    <span className={`${styles.mono} ${styles.stepNum}`}>{step.number}</span>
                    <span
                      className={styles.stepRule}
                      style={{ backgroundColor: STEP_ACCENTS[step.role] }}
                    />
                  </div>
                  <h3 className={styles.stepTitle}>{step.title}</h3>
                  <p className={styles.stepDesc}>{step.description}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Vitrine editorial: claro para pensar, escuro para executar */}
        <EditorialShowcase />

        {/* Sistema de cores em faixa de contraste escura */}
        <ColorGuide />

        {/* Dúvidas frequentes em acordeão nativo organizado + link para Central de Ajuda */}
        <section
          id="duvidas"
          aria-labelledby="duvidas-heading"
          className={styles.sectionCanvas}
        >
          <div className={styles.wrap}>
            <div className={styles.faqLayout}>
              <div className={styles.faqIntro}>
                <p className={styles.sectionEyebrow}>Dúvidas</p>
                <h2 id="duvidas-heading" className={`${styles.h2} mt-2.5`}>
                  Dúvidas frequentes.
                </h2>
                <p className="mt-3 max-w-sm text-sm leading-relaxed text-[var(--l-muted)]">
                  Respostas diretas sobre conta, foco, privacidade da IA e exportação dos seus dados.
                </p>
                <div className="mt-5 flex flex-wrap items-center gap-4">
                  <Link href="/ajuda" className={styles.btnInk}>
                    <span>Abrir Central de Ajuda</span>
                    <ArrowRight size={15} aria-hidden="true" className={styles.arrowIcon} />
                  </Link>
                </div>
              </div>

              <div className={styles.faqAccordion}>
                {DUVIDAS_FREQUENTES.map((item, idx) => (
                  <details
                    key={item.question}
                    open={idx === 0}
                    className={styles.faqDetails}
                  >
                    <summary className={styles.faqSummary}>
                      <span className={`${styles.mono} ${styles.faqIndex}`} aria-hidden="true">
                        {item.number}
                      </span>
                      <span className={styles.faqQuestion}>{item.question}</span>
                      <Plus size={16} aria-hidden="true" className={styles.faqToggleIcon} />
                    </summary>
                    <p className={styles.faqAnswer}>{item.answer}</p>
                  </details>
                ))}
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Fechamento integrado com wordmark monumental */}
      <footer aria-labelledby="cta-heading" className={styles.closing}>
        <div aria-hidden="true" className={styles.closingGlow} />
        <div className={`${styles.wrap} relative`}>
          <div className={styles.closingCta}>
            <div>
              <p className={styles.sectionEyebrowDark}>Comece hoje</p>
              <h2 id="cta-heading" className={`${styles.closingTitle} mt-3`}>
                Comece sua rotina no Caderno.
              </h2>
              <p className="mt-3 max-w-md text-base leading-relaxed text-[var(--l-dark-muted)]">
                Crie sua conta gratuita para salvar tarefas, sessões de foco, folhas do diário, hábitos e mapas mentais.
              </p>
            </div>

            <div className="flex flex-col items-start gap-3 self-start md:items-end md:self-end">
              <div className="flex flex-wrap items-center gap-5">
                <Link href="/criar-conta" className={styles.btnInverted}>
                  <span>Começar meu caderno</span>
                  <ArrowRight size={17} aria-hidden="true" className={styles.arrowIcon} />
                </Link>
                <Link
                  href="/entrar"
                  className={`${styles.textLink} ${styles.textLinkDark}`}
                >
                  <span>Entrar na conta</span>
                </Link>
              </div>
              <p className="text-xs text-[var(--l-dark-muted)]">
                Grátis para começar · Sem anúncios · Exportação livre
              </p>
            </div>
          </div>

          <div className={styles.closingLinks}>
            <div>
              <p className="text-lg font-semibold tracking-tight text-[#F5F5F3]">Caderno.</p>
              <p className="mt-2 max-w-xs text-sm leading-relaxed text-[var(--l-dark-muted)]">
                Organizador pessoal para foco, agenda em linha, diário pautado, hábitos e estudos.
              </p>
            </div>

            <div>
              <p className={styles.closingColHead}>Menu</p>
              <ul className={styles.closingList}>
                <li>
                  <a href="#previa" className={styles.closingLink}>
                    Prévia ao vivo
                  </a>
                </li>
                <li>
                  <a href="#recursos" className={styles.closingLink}>
                    Recursos
                  </a>
                </li>
                <li>
                  <a href="#como-funciona" className={styles.closingLink}>
                    Como funciona
                  </a>
                </li>
                <li>
                  <a href="#sistema-de-cores" className={styles.closingLink}>
                    Sistema de cores
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <p className={styles.closingColHead}>Ajuda e acesso</p>
              <ul className={styles.closingList}>
                <li>
                  <Link href="/ajuda" className={styles.closingLink}>
                    Central de Ajuda
                  </Link>
                </li>
                <li>
                  <a href="#duvidas" className={styles.closingLink}>
                    Dúvidas frequentes
                  </a>
                </li>
                <li>
                  <Link href="/sobre" className={styles.closingLink}>
                    Sobre o Caderno.
                  </Link>
                </li>
                <li>
                  <Link href="/entrar" className={styles.closingLink}>
                    Entrar na conta
                  </Link>
                </li>
                <li>
                  <Link href="/criar-conta" className={styles.closingLink}>
                    Criar conta gratuita
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <p className={styles.closingColHead}>Legal e confiança</p>
              <ul className={styles.closingList}>
                <li>
                  <Link href="/privacidade" className={styles.closingLink}>
                    Privacidade (LGPD)
                  </Link>
                </li>
                <li>
                  <Link href="/termos" className={styles.closingLink}>
                    Termos de Uso
                  </Link>
                </li>
                <li>
                  <Link href="/cookies" className={styles.closingLink}>
                    Cookies
                  </Link>
                </li>
                <li>
                  <Link href="/seguranca" className={styles.closingLink}>
                    Segurança e dados
                  </Link>
                </li>
                <li className={`${styles.mono} text-[var(--l-dark-muted)]`}>2026</li>
              </ul>
            </div>
          </div>

          <div className={styles.wordmarkWrap}>
            <svg
              role="img"
              aria-label="CADERNO."
              viewBox="0 0 560 88"
              className={styles.wordmarkSvg}
            >
              <text
                x="-3"
                y="78"
                fontSize="102"
                fontWeight="600"
                letterSpacing="-4.5"
                textLength="564"
                lengthAdjust="spacingAndGlyphs"
              >
                CADERNO.
              </text>
            </svg>
          </div>
        </div>
      </footer>
    </div>
  );
}
