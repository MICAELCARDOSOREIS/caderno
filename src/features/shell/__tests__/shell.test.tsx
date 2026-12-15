import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { INITIAL_CADERNO_STATE } from "@/shared/lib/seed";
import { CadernoProvider, useCaderno } from "@/shared/lib/caderno-store";
import { ConfiguracoesView } from "@/features/configuracoes";
import { AppShell } from "../view/AppShell";

const mockPush = jest.fn();

jest.mock("next/navigation", () => ({
  usePathname: () => "/hoje",
  useRouter: () => ({ push: mockPush, replace: jest.fn() }),
}));

describe("Shell — Busca rápida (Ctrl+K) e Lembretes", () => {
  beforeEach(() => {
    mockPush.mockReset();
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
    expect(mockPush).toHaveBeenCalledWith("/agenda");
  });

  it("alterna lembretes na página de Configurações e exibe link no rodapé", async () => {
    render(
      <CadernoProvider>
        <ConfiguracoesView />
      </CadernoProvider>
    );

    expect(screen.getByRole("link", { name: "Configurações" })).toHaveAttribute("href", "/configuracoes");
    fireEvent.click(screen.getByRole("link", { name: "Notificações" }));
    const toggle = await screen.findByRole("button", { name: "Ativar lembretes" });
    fireEvent.click(toggle);
    expect(screen.getByRole("button", { name: "Lembretes ativos" })).toHaveAttribute("aria-pressed", "true");
  });
});

it("registra uma única vez o foco vencido durante a recarga", () => {
  const initial = structuredClone(INITIAL_CADERNO_STATE);
  initial.user = {name:"Teste",email:"timer@example.org",authenticated:true};
  initial.focus = {...initial.focus, durationMinutes:25, sessions:[]};
  const key = "caderno:foco:" + initial.user.email;
  const end = Date.now()-5000;
  sessionStorage.setItem(key, JSON.stringify({duration:1500,end,remaining:null}));
  let saved = initial;
  function Probe() {
    saved = useCaderno().state;
    return null;
  }
  const mount = () => render(<CadernoProvider initialState={saved}>
    <AppShell breadcrumb="Hoje"><Probe /></AppShell>
  </CadernoProvider>);
  mount().unmount();
  expect(saved.focus.sessions).toMatchObject([{id:"focus-"+end,minutes:25}]);
  mount().unmount();
  expect(saved.focus.sessions).toHaveLength(1);
  sessionStorage.removeItem(key);
});
