"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useState } from "react";
import { useCaderno } from "@/shared/lib/caderno-store";
import { AuthSplitLayout } from "@/features/auth/view/AuthSplitLayout";
import { PasswordField } from "@/features/auth/view/PasswordField";
import { useLoginViewModel } from "@/features/auth/viewmodel/useLoginViewModel";

export function LoginForm() {
  const router = useRouter();
  const { login } = useCaderno();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [forgotInfo, setForgotInfo] = useState(false);
  const [code, setCode] = useState("");

  const [{ loading, error }, { handleLogin, handleResetPasswordAndLogin, clearError }] =
    useLoginViewModel(undefined, login);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (forgotInfo) {
      const ok = await handleResetPasswordAndLogin(email, code, password);
      if (ok) {
        setForgotInfo(false);
        setCode("");
        router.push("/hoje");
      }
      return;
    }

    const ok = await handleLogin(email, password);
    if (ok) {
      router.push("/hoje");
    }
  }

  return (
    <AuthSplitLayout>
      <div>
        <h1 className="text-[2.25rem] sm:text-[2.5rem] font-semibold tracking-[-0.02em] text-[var(--text-light-primary)] leading-tight">
          {forgotInfo ? "Redefinir senha" : "Entrar"}
        </h1>
        <p className="mt-2 text-sm text-[var(--text-light-secondary)]">
          {forgotInfo
            ? "Use o código gerado no menu Recuperação da conta e escolha uma nova senha."
            : "Acesse seu Caderno para voltar ao seu dia."}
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
              className="w-full border border-[var(--surface-light-border)] bg-[var(--surface-light-bg)] px-4 py-3 text-sm text-[var(--text-light-primary)] placeholder:text-[var(--text-light-secondary)] rounded-lg transition-colors focus:outline-none focus:border-[#111111]"
            />
          </div>

          <div>
            {forgotInfo && (
              <label className="mb-4 block text-sm">
                Código de recuperação
                <input
                  className="mt-2 block w-full border p-3"
                  autoComplete="off"
                  value={code}
                  onChange={(event) => setCode(event.target.value)}
                />
              </label>
            )}
            <PasswordField
              label={forgotInfo ? "Nova senha" : "Senha"}
              id="login-password"
              placeholder="Digite sua senha"
              value={password}
              onChange={setPassword}
              autoComplete={forgotInfo ? "new-password" : "current-password"}
            />
            {!forgotInfo && (
              <p className="mt-2 text-xs text-[var(--text-light-secondary)]">
                Para recuperar a senha, use o código gerado antes em Configurações.
              </p>
            )}
            <div className="mt-2.5 flex justify-end">
              <button
                type="button"
                disabled={loading}
                onClick={() => {
                  setPassword("");
                  setCode("");
                  clearError();
                  setForgotInfo(!forgotInfo);
                }}
                className="text-xs font-medium text-[var(--text-light-primary)] underline underline-offset-4 hover:opacity-70 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
              >
                {forgotInfo ? "Voltar ao login" : "Esqueci minha senha"}
              </button>
            </div>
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
            disabled={loading}
            aria-busy={loading}
            className="w-full flex items-center justify-between bg-[#111111] text-white px-5 py-3.5 text-sm font-medium rounded-lg hover:bg-[#222222] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
          >
            <span>{forgotInfo ? "Salvar senha e entrar" : "Entrar"}</span>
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
          {" · "}
          <Link
            href="/ajuda"
            className="text-[var(--text-light-primary)] underline underline-offset-4 hover:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
          >
            Ajuda
          </Link>
        </p>
      </div>
    </AuthSplitLayout>
  );
}
