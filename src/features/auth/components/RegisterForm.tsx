"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useEffect, useState } from "react";
import { useCaderno } from "@/shared/lib/caderno-store";
import { AuthSplitLayout } from "@/features/auth/components/AuthSplitLayout";
import { PasswordField } from "@/features/auth/components/PasswordField";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function RegisterForm() {
  const router = useRouter();
  const { login } = useCaderno();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | undefined>(
    undefined
  );

  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const param = new URLSearchParams(window.location.search).get("email")?.trim();
    if (param) {
      setEmail((prev) => prev || param);
    }
  }, []);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();

    setError(null);
    setPasswordError(undefined);

    if (!trimmedName) {
      setError("Informe seu nome completo.");
      return;
    }
    if (!EMAIL_REGEX.test(trimmedEmail)) {
      setError("Informe um e-mail válido.");
      return;
    }
    if (password.length < 8) {
      setPasswordError("A senha deve ter pelo menos 8 caracteres.");
      return;
    }

    if (busy) return;
    setBusy(true);
    try {
      await login(trimmedEmail, password, trimmedName);
      router.push("/hoje");
    } catch (err) {
      setError(err instanceof Error && !(err instanceof TypeError || err instanceof SyntaxError)
        ? err.message : "Falha na conexão. Tente novamente.");
      setBusy(false);
    }
  }

  return (
    <AuthSplitLayout>
      <div>
        <h1 className="text-[2.25rem] sm:text-[2.5rem] font-semibold tracking-[-0.02em] text-[var(--text-light-primary)] leading-tight">
          Criar conta
        </h1>
        <p className="mt-2 text-sm text-[var(--text-light-secondary)]">
          Crie seu Caderno para organizar foco, agenda e hábitos.
        </p>

        <form onSubmit={handleSubmit} noValidate className="mt-8 space-y-5">
          <div>
            <label
              htmlFor="register-name"
              className="block text-sm font-medium text-[var(--text-light-primary)] mb-2"
            >
              Nome
            </label>
            <input
              id="register-name"
              name="name"
              type="text"
              autoComplete="name"
              placeholder="Seu nome completo"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full border border-[var(--surface-light-border)] bg-[var(--surface-light-bg)] px-4 py-3 text-sm text-[var(--text-light-primary)] placeholder:text-[var(--text-light-secondary)] rounded-lg transition-colors focus:outline-none focus:border-[#111111]"
            />
          </div>

          <div>
            <label
              htmlFor="register-email"
              className="block text-sm font-medium text-[var(--text-light-primary)] mb-2"
            >
              E-mail
            </label>
            <input
              id="register-email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="voce@exemplo.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full border border-[var(--surface-light-border)] bg-[var(--surface-light-bg)] px-4 py-3 text-sm text-[var(--text-light-primary)] placeholder:text-[var(--text-light-secondary)] rounded-lg transition-colors focus:outline-none focus:border-[#111111]"
            />
          </div>

          <PasswordField
            id="register-password"
            placeholder="Crie uma senha"
            value={password}
            onChange={(val) => {
              setPassword(val);
              if (passwordError && val.length >= 8) {
                setPasswordError(undefined);
              }
            }}
            autoComplete="new-password"
            hint="Use pelo menos 8 caracteres."
            error={passwordError}
          />

          {error && (
            <p
              role="alert"
              className="text-xs font-medium text-[var(--role-urgent)]"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={busy} aria-busy={busy}
            className="w-full flex items-center justify-between bg-[#111111] text-white px-5 py-3.5 text-sm font-medium rounded-lg hover:bg-[#222222] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
          >
            <span>Criar conta</span>
            <span aria-hidden="true">→</span>
          </button>
        </form>

        <p className="mt-4 text-center text-[11px] leading-relaxed text-[var(--text-light-secondary)]">
          Ao criar sua conta, você concorda com os{" "}
          <Link
            href="/termos"
            className="text-[var(--text-light-primary)] underline underline-offset-4 hover:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
          >
            Termos de Uso
          </Link>{" "}
          e a{" "}
          <Link
            href="/privacidade"
            className="text-[var(--text-light-primary)] underline underline-offset-4 hover:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
          >
            Política de Privacidade
          </Link>
          .
        </p>

        <p className="mt-4 text-center text-xs text-[var(--text-light-secondary)]">
          Já tem conta?{" "}
          <Link
            href="/entrar"
            className="font-medium text-[var(--text-light-primary)] underline underline-offset-4 hover:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
          >
            Entrar
          </Link>
        </p>
      </div>
    </AuthSplitLayout>
  );
}
