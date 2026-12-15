import type { InstitutionalDocument } from "../model/institucionalTypes";
import { InstitutionalShell } from "./InstitutionalShell";
import styles from "./institucional.module.css";

const CALLOUT_COLORS = {
  focus: "var(--i-focus-ink)",
  work: "var(--i-work-ink)",
  personal: "var(--i-personal-ink)",
  habit: "var(--i-habit-ink)",
  urgent: "var(--i-urgent-ink)",
} as const;

export function LegalDocumentView({ document }: { document: InstitutionalDocument }) {
  return (
    <InstitutionalShell
      current={document.slug}
      eyebrow={document.eyebrow}
      title={document.title}
      summary={document.summary}
      updatedAt={document.updatedAt}
      highlights={document.highlights}
    >
      <div className={styles.docLayout}>
        <aside aria-label="Índice do documento" className={styles.tocRail}>
          <div className={styles.tocBox}>
            <p className={styles.tocTitle}>Nesta página</p>
            <ol className={styles.tocList}>
              {document.sections.map((section) => (
                <li key={section.id}>
                  <a href={`#${section.id}`} className={styles.tocLink}>
                    {section.title}
                  </a>
                </li>
              ))}
            </ol>
          </div>
        </aside>

        <div className={styles.docContent}>
          {document.sections.map((section) => (
            <article
              key={section.id}
              id={section.id}
              aria-labelledby={`heading-${section.id}`}
              className={styles.docArticle}
            >
              <h2 id={`heading-${section.id}`} className={styles.sectionHeading}>
                {section.title}
              </h2>

              {section.paragraphs.map((text, idx) => (
                <p key={idx} className={styles.prose}>
                  {text}
                </p>
              ))}

              {section.bullets && (
                <ul className={styles.bulletList}>
                  {section.bullets.map((bullet) => (
                    <li key={bullet} className={styles.bulletItem}>
                      <span aria-hidden="true" className={styles.bulletMark} />
                      <span>{bullet}</span>
                    </li>
                  ))}
                </ul>
              )}

              {section.table && (
                <div
                  role="region"
                  tabIndex={0}
                  aria-label={section.table.caption}
                  className={styles.tableWrap}
                >
                  <table className={styles.table}>
                    <caption>{section.table.caption}</caption>
                    <thead>
                      <tr>
                        {section.table.headers.map((header) => (
                          <th key={header} scope="col">
                            {header}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {section.table.rows.map((row, rowIndex) => (
                        <tr key={rowIndex}>
                          {row.map((cell, cellIndex) => (
                            <td
                              key={cellIndex}
                              className={cellIndex === 0 ? "font-medium" : undefined}
                            >
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {section.callout && (
                <div
                  className={styles.callout}
                  style={{ borderLeftColor: CALLOUT_COLORS[section.callout.role] }}
                >
                  <p
                    className={styles.calloutLabel}
                    style={{ color: CALLOUT_COLORS[section.callout.role] }}
                  >
                    {section.callout.label}
                  </p>
                  <p className={styles.calloutText}>{section.callout.text}</p>
                </div>
              )}
            </article>
          ))}
        </div>
      </div>
    </InstitutionalShell>
  );
}
