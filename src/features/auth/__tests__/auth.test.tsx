import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { INITIAL_CADERNO_STATE } from "@/shared/lib/seed";
import { LoginForm, RegisterForm } from "@/features/auth";
import { CadernoProvider } from "@/shared/lib/caderno-store";

const mockPush = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: mockPush,
    replace: vi.fn(),
    prefetch: vi.fn(),
  }),
}));

function renderWithProvider(ui: React.ReactNode) {
  return render(<CadernoProvider>{ui}</CadernoProvider>);
}

describe("F2 — Autenticação", () => {
  beforeEach(() => {
    mockPush.mockClear();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ state: INITIAL_CADERNO_STATE, revision: 0 })));
    window.localStorage.clear();
  });

  afterEach(() => { vi.unstubAllGlobals(); });

  describe("Tela Entrar (/entrar)", () => {
    it("renderiza layout dividido, textos e campos da tela de login", () => {
      renderWithProvider(<LoginForm />);

      expect(screen.getByText("Caderno.")).toBeInTheDocument();
      expect(screen.getByText("Organizador pessoal")).toBeInTheDocument();
      expect(screen.getByText("CADERNO.")).toBeInTheDocument();
      expect(
        screen.getByRole("link", { name: /Voltar ao início/i })
      ).toHaveAttribute("href", "/");

      expect(
        screen.getByRole("heading", { name: "Entrar" })
      ).toBeInTheDocument();
      expect(
        screen.getByText("Acesse seu Caderno para voltar ao seu dia.")
      ).toBeInTheDocument();

      expect(screen.getByLabelText("E-mail")).toHaveAttribute(
        "placeholder",
        "voce@exemplo.com"
      );
      expect(screen.getByLabelText("Senha")).toHaveAttribute(
        "placeholder",
        "Digite sua senha"
      );
      expect(
        screen.getByRole("button", { name: "Esqueci minha senha" })
      ).toBeInTheDocument();
      expect(
        screen.getByRole("link", { name: "Criar conta" })
      ).toHaveAttribute("href", "/criar-conta");
    });

    it("alterna visibilidade da senha entre Mostrar e Ocultar", () => {
      renderWithProvider(<LoginForm />);

      const passwordInput = screen.getByLabelText("Senha");
      expect(passwordInput).toHaveAttribute("type", "password");

      const toggleBtn = screen.getByRole("button", { name: "Mostrar" });
      fireEvent.click(toggleBtn);

      expect(passwordInput).toHaveAttribute("type", "text");
      expect(
        screen.getByRole("button", { name: "Ocultar" })
      ).toHaveAttribute("aria-pressed", "true");

      fireEvent.click(screen.getByRole("button", { name: "Ocultar" }));
      expect(passwordInput).toHaveAttribute("type", "password");
    });

    it("realiza login válido e redireciona para /hoje", async () => {
      renderWithProvider(<LoginForm />);

      fireEvent.change(screen.getByLabelText("E-mail"), {
        target: { value: "marina@exemplo.com" },
      });
      fireEvent.change(screen.getByLabelText("Senha"), {
        target: { value: "segredo123" },
      });

      fireEvent.click(screen.getByRole("button", { name: /Entrar/i }));

      await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/hoje"));
      expect(fetch).toHaveBeenCalledWith("/api/session", expect.objectContaining({
        method: "POST", body: JSON.stringify({ email: "marina@exemplo.com", password: "segredo123" }),
      }));
      expect(window.localStorage.getItem("caderno.state.v1")).toBeNull();
    });
  });

  describe("Tela Criar conta (/criar-conta)", () => {
    it("renderiza campos de cadastro e dica de senha", () => {
      renderWithProvider(<RegisterForm />);

      expect(
        screen.getByRole("heading", { name: "Criar conta" })
      ).toBeInTheDocument();
      expect(
        screen.getByText(
          "Crie seu Caderno para organizar foco, agenda e hábitos."
        )
      ).toBeInTheDocument();
      expect(screen.getByLabelText("Nome")).toHaveAttribute(
        "placeholder",
        "Seu nome completo"
      );
      expect(screen.getByLabelText("E-mail")).toHaveAttribute(
        "placeholder",
        "voce@exemplo.com"
      );
      expect(screen.getByLabelText("Senha")).toHaveAttribute(
        "placeholder",
        "Crie uma senha"
      );
      expect(
        screen.getByText("Use pelo menos 8 caracteres.")
      ).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Entrar" })).toHaveAttribute(
        "href",
        "/entrar"
      );
    });

    it("valida senha com mínimo de 8 caracteres antes de enviar", () => {
      renderWithProvider(<RegisterForm />);

      fireEvent.change(screen.getByLabelText("Nome"), {
        target: { value: "Marina Silva" },
      });
      fireEvent.change(screen.getByLabelText("E-mail"), {
        target: { value: "marina@exemplo.com" },
      });
      fireEvent.change(screen.getByLabelText("Senha"), {
        target: { value: "1234567" },
      });

      fireEvent.click(screen.getByRole("button", { name: /Criar conta/i }));

      expect(screen.getByRole("alert")).toHaveTextContent(
        "A senha deve ter pelo menos 8 caracteres."
      );
      expect(mockPush).not.toHaveBeenCalled();
    });

    it("cria conta válida com nome e redireciona para /hoje", async () => {
      renderWithProvider(<RegisterForm />);

      fireEvent.change(screen.getByLabelText("Nome"), {
        target: { value: "Marina Silva" },
      });
      fireEvent.change(screen.getByLabelText("E-mail"), {
        target: { value: "marina@exemplo.com" },
      });
      fireEvent.change(screen.getByLabelText("Senha"), {
        target: { value: "senhaforte8" },
      });

      fireEvent.click(screen.getByRole("button", { name: /Criar conta/i }));

      await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/hoje"));
      expect(fetch).toHaveBeenCalledWith("/api/session", expect.objectContaining({
        method: "POST", body: JSON.stringify({ email: "marina@exemplo.com", password: "senhaforte8", name: "Marina Silva" }),
      }));
      expect(window.localStorage.getItem("caderno.state.v1")).toBeNull();
    });
  });
});
