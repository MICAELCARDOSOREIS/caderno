import Image from "next/image";
import styles from "./landingStyles";

export function EditorialShowcase() {
  return (
    <section
      id="ambientes"
      aria-labelledby="ambientes-heading"
      className={styles.sectionLight}
    >
      <div className={styles.wrap}>
        <div className={styles.sectionHead}>
          <div className="max-w-2xl">
            <p className={styles.sectionEyebrow}>Dois climas, um caderno</p>
            <h2 id="ambientes-heading" className={`${styles.h2} mt-2.5`}>
              Claro para pensar.{" "}
              <span className={`muted ${styles.h2Muted}`}>Escuro para executar.</span>
            </h2>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-[var(--l-muted)] sm:text-base">
              O Caderno. alterna entre a calma do papel creme para leitura e diário e o contraste escuro de baixo cansaço visual para sessões longas de foco.
            </p>
          </div>
        </div>

        <div className={styles.editorialGrid}>
          <article className={styles.editorialCard}>
            <div className={styles.editorialMedia}>
              <Image
                src="/landing/editorial-desk.png"
                alt="Mesa minimalista iluminada com caderno aberto em papel creme e luz natural suave"
                width={1344}
                height={756}
                sizes="(min-width: 768px) 50vw, 100vw"
                className={styles.editorialImg}
              />
            </div>
            <div className={styles.editorialBody}>
              <p className={`${styles.mono} ${styles.editorialTag}`}>
                01 · Contexto editorial claro
              </p>
              <h3 className={styles.editorialTitle}>Leitura, diário e planejamento</h3>
              <p className={styles.editorialDesc}>
                Páginas pautadas em papel creme para organizar a manhã, escrever com calma e revisar metas sem ruído.
              </p>
            </div>
          </article>

          <article className={`${styles.editorialCard} ${styles.editorialCardDark}`}>
            <div className={styles.editorialMedia}>
              <Image
                src="/landing/studio-focus.png"
                alt="Espaço de trabalho minimalista em modo escuro com caderno iluminado por luz âmbar"
                width={1344}
                height={756}
                sizes="(min-width: 768px) 50vw, 100vw"
                className={styles.editorialImg}
              />
            </div>
            <div className={styles.editorialBody}>
              <p className={`${styles.mono} ${styles.editorialTagDark}`}>
                02 · Contexto de trabalho escuro
              </p>
              <h3 className={styles.editorialTitleDark}>Foco profundo de 25 minutos</h3>
              <p className={styles.editorialDescDark}>
                Superfície em grafite escuro onde apenas foco âmbar, agenda e hábitos se destacam na rotina.
              </p>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
