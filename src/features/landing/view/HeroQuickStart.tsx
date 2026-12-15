"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import styles from "./landingStyles";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function HeroQuickStart() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleaned = email.trim();
    if (!cleaned) {
      setError(null);
      router.push("/criar-conta");
      return;
    }

    if (!EMAIL_PATTERN.test(cleaned)) {
      setError("Digite um e-mail válido para continuar.");
      inputRef.current?.focus();
      return;
    }

    setError(null);
    router.push(`/criar-conta?email=${encodeURIComponent(cleaned)}`);
  }

  return (
    <form onSubmit={handleSubmit} className={styles.heroFormBlock} noValidate>
      <div className={styles.heroForm}>
        <label htmlFor="hero-email" className="sr-only">
          Digite seu e-mail para criar conta
        </label>
        <input
          ref={inputRef}
          id="hero-email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="Digite seu e-mail"
          value={email}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? "hero-email-error" : undefined}
          onChange={(event) => {
            setEmail(event.target.value);
            if (error) setError(null);
          }}
          className={styles.heroEmailInput}
        />
        <button type="submit" className={styles.btnHeroSubmit}>
          <span>Comece gratuitamente</span>
          <ArrowRight size={16} aria-hidden="true" className={styles.arrowIcon} />
        </button>
      </div>
      {error && (
        <p id="hero-email-error" role="alert" className={styles.heroFormError}>
          {error}
        </p>
      )}
    </form>
  );
}
