import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { INSTITUTIONAL_NAV, LAST_UPDATED_LABEL } from "../model/legalContent";
import type { InstitutionalSlug } from "../model/institucionalTypes";
import styles from "./institucional.module.css";

interface InstitutionalShellProps {
  current: InstitutionalSlug;
  eyebrow: string;
  title: string;
  summary: string;
  updatedAt?: string;
  highlights?: { label: string; value: string }[];
  children: ReactNode;
}

export function InstitutionalShell({
  current,
  eyebrow,
  title,
  summary,
  updatedAt = LAST_UPDATED_LABEL,
  highlights,
  children,
}: InstitutionalShellProps) {
  const related = INSTITUTIONAL_NAV.filter((item) => item.slug !== current);

  return (
    <div className={styles.page}>
      <a href="#conteudo-principal" className={styles.skipLink}>
        Pular para o conteúdo
      </a>

      <header className={styles.nav}>
        <div className={`${styles.wrap} ${styles.navBar}`}>
          <Link href="/" className={styles.brand}>
            <span aria-hidden="true" className={styles.brandMark} />
            <span>Caderno.</span>
          </Link>

          <nav aria-label="Institucional" className={styles.navLinks}>
            <Link href="/" className={styles.navLink}>
              Início
            </Link>
            {INSTITUTIONAL_NAV.map((item) => {
              const active = item.slug === current;
              return (
                <Link
                  key={item.slug}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`${styles.navLink} ${active ? styles.navLinkActive : ""}`}
                >
                  {item.slug === "sobre" ? "Sobre" : item.slug === "seguranca" ? "Segurança" : item.slug === "ajuda" ? "Ajuda" : item.label}
                </Link>
              );
            })}
          </nav>

          <div className={styles.navActions}>
            <Link href="/entrar" className={styles.navLogin}>
              Entrar
            </Link>
            <Link href="/criar-conta" className={styles.btnNav}>
              Criar conta
            </Link>
          </div>
        </div>
      </header>

      <main id="conteudo-principal" className="flex flex-1 flex-col">
        <section aria-labelledby="doc-title" className={styles.masthead}>
          <div aria-hidden="true" className={styles.mastheadGlow} />
          <div className={`${styles.wrap} relative`}>
            <Link href="/" className={styles.breadcrumb}>
              <ArrowLeft size={14} aria-hidden="true" />
              <span>Voltar ao início</span>
            </Link>

            <p className={styles.eyebrow}>
              <span aria-hidden="true" className={styles.eyebrowDot} />
              <span>{eyebrow}</span>
            </p>

            <h1 id="doc-title" className={styles.title}>
              {title}
            </h1>

            <p className={styles.summary}>{summary}</p>

            <p className={`${styles.mono} ${styles.updatedMeta}`}>
              Última atualização · {updatedAt}
            </p>

            {highlights && highlights.length > 0 && (
              <div className={styles.highlights}>
                {highlights.map((item) => (
                  <div key={item.label} className={styles.highlightCard}>
                    <p className={styles.highlightLabel}>{item.label}</p>
                    <p className={styles.highlightValue}>{item.value}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        <div className={styles.bodySection}>
          <div className={styles.wrap}>{children}</div>
        </div>

        <section
          aria-labelledby="related-heading"
          className={styles.relatedSection}
        >
          <div className={styles.wrap}>
            <h2
              id="related-heading"
              className="text-sm font-semibold uppercase tracking-[0.08em] text-[var(--i-muted)]"
            >
              Outras páginas de apoio e transparência
            </h2>
            <div className={styles.relatedGrid}>
              {related.map((item) => (
                <Link key={item.slug} href={item.href} className={styles.relatedCard}>
                  <span className={styles.relatedTitle}>
                    <span>{item.label}</span>
                    <ArrowRight size={15} aria-hidden="true" />
                  </span>
                  <span className={styles.relatedDesc}>{item.shortDesc}</span>
                </Link>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className={styles.footer}>
        <div className={styles.wrap}>
          <div className={styles.footerGrid}>
            <div>
              <p className="text-lg font-semibold tracking-tight text-[#F5F5F3]">Caderno.</p>
              <p className="mt-2 max-w-xs text-sm leading-relaxed text-[var(--i-dark-muted)]">
                Organizador pessoal para foco, agenda em linha, diário pautado, hábitos e estudos.
              </p>
            </div>

            <div>
              <p className={styles.footerHead}>Produto</p>
              <ul className={styles.footerList}>
                <li>
                  <Link href="/" className={styles.footerLink}>
                    Página inicial
                  </Link>
                </li>
                <li>
                  <Link href="/#previa" className={styles.footerLink}>
                    Prévia ao vivo
                  </Link>
                </li>
                <li>
                  <Link href="/sobre" className={styles.footerLink}>
                    Sobre o Caderno.
                  </Link>
                </li>
                <li>
                  <Link href="/ajuda" className={styles.footerLink}>
                    Central de Ajuda
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <p className={styles.footerHead}>Legal e confiança</p>
              <ul className={styles.footerList}>
                <li>
                  <Link href="/privacidade" className={styles.footerLink}>
                    Privacidade (LGPD)
                  </Link>
                </li>
                <li>
                  <Link href="/termos" className={styles.footerLink}>
                    Termos de Uso
                  </Link>
                </li>
                <li>
                  <Link href="/cookies" className={styles.footerLink}>
                    Cookies
                  </Link>
                </li>
                <li>
                  <Link href="/seguranca" className={styles.footerLink}>
                    Segurança e dados
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <p className={styles.footerHead}>Acesso</p>
              <ul className={styles.footerList}>
                <li>
                  <Link href="/entrar" className={styles.footerLink}>
                    Entrar na conta
                  </Link>
                </li>
                <li>
                  <Link href="/criar-conta" className={styles.footerLink}>
                    Criar conta gratuita
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className={styles.footerBottom}>
            <span>Caderno. · Organizador pessoal monocromático</span>
            <span className={styles.mono}>2026</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
