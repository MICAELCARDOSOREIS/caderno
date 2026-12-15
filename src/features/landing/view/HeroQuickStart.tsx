"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import styles from "../components/landing.module.css";

export function HeroQuickStart() {
  const router = useRouter();
  const [email, setEmail] = useState("");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleaned = email.trim();
    const destination = cleaned
      ? `/criar-conta?email=${encodeURIComponent(cleaned)}`
      : "/criar-conta";
    router.push(destination);
  }

  return (
    <form onSubmit={handleSubmit} className={styles.heroForm} noValidate>
      <label htmlFor="hero-email" className="sr-only">
        Digite seu e-mail para criar conta
      </label>
      <input
        id="hero-email"
        name="email"
        type="email"
        autoComplete="email"
        placeholder="Digite seu e-mail"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        className={styles.heroEmailInput}
      />
      <button type="submit" className={styles.btnHeroSubmit}>
        <span>Comece gratuitamente</span>
        <ArrowRight size={16} aria-hidden="true" className={styles.arrowIcon} />
      </button>
    </form>
  );
}
