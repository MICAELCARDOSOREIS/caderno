import { PILARES_PROVA } from "../model/landingData";
import type { ProofPillar } from "../model/landingTypes";
import styles from "../components/landing.module.css";

const ROLE_COLORS: Record<ProofPillar["role"], string> = {
  focus: "var(--l-focus)",
  work: "var(--l-work)",
  personal: "var(--l-personal)",
  habit: "var(--l-habit)",
};

export function ProofRibbon() {
  return (
    <section aria-label="Principais recursos do Caderno" className={styles.pillarBand}>
      <div className={styles.wrap}>
        <ul className={styles.pillarGrid}>
          {PILARES_PROVA.map((pillar) => (
            <li key={pillar.number} className={styles.pillarItem}>
              <div className={styles.pillarTop}>
                <span aria-hidden="true" className={`${styles.mono} ${styles.pillarNum}`}>
                  {pillar.number}
                </span>
                <span
                  aria-hidden="true"
                  className={styles.pillarDot}
                  style={{ backgroundColor: ROLE_COLORS[pillar.role] }}
                />
              </div>
              <p className={styles.pillarTitle}>{pillar.title}</p>
              <p className={styles.pillarDetail}>{pillar.detail}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
