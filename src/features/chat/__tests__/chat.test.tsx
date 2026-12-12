import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CadernoProvider, useCaderno } from "@/shared/lib/caderno-store";
import { ChatView } from "../ChatView";

vi.mock("next/navigation", () => ({
  usePathname: () => "/chat",
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
  }),
}));

function TaskCounterProbe() {
  const { state } = useCaderno();
  return (
    <div data-testid="tasks-probe">
      {state.tasks.map((t) => `${t.title}@${t.time}`).join("|")}
    </div>
  );
}

function renderChatWithProvider() {
  return render(
    <CadernoProvider>
      <ChatView />
      <TaskCounterProbe />
    </CadernoProvider>
  );
}

describe("F11 — Chat IA (/chat)", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("exibe conversas recentes, aviso discreto e histórico da conversa ativa", () => {
    renderChatWithProvider();

    expect(screen.getByText("Conversas")).toBeInTheDocument();
    expect(screen.getByText("Organizar minha tarde")).toBeInTheDocument();
    expect(screen.getByText("Roteiro da proposta")).toBeInTheDocument();
    expect(screen.getByText("Lista de leituras")).toBeInTheDocument();

    expect(
      screen.getByText(
        "Confira as sugestões antes de aplicá-las à sua agenda."
      )
    ).toBeInTheDocument();

    expect(screen.getByText("Revisar indicadores Q4")).toBeInTheDocument();
  });

  it("filtra conversas pelo campo Pesquisar", () => {
    renderChatWithProvider();

    const searchInput = screen.getByLabelText("Pesquisar conversas");
    fireEvent.change(searchInput, { target: { value: "Roteiro" } });

    expect(screen.getByText("Roteiro da proposta")).toBeInTheDocument();
    expect(screen.queryByText("Lista de leituras")).not.toBeInTheDocument();

    fireEvent.change(searchInput, { target: { value: "inexistente" } });
    expect(
      screen.getByText("Nenhuma conversa encontrada.")
    ).toBeInTheDocument();
  });

  it("envia mensagem do usuário e gera resposta estruturada do assistente", () => {
    renderChatWithProvider();

    fireEvent.click(
      screen.getByRole("button", { name: "Nova conversa" })
    );

    const messageInput = screen.getByLabelText("Mensagem");
    fireEvent.change(messageInput, {
      target: { value: "Agendar revisão da proposta às 16:00" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Enviar mensagem" }));

    expect(
      screen.getByText("Agendar revisão da proposta às 16:00")
    ).toBeInTheDocument();
    expect(
      screen.getByText("Revisar proposta de arquitetura")
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Aplicar à Agenda" })
    ).toBeInTheDocument();
  });

  it("aplica sugestão do assistente diretamente à Agenda", () => {
    renderChatWithProvider();

    const applyButton = screen.getByRole("button", {
      name: "Aplicar à Agenda",
    });
    fireEvent.click(applyButton);

    expect(
      screen.getByRole("button", { name: "Aplicado à Agenda" })
    ).toBeDisabled();

    expect(screen.getByTestId("tasks-probe").textContent).toContain(
      "Revisar indicadores Q4@15:00"
    );
  });
});
