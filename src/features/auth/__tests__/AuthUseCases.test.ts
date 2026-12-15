/** @jest-environment node */
import type { IHttpClient } from "@/shared/infra/http/httpClient";
import {
  AuthError,
  ConflictError,
  DataSourceError,
  ValidationError,
} from "@/shared/model/errors/DomainErrors";
import { HttpAuthDataSource } from "@/features/auth/infra/HttpAuthDataSource";
import { MemoryAuthDataSource } from "@/features/auth/infra/MemoryAuthDataSource";
import { AuthUseCases } from "@/features/auth/usecase/AuthUseCases";

describe("AuthUseCases + MemoryAuthDataSource", () => {
  function makeUseCases() {
    const dataSource = new MemoryAuthDataSource({
      users: [
        {
          name: "Marina Silva",
          email: "marina@exemplo.com",
          password: "segredo123",
          recoveryCode: "codigo-valido-123",
        },
      ],
    });
    return new AuthUseCases(dataSource);
  }

  describe("login", () => {
    it("autentica usuário válido aplicando trim no e-mail", async () => {
      const useCases = makeUseCases();

      const session = await useCases.login({
        email: "  marina@exemplo.com  ",
        password: "segredo123",
      });

      expect(session.user).toEqual({
        name: "Marina Silva",
        email: "marina@exemplo.com",
        authenticated: true,
      });
    });

    it("rejeita e-mail inválido com ValidationError", async () => {
      const useCases = makeUseCases();

      await expect(
        useCases.login({ email: "email-invalido", password: "segredo123" }),
      ).rejects.toThrow(new ValidationError("Informe um e-mail válido."));
    });

    it("rejeita senha vazia com ValidationError", async () => {
      const useCases = makeUseCases();

      await expect(
        useCases.login({ email: "marina@exemplo.com", password: "" }),
      ).rejects.toThrow(new ValidationError("Digite sua senha para entrar."));
    });

    it("rejeita credenciais incorretas com AuthError", async () => {
      const useCases = makeUseCases();

      await expect(
        useCases.login({ email: "marina@exemplo.com", password: "errada" }),
      ).rejects.toThrow(new AuthError("E-mail ou senha incorretos."));
    });
  });

  describe("register", () => {
    it("cria nova conta válida e permite login em seguida", async () => {
      const useCases = makeUseCases();

      const created = await useCases.register({
        name: "  João Pedro  ",
        email: "  joao@exemplo.com ",
        password: "senhaforte8",
      });

      expect(created.user).toEqual({
        name: "João Pedro",
        email: "joao@exemplo.com",
        authenticated: true,
      });

      const logged = await useCases.login({
        email: "joao@exemplo.com",
        password: "senhaforte8",
      });
      expect(logged.user.name).toBe("João Pedro");
    });

    it("rejeita nome vazio ou acima do limite", async () => {
      const useCases = makeUseCases();

      await expect(
        useCases.register({
          name: "   ",
          email: "joao@exemplo.com",
          password: "senhaforte8",
        }),
      ).rejects.toThrow(new ValidationError("Informe seu nome completo."));

      await expect(
        useCases.register({
          name: "a".repeat(121),
          email: "joao@exemplo.com",
          password: "senhaforte8",
        }),
      ).rejects.toThrow(new ValidationError("Informe seu nome completo."));
    });

    it("rejeita senha menor que 8 caracteres com código INVALID_PASSWORD", async () => {
      const useCases = makeUseCases();

      try {
        await useCases.register({
          name: "João Pedro",
          email: "joao@exemplo.com",
          password: "1234567",
        });
        fail("Era esperado lançar ValidationError");
      } catch (error) {
        expect(error).toBeInstanceOf(ValidationError);
        expect((error as ValidationError).code).toBe("INVALID_PASSWORD");
        expect((error as ValidationError).message).toBe(
          "A senha deve ter pelo menos 8 caracteres.",
        );
      }
    });

    it("rejeita e-mail já cadastrado com ConflictError", async () => {
      const useCases = makeUseCases();

      await expect(
        useCases.register({
          name: "Marina Duplicada",
          email: "marina@exemplo.com",
          password: "senhaforte8",
        }),
      ).rejects.toThrow(new ConflictError("E-mail já cadastrado."));
    });
  });

  describe("resetPassword e resetPasswordAndLogin", () => {
    it("valida tamanho mínimo da nova senha e código obrigatório", async () => {
      const useCases = makeUseCases();

      await expect(
        useCases.resetPasswordAndLogin({
          email: "marina@exemplo.com",
          code: "codigo-valido-123",
          newPassword: "curta",
        }),
      ).rejects.toThrow(
        new ValidationError("Use pelo menos 8 caracteres na nova senha."),
      );

      await expect(
        useCases.resetPasswordAndLogin({
          email: "marina@exemplo.com",
          code: "   ",
          newPassword: "novasenhaforte",
        }),
      ).rejects.toThrow(
        new ValidationError("Confira seu e-mail e o código de recuperação."),
      );
    });

    it("redefine a senha, consome o código e autentica com a nova senha", async () => {
      const useCases = makeUseCases();

      const session = await useCases.resetPasswordAndLogin({
        email: "marina@exemplo.com",
        code: "codigo-valido-123",
        newPassword: "novasenhaforte",
      });

      expect(session.user.authenticated).toBe(true);

      await expect(
        useCases.resetPassword({
          email: "marina@exemplo.com",
          code: "codigo-valido-123",
          newPassword: "outrasenhaforte",
        }),
      ).rejects.toThrow(
        new ValidationError("Confira seu e-mail e o código de recuperação."),
      );
    });
  });
});

