"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { DomainError } from "@/shared/model/errors/DomainErrors";
import { authUseCases, resolveAuthUseCases } from "@/features/auth/di/container";
import type { StoreLoginFn } from "@/features/auth/infra/CadernoStoreAuthDataSource";
import type {
  AuthCredentials,
  AuthUser,
  RecoveryResetInput,
} from "@/features/auth/model/AuthTypes";
import type { IAuthUseCases } from "@/features/auth/usecase/IAuthUseCases";

export type LoginState = {
  user: AuthUser | null;
  loading: boolean;
  error: string | null;
};

export type LoginActions = {
  handleLogin: (email: string, password: string) => Promise<boolean>;
  handleResetPasswordAndLogin: (
    email: string,
    code: string,
    newPassword: string,
  ) => Promise<boolean>;
  clearError: () => void;
};

/**
 * ViewModel da tela de login e recuperação de senha.
 * Não contém JSX nem navegação; expõe estado e ações em tupla `[state, actions]`.
 */
export function useLoginViewModel(
  auth: IAuthUseCases = authUseCases,
  storeLogin?: StoreLoginFn,
): [LoginState, LoginActions] {
  const resolvedAuth = useMemo(
    () =>
      storeLogin && auth === authUseCases
        ? resolveAuthUseCases(storeLogin)
        : auth,
    [auth, storeLogin],
  );

  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inFlightRef = useRef(false);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const handleLogin = useCallback(
    async (email: string, password: string): Promise<boolean> => {
      if (inFlightRef.current) return false;
      setError(null);

      let validated: AuthCredentials;
      try {
        validated = resolvedAuth.validateLogin({ email, password });
      } catch (err) {
        setError(
          err instanceof DomainError
            ? err.message
            : "Falha na conexão. Tente novamente.",
        );
        return false;
      }

      inFlightRef.current = true;
      setLoading(true);
      try {
        const session = await resolvedAuth.login(validated);
        setUser(session.user);
        return true;
      } catch (err) {
        setError(
          err instanceof DomainError
            ? err.message
            : "Falha na conexão. Tente novamente.",
        );
        return false;
      } finally {
        inFlightRef.current = false;
        setLoading(false);
      }
    },
    [resolvedAuth],
  );

  const handleResetPasswordAndLogin = useCallback(
    async (
      email: string,
      code: string,
      newPassword: string,
    ): Promise<boolean> => {
      if (inFlightRef.current) return false;
      setError(null);

      let validated: RecoveryResetInput;
      try {
        validated = resolvedAuth.validateResetPassword({
          email,
          code,
          newPassword,
        });
      } catch (err) {
        setError(
          err instanceof DomainError
            ? err.message
            : "Falha na conexão. Tente novamente.",
        );
        return false;
      }

      inFlightRef.current = true;
      setLoading(true);
      try {
        const session = await resolvedAuth.resetPasswordAndLogin(validated);
        setUser(session.user);
        return true;
      } catch (err) {
        setError(
          err instanceof DomainError
            ? err.message
            : "Falha na conexão. Tente novamente.",
        );
        return false;
      } finally {
        inFlightRef.current = false;
        setLoading(false);
      }
    },
    [resolvedAuth],
  );

  const state = useMemo<LoginState>(
    () => ({ user, loading, error }),
    [user, loading, error],
  );

  const actions = useMemo<LoginActions>(
    () => ({ handleLogin, handleResetPasswordAndLogin, clearError }),
    [handleLogin, handleResetPasswordAndLogin, clearError],
  );

  return [state, actions];
}
