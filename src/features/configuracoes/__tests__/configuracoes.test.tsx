import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { stubGlobal, unstubAllGlobals } from "@/shared/lib/test-stubs";
import { CadernoProvider } from "@/shared/lib/caderno-store";
import { ConfiguracoesView } from "../ConfiguracoesView";

jest.mock("next/navigation", () => ({
  usePathname: () => "/configuracoes",
  useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
}));

describe("ConfiguracoesView", () => {
  const fetchMock = jest.fn();

  beforeEach(() => {
    window.history.replaceState(null, "", "/configuracoes");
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
    stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    unstubAllGlobals();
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

    fireEvent.click(screen.getByRole("link", { name: "Aparência e offline" }));
    await screen.findByRole("heading", {name: "Aparência e dispositivo"});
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

    fireEvent.click(screen.getByRole("link", {name:"API e chaves"}));
    expect(screen.queryByRole("heading", { name: "Geração de imagens" })).toBeNull();
    fireEvent.click(await screen.findByRole("button", { name: "Editar conexão" }));

    const keyInput = screen.getByLabelText(/Nova chave secreta/);
    expect(keyInput).toHaveAttribute("type", "password");
    fireEvent.click(screen.getByRole("button", { name: "Mostrar chave secreta" }));
    expect(keyInput).toHaveAttribute("type", "text");
    fireEvent.click(screen.getByRole("button", { name: "Ocultar chave secreta" }));
    expect(keyInput).toHaveAttribute("type", "password");

    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    fireEvent.click(screen.getByRole("link", {name:"Modelos de IA"}));
    fireEvent.click(await screen.findByRole("button", { name: "Adicionar modelo" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Informe o nome e o identificador do modelo.");

    fetchMock.mockResolvedValueOnce(
      Response.json({
        models: [{ id: "m-1", label: "Llama local", modelId: "llama3.1" }],
        apiBaseUrl: "",
        hasApiKey: true,
        apiKeyPreview: "••••9999",
      }),
    );
    fireEvent.click(screen.getByRole("link", {name:"API e chaves"}));
    fireEvent.click(await screen.findByRole("button", { name: "Usar padrão" }));
    fireEvent.click(screen.getByRole("button", { name: "Restaurar padrão" }));
    await waitFor(() => {
      expect(screen.getByText("API de IA restaurada para o padrão.")).toBeInTheDocument();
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

    fireEvent.click(screen.getByRole("link", {name:"Aparência e offline"}));
    await screen.findByRole("heading", {name:"Aparência e dispositivo"});
    const themeSelect = screen.getByLabelText("Tema do painel");
    fireEvent.change(themeSelect, { target: { value: "claro" } });
    expect((themeSelect as HTMLSelectElement).value).toBe("claro");

    fireEvent.click(screen.getByRole("link", { name: "Lixeira e backup" }));
    fireEvent.click(await screen.findByRole("button", { name: "Backup do Caderno" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Fechar modal" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("link", { name: "Conta" }));
    fireEvent.click(await screen.findByRole("button", { name: "Recuperação da conta" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });
});
