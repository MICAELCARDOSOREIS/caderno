import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, beforeEach, vi } from "vitest";
import { CadernoProvider } from "@/shared/lib/caderno-store";
import { AgendaView } from "@/features/agenda";

vi.mock("@/shared/lib/date", async (original) => ({
  ...await original<typeof import("@/shared/lib/date")>(),
  getTodayISO: () => "2026-12-11",
}));

vi.mock("next/navigation", () => ({
  usePathname: () => "/agenda",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
}));

function renderAgenda() {
  return render(
    <CadernoProvider>
      <AgendaView />
    </CadernoProvider>
  );
}

describe("AgendaView (Feature F4)", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("renderiza cabeçalho, semana padrão, compromissos e resumo do dia", () => {
    renderAgenda();

    expect(
      screen.getByRole("heading", { name: "Agenda", level: 1 })
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Seus compromissos de trabalho e da vida pessoal, em um só lugar."
      )
    ).toBeInTheDocument();

    expect(screen.getByText("7 a 13 de dezembro de 2026")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Sex 11 Hoje" })
    ).toHaveAttribute("aria-pressed", "true");
    expect(
      screen.getByText("Sexta-feira, 11 de dezembro")
    ).toBeInTheDocument();

    expect(screen.getByText("Reunião de produto")).toBeInTheDocument();
    expect(screen.getByText("Enviar relatório semanal")).toBeInTheDocument();
    expect(screen.getByText("Passar no mercado")).toBeInTheDocument();

    expect(screen.getByText("Resumo do dia")).toBeInTheDocument();
    expect(screen.getByText("1 de 3 itens concluídos")).toBeInTheDocument();
    expect(screen.getByText("2 pendências")).toBeInTheDocument();
  });

  it("permite navegar entre semanas e selecionar dias", () => {
    renderAgenda();

    fireEvent.click(screen.getByRole("button", { name: /Próxima/i }));
    expect(screen.getByText("14 a 20 de dezembro de 2026")).toBeInTheDocument();
    expect(
      screen.getByText("Sexta-feira, 18 de dezembro")
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Anterior/i }));
    expect(screen.getByText("7 a 13 de dezembro de 2026")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Seg 7" }));
    expect(
      screen.getByText("Segunda-feira, 7 de dezembro")
    ).toBeInTheDocument();
    expect(
      screen.getByText("Nenhum compromisso para este filtro.")
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Hoje" }));
    expect(
      screen.getByText("Sexta-feira, 11 de dezembro")
    ).toBeInTheDocument();
  });

  it("filtra compromissos por Tudo, Trabalho e Pessoal", () => {
    renderAgenda();

    fireEvent.click(screen.getByRole("button", { name: "Trabalho" }));
    expect(screen.getByText("Reunião de produto")).toBeInTheDocument();
    expect(screen.getByText("Enviar relatório semanal")).toBeInTheDocument();
    expect(screen.queryByText("Passar no mercado")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Pessoal" }));
    expect(screen.queryByText("Reunião de produto")).not.toBeInTheDocument();
    expect(
      screen.queryByText("Enviar relatório semanal")
    ).not.toBeInTheDocument();
    expect(screen.getByText("Passar no mercado")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Tudo" }));
    expect(screen.getByText("Reunião de produto")).toBeInTheDocument();
    expect(screen.getByText("Passar no mercado")).toBeInTheDocument();
  });

  it("alterna conclusão da tarefa e atualiza o resumo do dia", () => {
    renderAgenda();

    const checkbox = screen.getByRole("checkbox", {
      name: 'Marcar "Enviar relatório semanal" como concluída',
    });
    fireEvent.click(checkbox);

    expect(
      screen.getByText("Enviar relatório semanal")
    ).toHaveClass("line-through");
    expect(screen.getByText("Concluída • Planilha Q4")).toBeInTheDocument();
    expect(screen.getByText("2 de 3 itens concluídos")).toBeInTheDocument();
    expect(screen.getByText("1 pendência")).toBeInTheDocument();
  });

  it("cria nova tarefa pelo modal + Nova tarefa e atualiza lista e resumo", () => {
    renderAgenda();

    fireEvent.click(screen.getByRole("button", { name: /Nova tarefa/i }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Título"), {
      target: { value: "Ler capítulo 4" },
    });
    fireEvent.change(screen.getByLabelText("Subtítulo"), {
      target: { value: "Livro de arquitetura" },
    });
    fireEvent.click(
      screen
        .getByRole("dialog")
        .querySelector('button[aria-pressed="false"]') as HTMLButtonElement
    );
    fireEvent.change(screen.getByLabelText("Horário"), {
      target: { value: "20:00" },
    });

    fireEvent.click(screen.getByRole("button", { name: "Adicionar tarefa" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByText("Ler capítulo 4")).toBeInTheDocument();
    expect(
      screen.getByText("Pessoal • Livro de arquitetura")
    ).toBeInTheDocument();
    expect(screen.getByText("1 de 4 itens concluídos")).toBeInTheDocument();
    expect(screen.getByText("3 pendências")).toBeInTheDocument();
  });

  it("edita e exclui tarefa de forma otimista", () => {
    render(
      <CadernoProvider>
        <AgendaView />
      </CadernoProvider>
    );

    fireEvent.click(screen.getByRole("button", { name: "Editar tarefa Reunião de produto" }));
    fireEvent.change(screen.getByLabelText("Título"), { target: { value: "Proposta revisada" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar alterações" }));

    expect(screen.getByText("Proposta revisada")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Excluir tarefa Proposta revisada" }));
    expect(screen.queryByText("Proposta revisada")).not.toBeInTheDocument();
  });

  it("adiciona, conclui e remove subtarefas de uma tarefa", () => {
    render(
      <CadernoProvider>
        <AgendaView />
      </CadernoProvider>
    );

    fireEvent.click(screen.getByRole("button", { name: "Subtarefas de Reunião de produto" }));
    fireEvent.change(screen.getByLabelText("Adicionar subtarefa em Reunião de produto"), {
      target: { value: "Revisar pauta" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Adicionar" }));

    expect(screen.getByText("Revisar pauta")).toBeInTheDocument();
    expect(screen.getByText(/0\/1 etapas/)).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText("Revisar pauta"));
    expect(screen.getByText(/1\/1 etapas/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Remover subtarefa Revisar pauta" }));
    expect(screen.queryByText("Revisar pauta")).not.toBeInTheDocument();
  });

  it("cria tarefa recorrente diária e agenda o dia seguinte ao concluir", () => {
    render(
      <CadernoProvider>
        <AgendaView />
      </CadernoProvider>
    );

    fireEvent.click(screen.getByRole("button", { name: "Nova tarefa" }));
    fireEvent.change(screen.getByLabelText("Título"), { target: { value: "Daily standup" } });
    fireEvent.change(screen.getByLabelText("Horário"), { target: { value: "09:15" } });
    fireEvent.change(screen.getByLabelText("Repetição"), { target: { value: "daily" } });
    fireEvent.click(screen.getByRole("button", { name: "Adicionar tarefa" }));

    expect(screen.getByText(/Diária/)).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('Marcar "Daily standup" como concluída'));

    fireEvent.click(screen.getByRole("button", { name: /Sáb 12/ }));
    expect(screen.getByText("Daily standup")).toBeInTheDocument();
  });

  it("alterna para visão mensal e destaca tarefas urgentes", () => {
    render(
      <CadernoProvider>
        <AgendaView />
      </CadernoProvider>
    );

    fireEvent.click(screen.getByRole("button", { name: "Mês" }));
    expect(screen.getByRole("group", { name: "Calendário mensal" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Nova tarefa" }));
    fireEvent.change(screen.getByLabelText("Título"), { target: { value: "Entrega crítica" } });
    fireEvent.change(screen.getByLabelText("Horário"), { target: { value: "17:00" } });
    fireEvent.click(screen.getByLabelText("Marcar como urgente"));
    fireEvent.click(screen.getByRole("button", { name: "Adicionar tarefa" }));

    expect(screen.getByText("Entrega crítica")).toBeInTheDocument();
    expect(screen.getByText(/Urgente/)).toBeInTheDocument();
  });
});