describe("HttpAuthDataSource", () => {
  function makeHttpClient(overrides?: Partial<IHttpClient>): IHttpClient {
    return {
      request: jest.fn(),
      get: jest.fn(),
      post: jest.fn(),
      put: jest.fn(),
      patch: jest.fn(),
      delete: jest.fn(),
      ...overrides,
    };
  }

  it("envia payloads exatos para /api/session e /api/recovery", async () => {
    const post = jest
      .fn()
      .mockResolvedValueOnce({
        state: { user: { name: "Marina", email: "m@x.com", authenticated: true } },
        revision: 3,
      })
      .mockResolvedValueOnce({
        state: { user: { name: "Lucas", email: "l@x.com", authenticated: true } },
        revision: 1,
      })
      .mockResolvedValueOnce(undefined);

    const dataSource = new HttpAuthDataSource(makeHttpClient({ post }));

    const loginRes = await dataSource.login({ email: "m@x.com", password: "123" });
    expect(loginRes).toEqual({
      user: { name: "Marina", email: "m@x.com", authenticated: true },
      revision: 3,
    });
    expect(post).toHaveBeenNthCalledWith(
      1,
      "/api/session",
      { email: "m@x.com", password: "123" },
      { defaultErrorMessage: "Não foi possível entrar." },
    );

    const regRes = await dataSource.register({
      name: "Lucas",
      email: "l@x.com",
      password: "password8",
    });
    expect(regRes.revision).toBe(1);
    expect(post).toHaveBeenNthCalledWith(
      2,
      "/api/session",
      { email: "l@x.com", password: "password8", name: "Lucas" },
      { defaultErrorMessage: "Não foi possível entrar." },
    );

    await dataSource.resetPassword({
      email: "m@x.com",
      code: "abc",
      newPassword: "newpassword8",
    });
    expect(post).toHaveBeenNthCalledWith(
      3,
      "/api/recovery",
      { action: "reset", email: "m@x.com", code: "abc", password: "newpassword8" },
      { defaultErrorMessage: "Confira seu e-mail e o código de recuperação." },
    );
  });

  it("traduz erros técnicos inesperados em DataSourceError", async () => {
    const post = jest.fn().mockRejectedValue(new TypeError("network"));
    const dataSource = new HttpAuthDataSource(makeHttpClient({ post }));

    await expect(
      dataSource.login({ email: "m@x.com", password: "123" }),
    ).rejects.toThrow(new DataSourceError("Falha na conexão. Tente novamente."));
  });
});
