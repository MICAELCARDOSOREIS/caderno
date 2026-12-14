import { ArrowDown, ArrowRight } from "lucide-react";
import Link from "next/link";
import { PreviewProvider } from "./PreviewState";
import { FocusTimerProvider } from "./FocusTimer";
import { ColorGuide } from "./ColorGuide";
import { HeroCollage } from "./HeroCollage";
import { InteractivePreview } from "./InteractivePreview";
import { FeatureVisual } from "./FeatureVisuals";
import styles from "./landing.module.css";
import { DUVIDAS_FREQUENTES, RECURSOS } from "../data/landing-data";

export function LandingPage() {
  return (
    <FocusTimerProvider>
      <PreviewProvider>
        <LandingContent />
      </PreviewProvider>
    </FocusTimerProvider>
  );
}

function LandingContent() {
  return (
    <div className={styles.page}>
      <header className={styles.nav}>
        <div className={`${styles.wrap} ${styles.navBar}`}>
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
            <a href="#sistema-de-cores" className={styles.navLink}>
              Cores
            </a>
            <a href="#duvidas" className={styles.navLink}>
              Dúvidas
            </a>
          </nav>

          <div className={styles.navActions}>
            <Link href="/entrar" className={styles.navLogin}>
              Entrar
            </Link>
            <Link href="/criar-conta" className={styles.btnPrimary}>
              <span>Criar conta</span>
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* Abertura Triptych: manchete à esquerda, colagem real ao centro, ação principal à direita */}
        <section aria-labelledby="hero-title" className={styles.hero}>
          <div className={styles.wrap}>
            <div className={styles.heroGrid}>
              <div className={styles.heroCopy}>
                <h1 id="hero-title" className={styles.heroTitle}>
                  Foco, agenda e estudos no mesmo caderno
                </h1>
                <p className={styles.heroLead}>
                  Blocos de 25 minutos, pauta de 24 horas, hábitos diários e mapas mentais em uma conta gratuita.
                </p>
                <a href="#previa" className={styles.textLink}>
                  <span>Testar sem conta</span>
                  <ArrowDown size={16} aria-hidden="true" />
                </a>
              </div>

              <div className={styles.heroCollageSlot}>
                <HeroCollage />
              </div>

              <div className={styles.heroCta}>
                <Link
                  href="/criar-conta"
                  className={`${styles.btnPrimary} ${styles.btnPrimaryLg}`}
                >
                  <span>Criar meu caderno</span>
                  <ArrowRight size={18} aria-hidden="true" className={styles.arrowIcon} />
                </Link>
                <p className={styles.heroMeta}>
                  Conta gratuita · Sem anúncios · Exporta JSON e Markdown
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Prévia interativa em janela de produto */}
        <section
          id="previa"
          aria-labelledby="previa-heading"
          className={styles.sectionSurface}
        >
          <div className={styles.wrap}>
            <div className={`${styles.sectionHead} ${styles.sectionHeadRow}`}>
              <div className="max-w-2xl">
                <h2 id="previa-heading" className={styles.h2}>
                  Experimente um dia no Caderno.{" "}
                  <span className={`muted ${styles.h2Muted}`}>
                    Cronômetro, agenda e hábitos funcionam nesta prévia.
                  </span>
                </h2>
              </div>

              <Link href="/criar-conta" className={styles.textLink}>
                <span>Criar minha conta</span>
                <ArrowRight size={16} aria-hidden="true" className={styles.arrowIcon} />
              </Link>
            </div>

            <InteractivePreview />
          </div>
        </section>

        {/* Recursos em grade 2x2 aberta */}
        <section
          id="recursos"
          aria-labelledby="recursos-heading"
          className={styles.sectionLight}
        >
          <div className={styles.wrap}>
            <div className={styles.sectionHead}>
              <h2 id="recursos-heading" className={`${styles.h2} max-w-2xl`}>
                Recursos.{" "}
                <span className={`muted ${styles.h2Muted}`}>
                  Quatro frentes do dia na mesma rotina.
                </span>
              </h2>
            </div>

            <div className={styles.featureGrid}>
              {RECURSOS.map((recurso) => (
                <article key={recurso.id} className={styles.featureCard}>
                  <FeatureVisual id={recurso.id} />
                  <div>
                    <h3 className={styles.featureTitle}>{recurso.title}</h3>
                    <p className={styles.featureDesc}>{recurso.description}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Sistema de cores em faixa de contraste escura */}
        <ColorGuide />

        {/* Dúvidas frequentes abertas (sem acordeões escondidos) */}
        <section
          id="duvidas"
          aria-labelledby="duvidas-heading"
          className={styles.sectionSurface}
        >
          <div className={styles.wrap}>
            <div className={styles.sectionHead}>
              <h2 id="duvidas-heading" className={`${styles.h2} max-w-2xl`}>
                Dúvidas frequentes.{" "}
                <span className={`muted ${styles.h2Muted}`}>
                  Respostas diretas sobre conta, foco e exportação.
                </span>
              </h2>
            </div>

            <dl className={styles.faqGrid}>
              {DUVIDAS_FREQUENTES.map((item) => (
                <div key={item.question} className={styles.faqItem}>
                  <dt className={styles.faqQuestion}>{item.question}</dt>
                  <dd className={styles.faqAnswer}>{item.answer}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
      </main>

      {/* Fechamento integrado com wordmark monumental intacto na base */}
      <footer aria-labelledby="cta-heading" className={styles.closing}>
        <div className={styles.wrap}>
          <div className={styles.closingCta}>
            <div>
              <h2 id="cta-heading" className={styles.closingTitle}>
                Comece sua rotina no Caderno.
              </h2>
              <p className="mt-4 max-w-md text-base leading-relaxed text-[var(--l-dark-muted)]">
                Crie sua conta gratuita para salvar tarefas, sessões de foco, hábitos e mapas mentais.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-5 self-start md:self-end">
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
          </div>

          <div className={styles.closingLinks}>
            <div>
              <p className="text-lg font-semibold tracking-tight text-[#F5F5F3]">Caderno.</p>
              <p className="mt-2 max-w-xs text-sm leading-relaxed text-[var(--l-dark-muted)]">
                Organizador pessoal para foco, agenda em linha, hábitos e estudos.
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
                  <a href="#duvidas" className={styles.closingLink}>
                    Dúvidas frequentes
                  </a>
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
              <p className={styles.closingColHead}>Caderno</p>
              <ul className={styles.closingList}>
                <li className="text-[#F5F5F3]">Organizador pessoal</li>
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
