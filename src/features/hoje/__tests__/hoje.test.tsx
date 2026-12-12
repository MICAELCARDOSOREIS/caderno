import React from "react";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { describe, it, expect, beforeEach, vi } from "vitest";
import { CadernoProvider } from "@/shared/lib/caderno-store";
import { HojeView } from "@/features/hoje";

vi.mock("@/shared/lib/date", async (original) => ({
  ...await original<typeof import("@/shared/lib/date")>(),
  getTodayISO: () => "2026-12-11",
}));

vi.mock("next/navigation", () => ({
  usePathname: () => "/hoje",
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    prefetch: vi.fn(),
  }),
}));

function renderHoje() {
  return render(
    <CadernoProvider>
      <HojeView />
    </CadernoProvider>
  );
}

describe("Feature F3 — Hoje (/hoje)", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("renderiza saudação, Foco do Dia, Agenda, Hábitos e Acesso rápido", () => {
    renderHoje();

    expect(screen.getByText("SEXTA-FEIRA, 11 DE DEZEMBRO")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /^(Bom dia|Boa tarde|Boa noite), Marina/ })
    ).toBeInTheDocument();
    expect(
      screen.getByText(/tarefas pendentes hoje/)
    ).toBeInTheDocument();

    expect(
      screen.getByText("Revisar proposta de arquitetura")
    ).toBeInTheDocument();
    expect(screen.getByText("25:00")).toBeInTheDocument();

    expect(screen.getByText("1 de 3 itens concluídos")).toBeInTheDocument();
    expect(screen.getByText("1 de 2")).toBeInTheDocument();

    const quickAccess = screen.getByRole("region", { name: "Acesso rápido" });
    expect(within(quickAccess).getByRole("link", { name: /Ideias/i })).toHaveAttribute(
      "href",
      "/ideias"
    );
    expect(within(quickAccess).getByRole("link", { name: /Metas/i })).toHaveAttribute(
      "href",
      "/metas"
    );
    expect(
      within(quickAccess).getByRole("link", { name: /Biblioteca/i })
    ).toHaveAttribute("href", "/biblioteca");
  });

  it("filtra compromissos da Agenda por Tudo, Trabalho e Pessoal", () => {
    renderHoje();

    const filterGroup = screen.getByRole("group", {
      name: "Filtrar agenda por categoria",
    });

    expect(screen.getByText("3 itens")).toBeInTheDocument();
    expect(screen.getByText("Reunião de produto")).toBeInTheDocument();
    expect(screen.getByText("Enviar relatório semanal")).toBeInTheDocument();
    expect(screen.getByText("Passar no mercado")).toBeInTheDocument();

    fireEvent.click(within(filterGroup).getByRole("button", { name: "Trabalho" }));
    expect(screen.getByText("2 itens")).toBeInTheDocument();
    expect(screen.getByText("Reunião de produto")).toBeInTheDocument();
    expect(screen.getByText("Enviar relatório semanal")).toBeInTheDocument();
    expect(screen.queryByText("Passar no mercado")).not.toBeInTheDocument();

    fireEvent.click(within(filterGroup).getByRole("button", { name: "Pessoal" }));
    expect(screen.getByText("1 item")).toBeInTheDocument();
    expect(screen.getByText("Passar no mercado")).toBeInTheDocument();
    expect(screen.queryByText("Reunião de produto")).not.toBeInTheDocument();

    fireEvent.click(within(filterGroup).getByRole("button", { name: "Tudo" }));
    expect(screen.getByText("3 itens")).toBeInTheDocument();
  });

  it("alterna conclusão de tarefa e atualiza contador da Agenda", () => {
    renderHoje();

    expect(screen.getByText("1 de 3 itens concluídos")).toBeInTheDocument();

    const checkbox = screen.getByRole("checkbox", {
      name: "Marcar Enviar relatório semanal",
    });
    expect(checkbox).toHaveAttribute("aria-checked", "false");

    fireEvent.click(checkbox);

    expect(checkbox).toHaveAttribute("aria-checked", "true");
    expect(screen.getByText("2 de 3 itens concluídos")).toBeInTheDocument();
  });

  it("alterna conclusão de hábito e atualiza badge celeste", () => {
    renderHoje();

    expect(screen.getByText("1 de 2")).toBeInTheDocument();

    const checkbox = screen.getByRole("checkbox", {
      name: "Marcar Leitura 20 min",
    });
    expect(checkbox).toHaveAttribute("aria-checked", "false");

    fireEvent.click(checkbox);

    expect(checkbox).toHaveAttribute("aria-checked", "true");
    expect(screen.getByText("2 de 2")).toBeInTheDocument();
  });

  it("abre modal + Nova tarefa e adiciona compromisso à Agenda", () => {
    renderHoje();

    fireEvent.click(screen.getByRole("button", { name: "+ Nova tarefa" }));

    const dialog = screen.getByRole("dialog");
    expect(
      within(dialog).getByRole("heading", { name: "Nova tarefa" })
    ).toBeInTheDocument();

    fireEvent.change(within(dialog).getByLabelText("Título"), {
      target: { value: "Alinhar cronograma" },
    });
    fireEvent.change(within(dialog).getByLabelText("Descrição ou local"), {
      target: { value: "Chamada rápida" },
    });
    fireEvent.change(within(dialog).getByLabelText("Horário"), {
      target: { value: "16:30" },
    });

    fireEvent.click(
      within(dialog).getByRole("button", { name: "Adicionar tarefa" })
    );

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByText("Alinhar cronograma")).toBeInTheDocument();
    expect(screen.getByText("16:30")).toBeInTheDocument();
    expect(screen.getByText("4 itens")).toBeInTheDocument();
  });

  it("inicia e pausa o cronômetro inline do Foco do Dia", () => {
    renderHoje();

    const startBtn = screen.getByRole("button", { name: "Iniciar foco" });
    fireEvent.click(startBtn);

    expect(screen.getByRole("button", { name: "Pausar" })).toBeInTheDocument();
    expect(screen.getByText("Sessão em andamento")).toBeInTheDocument();
  });
});
