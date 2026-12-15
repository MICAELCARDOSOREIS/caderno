"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { DomainError, ValidationError } from "@/shared/model/errors/DomainErrors";
import { authUseCases, resolveAuthUseCases } from "@/features/auth/di/container";
import type { StoreLoginFn } from "@/features/auth/infra/CadernoStoreAuthDataSource";
import type { AuthUser, RegisterInput } from "@/features/auth/model/AuthTypes";
import type { IAuthUseCases } from "@/features/auth/usecase/IAuthUseCases";

export type RegisterState = {
  user: AuthUser | null;
  loading: boolean;
  error: string | null;
  passwordError: string | undefined;
};

export type RegisterActions = {
  handleRegister: (
    name: string,
    email: string,
    password: string,
  ) => Promise<boolean>;
  clearErrors: () => void;
  clearPasswordError: () => void;
};

/**
 * ViewModel da tela de criação de conta.
 * Não contém JSX nem navegação; expõe estado e ações em tupla `[state, actions]`.
 */
export function useRegisterViewModel(
  auth: IAuthUseCases = authUseCases,
  storeLogin?: StoreLoginFn,
): [RegisterState, RegisterActions] {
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
  const [passwordError, setPasswordError] = useState<string | undefined>(
    undefined,
  );
  const inFlightRef = useRef(false);

  const clearErrors = useCallback(() => {
    setError(null);
    setPasswordError(undefined);
  }, []);

  const clearPasswordError = useCallback(() => {
    setPasswordError(undefined);
  }, []);

  const handleRegister = useCallback(
    async (name: string, email: string, password: string): Promise<boolean> => {
      if (inFlightRef.current) return false;
      setError(null);
      setPasswordError(undefined);

      let validated: RegisterInput;
      try {
        validated = resolvedAuth.validateRegister({ name, email, password });
      } catch (err) {
        if (err instanceof ValidationError && err.code === "INVALID_PASSWORD") {
          setPasswordError(err.message);
        } else {
          setError(
            err instanceof DomainError
              ? err.message
              : "Falha na conexão. Tente novamente.",
          );
        }
        return false;
      }

      inFlightRef.current = true;
      setLoading(true);
      try {
        const session = await resolvedAuth.register(validated);
        setUser(session.user);
        return true;
      } catch (err) {
        if (err instanceof ValidationError && err.code === "INVALID_PASSWORD") {
          setPasswordError(err.message);
        } else {
          setError(
            err instanceof DomainError
              ? err.message
              : "Falha na conexão. Tente novamente.",
          );
        }
        return false;
      } finally {
        inFlightRef.current = false;
        setLoading(false);
      }
    },
    [resolvedAuth],
  );

  const state = useMemo<RegisterState>(
    () => ({ user, loading, error, passwordError }),
    [user, loading, error, passwordError],
  );

  const actions = useMemo<RegisterActions>(
    () => ({ handleRegister, clearErrors, clearPasswordError }),
    [handleRegister, clearErrors, clearPasswordError],
  );

  return [state, actions];
}
