import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CadernoProvider } from "@/shared/lib/caderno-store";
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

  it("alterna o botão de lembretes no navegador", () => {
    render(
      <CadernoProvider>
        <AppShell breadcrumb="Hoje">
          <div>Conteúdo</div>
        </AppShell>
      </CadernoProvider>
    );

    const toggle = screen.getByRole("button", { name: "Ativar lembretes" });
    fireEvent.click(toggle);
    expect(screen.getByRole("button", { name: "Desativar lembretes" })).toHaveAttribute("aria-pressed", "true");
  });
});
