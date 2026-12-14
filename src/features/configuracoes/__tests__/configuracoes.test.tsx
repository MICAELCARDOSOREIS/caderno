import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CadernoProvider } from "@/shared/lib/caderno-store";
import { ConfiguracoesView } from "../ConfiguracoesView";

vi.mock("next/navigation", () => ({
  usePathname: () => "/configuracoes",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

describe("ConfiguracoesView", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    window.localStorage.clear();
    fetchMock.mockReset();
    fetchMock.mockResolvedValue(
      Response.json({
        models: [{ id: "m-1", label: "Llama local", modelId: "llama3.1" }],
        apiBaseUrl: "http://localhost:11434/v1/chat/completions",
        hasApiKey: true,
        apiKeyPreview: "••••9999",
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("alinha o índice de navegação à ordem das seções e não duplica instruções de instalação", async () => {
    render(
      <CadernoProvider>
        <ConfiguracoesView />
      </CadernoProvider>,
    );

    const nav = screen.getByRole("navigation", { name: "Seções das configurações" });
    const links = Array.from(nav.querySelectorAll("a"));
    const hrefIds = links.map((a) => a.getAttribute("href")?.slice(1));
    const headings = Array.from(document.querySelectorAll("section > h2[id]")).map((h) => h.id);
    expect(hrefIds).toEqual(headings);

    expect(screen.getAllByText(/Instalar aplicativo ou Adicionar à Tela de Início/)).toHaveLength(1);
    expect(screen.getByRole("link", { name: /Abrir área offline/ })).toHaveAttribute("href", "/offline.html");
    expect(screen.getByText("Conta sincronizada")).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText("Llama local")).toBeInTheDocument();
    });
  });

  it("alterna visibilidade da chave secreta, valida formulário de modelo e restaura endpoint padrão", async () => {
    render(
      <CadernoProvider>
        <ConfiguracoesView />
      </CadernoProvider>,
    );

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Usar padrão" })).toBeInTheDocument();
    });

    const keyInput = screen.getByLabelText(/Chave secreta/);
    expect(keyInput).toHaveAttribute("type", "password");
    fireEvent.click(screen.getByRole("button", { name: "Mostrar chave secreta" }));
    expect(keyInput).toHaveAttribute("type", "text");
    fireEvent.click(screen.getByRole("button", { name: "Ocultar chave secreta" }));
    expect(keyInput).toHaveAttribute("type", "password");

    fireEvent.click(screen.getByRole("button", { name: "Adicionar modelo" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Informe o nome e o identificador do modelo.");

    fetchMock.mockResolvedValueOnce(
      Response.json({
        models: [{ id: "m-1", label: "Llama local", modelId: "llama3.1" }],
        apiBaseUrl: "",
        hasApiKey: true,
        apiKeyPreview: "••••9999",
      }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Usar padrão" }));
    await waitFor(() => {
      expect(screen.getByText("Endpoint restaurado para o padrão do servidor.")).toBeInTheDocument();
    });
    expect(screen.queryByRole("button", { name: "Usar padrão" })).not.toBeInTheDocument();
  });

  it("altera tema do painel e abre modais de recuperação e backup", async () => {
    render(
      <CadernoProvider>
        <ConfiguracoesView />
      </CadernoProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText("Llama local")).toBeInTheDocument();
    });

    const themeSelect = screen.getByLabelText("Tema do painel");
    fireEvent.change(themeSelect, { target: { value: "claro" } });
    expect((themeSelect as HTMLSelectElement).value).toBe("claro");

    fireEvent.click(screen.getByRole("button", { name: "Backup do Caderno" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Fechar modal" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Recuperação da conta" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });
});
