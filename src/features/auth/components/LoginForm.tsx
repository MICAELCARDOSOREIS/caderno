"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useState } from "react";
import { useCaderno } from "@/shared/lib/caderno-store";
import { AuthSplitLayout } from "@/features/auth/components/AuthSplitLayout";
import { PasswordField } from "@/features/auth/components/PasswordField";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function LoginForm() {
  const router = useRouter();
  const { login } = useCaderno();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [forgotInfo, setForgotInfo] = useState(false);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmedEmail = email.trim();

    if (!EMAIL_REGEX.test(trimmedEmail)) {
      setError("Informe um e-mail válido.");
      return;
    }
    if (!password) {
      setError("Digite sua senha para entrar.");
      return;
    }

    setError(null);
    login(trimmedEmail);
    router.push("/hoje");
  }

  return (
    <AuthSplitLayout>
      <div>
        <h1 className="text-[2.25rem] sm:text-[2.5rem] font-semibold tracking-[-0.02em] text-[var(--text-light-primary)] leading-tight">
          Entrar
        </h1>
        <p className="mt-2 text-sm text-[var(--text-light-secondary)]">
          Acesse seu Caderno para voltar ao seu dia.
        </p>

        <form onSubmit={handleSubmit} noValidate className="mt-8 space-y-5">
          <div>
            <label
              htmlFor="login-email"
              className="block text-sm font-medium text-[var(--text-light-primary)] mb-2"
            >
              E-mail
            </label>
            <input
              id="login-email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="voce@exemplo.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full border border-[var(--surface-light-border)] bg-[var(--surface-light-bg)] px-4 py-3 text-sm text-[var(--text-light-primary)] placeholder:text-[var(--text-light-secondary)] rounded-[2px] transition-colors focus:outline-none focus:border-[#111111]"
            />
          </div>

          <div>
            <PasswordField
              id="login-password"
              placeholder="Digite sua senha"
              value={password}
              onChange={setPassword}
              autoComplete="current-password"
            />
            <div className="mt-2.5 flex justify-end">
              <button
                type="button"
                onClick={() => setForgotInfo((prev) => !prev)}
                className="text-xs font-medium text-[var(--text-light-primary)] underline underline-offset-4 hover:opacity-70 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
              >
                Esqueci minha senha
              </button>
            </div>
            {forgotInfo && (
              <p className="mt-2 text-xs text-[var(--text-light-secondary)]">
                Este ambiente salva sua sessão localmente. Entre com seu e-mail
                ou crie uma nova conta.
              </p>
            )}
          </div>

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
            className="w-full flex items-center justify-between bg-[#111111] text-white px-5 py-3.5 text-sm font-medium rounded-[2px] hover:bg-[#222222] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
          >
            <span>Entrar</span>
            <span aria-hidden="true">→</span>
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-[var(--text-light-secondary)]">
          Ainda não tem conta?{" "}
          <Link
            href="/criar-conta"
            className="font-medium text-[var(--text-light-primary)] underline underline-offset-4 hover:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
          >
            Criar conta
          </Link>
        </p>
      </div>
    </AuthSplitLayout>
  );
}
