import { act, renderHook } from "@testing-library/react";
import { MemoryAuthDataSource } from "@/features/auth/infra/MemoryAuthDataSource";
import { AuthUseCases } from "@/features/auth/usecase/AuthUseCases";
import type { IAuthUseCases } from "@/features/auth/usecase/IAuthUseCases";
import { useLoginViewModel } from "@/features/auth/viewmodel/useLoginViewModel";
import { useRegisterViewModel } from "@/features/auth/viewmodel/useRegisterViewModel";

describe("Auth ViewModels", () => {
  function makeUseCases() {
    return new AuthUseCases(
      new MemoryAuthDataSource({
        users: [
          {
            name: "Marina Silva",
            email: "marina@exemplo.com",
            password: "segredo123",
            recoveryCode: "codigo-123",
          },
        ],
      }),
    );
  }

  describe("useLoginViewModel", () => {
    it("autentica com sucesso e atualiza estado do usuário", async () => {
      const useCases = makeUseCases();
      const { result } = renderHook(() => useLoginViewModel(useCases));

      expect(result.current[0]).toEqual({
        user: null,
        loading: false,
        error: null,
      });

      let success = false;
      await act(async () => {
        success = await result.current[1].handleLogin(
          "marina@exemplo.com",
          "segredo123",
        );
      });

      expect(success).toBe(true);
      expect(result.current[0]).toEqual({
        user: {
          name: "Marina Silva",
          email: "marina@exemplo.com",
          authenticated: true,
        },
        loading: false,
        error: null,
      });
    });

    it("expõe erro de domínio e permite limpar com clearError", async () => {
      const useCases = makeUseCases();
      const { result } = renderHook(() => useLoginViewModel(useCases));

      let success = true;
      await act(async () => {
        success = await result.current[1].handleLogin(
          "marina@exemplo.com",
          "errada",
        );
      });

      expect(success).toBe(false);
      expect(result.current[0].error).toBe("E-mail ou senha incorretos.");
      expect(result.current[0].loading).toBe(false);

      act(() => {
        result.current[1].clearError();
      });

      expect(result.current[0].error).toBeNull();
    });

    it("executa redefinição de senha seguida de login", async () => {
      const useCases = makeUseCases();
      const { result } = renderHook(() => useLoginViewModel(useCases));

      let success = false;
      await act(async () => {
        success = await result.current[1].handleResetPasswordAndLogin(
          "marina@exemplo.com",
          "codigo-123",
          "novasenha8",
        );
      });

      expect(success).toBe(true);
      expect(result.current[0].user?.email).toBe("marina@exemplo.com");
      expect(result.current[0].error).toBeNull();
    });

    it("converte erro inesperado não-DomainError em mensagem amigável", async () => {
      const fakeUseCases: IAuthUseCases = {
        validateLogin: jest.fn((c) => c),
        validateRegister: jest.fn((i) => i),
        validateResetPassword: jest.fn((i) => i),
        login: jest.fn().mockRejectedValue(new TypeError("boom")),
        register: jest.fn(),
        resetPassword: jest.fn(),
        resetPasswordAndLogin: jest.fn(),
      };
      const { result } = renderHook(() => useLoginViewModel(fakeUseCases));

      let success = true;
      await act(async () => {
        success = await result.current[1].handleLogin("a@b.com", "12345678");
      });

      expect(success).toBe(false);
      expect(result.current[0].error).toBe("Falha na conexão. Tente novamente.");
    });
  });

  describe("useRegisterViewModel", () => {
    it("cadastra usuário válido e atualiza estado", async () => {
      const useCases = makeUseCases();
      const { result } = renderHook(() => useRegisterViewModel(useCases));

      let success = false;
      await act(async () => {
        success = await result.current[1].handleRegister(
          "Carlos Souza",
          "carlos@exemplo.com",
          "senhaforte8",
        );
      });

      expect(success).toBe(true);
      expect(result.current[0]).toEqual({
        user: {
          name: "Carlos Souza",
          email: "carlos@exemplo.com",
          authenticated: true,
        },
        loading: false,
        error: null,
        passwordError: undefined,
      });
    });

    it("direciona validação de senha curta para passwordError e limpa quando solicitado", async () => {
      const useCases = makeUseCases();
      const { result } = renderHook(() => useRegisterViewModel(useCases));

      let success = true;
      await act(async () => {
        success = await result.current[1].handleRegister(
          "Carlos Souza",
          "carlos@exemplo.com",
          "1234567",
        );
      });

      expect(success).toBe(false);
      expect(result.current[0].error).toBeNull();
      expect(result.current[0].passwordError).toBe(
        "A senha deve ter pelo menos 8 caracteres.",
      );

      act(() => {
        result.current[1].clearPasswordError();
      });

      expect(result.current[0].passwordError).toBeUndefined();
    });

    it("expõe erro geral em conflito de e-mail e limpa com clearErrors", async () => {
      const useCases = makeUseCases();
      const { result } = renderHook(() => useRegisterViewModel(useCases));

      let success = true;
      await act(async () => {
        success = await result.current[1].handleRegister(
          "Marina",
          "marina@exemplo.com",
          "senhaforte8",
        );
      });

      expect(success).toBe(false);
      expect(result.current[0].error).toBe("E-mail já cadastrado.");
      expect(result.current[0].passwordError).toBeUndefined();

      act(() => {
        result.current[1].clearErrors();
      });

      expect(result.current[0].error).toBeNull();
    });
  });
});
