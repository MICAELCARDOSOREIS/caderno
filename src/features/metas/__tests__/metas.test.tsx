import { render, screen, fireEvent, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CadernoProvider } from "@/shared/lib/caderno-store";
import { MetasView } from "../components/MetasView";

vi.mock("next/navigation", () => ({
  usePathname: () => "/metas",
  useRouter: () => ({ push: vi.fn() }),
}));

function renderMetas() {
  return render(
    <CadernoProvider>
      <MetasView />
    </CadernoProvider>
  );
}

describe("Feature F8 — Metas (/metas)", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("exibe cabeçalho, panorama das metas e os 3 cards iniciais em andamento", () => {
    renderMetas();

    expect(screen.getByRole("heading", { name: "Metas", level: 1 })).toBeInTheDocument();
    expect(
      screen.getByText("Transforme seus objetivos em etapas que você pode acompanhar.")
    ).toBeInTheDocument();

    expect(screen.getByText("Panorama das metas")).toBeInTheDocument();
    expect(screen.getByText("3 metas em andamento")).toBeInTheDocument();
    expect(screen.getByText("MAIOR PROGRESSO")).toBeInTheDocument();
    expect(screen.getByText("Completar 10 sessões de foco · 60%")).toBeInTheDocument();

    expect(screen.getByText("Entregar a proposta de arquitetura")).toBeInTheDocument();
    expect(screen.getByText("2 de 4 etapas")).toBeInTheDocument();
    expect(screen.getByText("Completar 10 sessões de foco")).toBeInTheDocument();
    expect(screen.getByText("6 de 10 sessões")).toBeInTheDocument();
    expect(screen.getByText("Ler 4 livros no trimestre")).toBeInTheDocument();
    expect(screen.getByText("2 de 4 livros")).toBeInTheDocument();

    expect(screen.getByRole("progressbar", { name: "Progresso de Entregar a proposta de arquitetura" })).toHaveAttribute("aria-valuemax", "4");
    expect(screen.getByRole("progressbar", { name: "Progresso de Completar 10 sessões de foco" })).toHaveAttribute("aria-valuemax", "10");
  });

  it("alterna entre as tabs Em andamento e Concluídas", () => {
    renderMetas();

    const completedTab = screen.getByRole("tab", { name: "Concluídas" });
    fireEvent.click(completedTab);

    expect(completedTab).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("Nenhuma meta concluída ainda.")).toBeInTheDocument();
    expect(screen.queryByText("Entregar a proposta de arquitetura")).not.toBeInTheDocument();

    const inProgressTab = screen.getByRole("tab", { name: "Em andamento" });
    fireEvent.click(inProgressTab);
    expect(inProgressTab).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("Entregar a proposta de arquitetura")).toBeInTheDocument();
  });

  it("incrementa progresso e move automaticamente para Concluídas ao atingir 100%", () => {
    renderMetas();

    const card = screen
      .getByText("Entregar a proposta de arquitetura")
      .closest("div.rounded-2xl");
    expect(card).not.toBeNull();

    const scoped = within(card as HTMLElement);
    const updateButton = scoped.getByRole("button", { name: "Atualizar progresso" });

    // 2/4 -> 3/4 (75%)
    fireEvent.click(updateButton);
    expect(scoped.getByText("3 de 4 etapas")).toBeInTheDocument();
    expect(scoped.getByText("75%")).toBeInTheDocument();

    // 3/4 -> 4/4 (100% -> move para Concluídas)
    fireEvent.click(updateButton);
    expect(screen.queryByText("Entregar a proposta de arquitetura")).not.toBeInTheDocument();
    expect(screen.getByText("2 metas em andamento")).toBeInTheDocument();

    // Verifica na tab Concluídas
    fireEvent.click(screen.getByRole("tab", { name: "Concluídas" }));
    expect(screen.getByText("Entregar a proposta de arquitetura")).toBeInTheDocument();
    expect(screen.getByText("4 de 4 etapas")).toBeInTheDocument();
    expect(screen.getByText("100%")).toBeInTheDocument();
    expect(screen.getByText("Meta concluída")).toBeInTheDocument();
  });

  it("cria uma nova meta pelo modal + Nova meta e valida título vazio", () => {
    renderMetas();

    fireEvent.click(screen.getByRole("button", { name: /Nova meta/i }));
    const dialog = screen.getByRole("dialog");
    const modalScope = within(dialog);

    // Submeter sem título exibe alerta
    fireEvent.click(modalScope.getByRole("button", { name: "Criar meta" }));
    expect(modalScope.getByRole("alert")).toHaveTextContent("Informe um título para a meta.");

    fireEvent.change(modalScope.getByLabelText("Título da meta"), {
      target: { value: "Estudar arquitetura limpa" },
    });
    fireEvent.change(modalScope.getByLabelText("Descrição"), {
      target: { value: "Ler os capítulos principais" },
    });
    fireEvent.click(modalScope.getByRole("button", { name: "Leitura" }));
    fireEvent.change(modalScope.getByLabelText("Total de etapas"), {
      target: { value: "5" },
    });

    fireEvent.click(modalScope.getByRole("button", { name: "Criar meta" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByText("Estudar arquitetura limpa")).toBeInTheDocument();
    expect(screen.getByText("0 de 5 livros")).toBeInTheDocument();
    expect(screen.getByText("4 metas em andamento")).toBeInTheDocument();
  });
});
