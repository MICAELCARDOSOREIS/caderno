import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CadernoProvider } from "@/shared/lib/caderno-store";
import { ConfiguracoesView } from "@/features/configuracoes/ConfiguracoesView";
import { AppShell } from "../AppShell";

const push = vi.fn();

vi.mock("next/navigation", () => ({
  usePathname: () => "/hoje",
  useRouter: () => ({ push, replace: vi.fn() }),
}));

describe("Shell — Busca rápida (Ctrl+K) e Lembretes", () => {
  beforeEach(() => {
    push.mockReset();
    window.localStorage.clear();
  });

  it("abre a busca rápida com Ctrl+K, filtra resultados e navega ao item", () => {
    render(
      <CadernoProvider>
        <AppShell breadcrumb="Hoje">
          <div>Conteúdo</div>
        </AppShell>
      </CadernoProvider>
    );

    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    const searchInput = screen.getByLabelText("Buscar em todo o Caderno");
    expect(searchInput).toBeInTheDocument();

    fireEvent.change(searchInput, { target: { value: "Reunião de produto" } });
    fireEvent.click(screen.getByRole("option", { name: /Reunião de produto/ }));
    expect(push).toHaveBeenCalledWith("/agenda");
  });

  it("alterna lembretes na página de Configurações e exibe link no rodapé", () => {
    render(
      <CadernoProvider>
        <ConfiguracoesView />
      </CadernoProvider>
    );

    expect(screen.getByRole("link", { name: "Configurações" })).toHaveAttribute("href", "/configuracoes");
    const toggle = screen.getByRole("button", { name: "Ativar lembretes" });
    fireEvent.click(toggle);
    expect(screen.getByRole("button", { name: "Lembretes ativos" })).toHaveAttribute("aria-pressed", "true");
  });
});
