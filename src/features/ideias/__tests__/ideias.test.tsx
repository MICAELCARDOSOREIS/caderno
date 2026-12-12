import React from "react";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CadernoProvider } from "@/shared/lib/caderno-store";
import { IdeiasView } from "../components/IdeiasView";

vi.mock("next/navigation", () => ({
  usePathname: () => "/ideias",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

function renderIdeias() {
  return render(
    <CadernoProvider>
      <IdeiasView />
    </CadernoProvider>
  );
}

describe("Feature F7 — Ideias", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("exibe cabeçalho, seção Fixada e grid Recentes com dados iniciais", () => {
    renderIdeias();

    expect(
      screen.getByRole("heading", { name: "Ideias", level: 1 })
    ).toBeInTheDocument();
    expect(
      screen.getByText("Anote agora. Organize quando estiver pronto.")
    ).toBeInTheDocument();

    expect(
      screen.getByRole("heading", { name: "Fixada" })
    ).toBeInTheDocument();
    expect(screen.getByText("Checklist da proposta")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Abrir ideia →" })
    ).toBeInTheDocument();

    expect(
      screen.getByRole("heading", { name: "Recentes" })
    ).toBeInTheDocument();
    expect(screen.getByText("Roteiro de revisão")).toBeInTheDocument();
    expect(screen.getByText("Leituras para explorar")).toBeInTheDocument();
    expect(screen.getByText("Rotina sem pressa")).toBeInTheDocument();
    expect(screen.getByText("11 dez")).toBeInTheDocument();
    expect(screen.getByText("10 dez")).toBeInTheDocument();
    expect(screen.getByText("9 dez")).toBeInTheDocument();
  });

  it("filtra ideias pela barra de busca por título ou conteúdo", () => {
    renderIdeias();

    const searchInput = screen.getByPlaceholderText(
      "Buscar ideias por título ou conteúdo"
    );

    fireEvent.change(searchInput, { target: { value: "livros" } });

    expect(screen.getByText("Leituras para explorar")).toBeInTheDocument();
    expect(screen.queryByText("Checklist da proposta")).not.toBeInTheDocument();
    expect(screen.queryByText("Roteiro de revisão")).not.toBeInTheDocument();

    fireEvent.change(searchInput, { target: { value: "inexistente-xyz" } });
    expect(screen.getByText("Nenhuma ideia encontrada.")).toBeInTheDocument();
  });

  it("alterna entre os filtros Todas, Fixadas e Rascunhos", () => {
    renderIdeias();

    fireEvent.click(screen.getByRole("button", { name: "Fixadas" }));
    expect(screen.getByText("Checklist da proposta")).toBeInTheDocument();
    expect(screen.queryByText("Roteiro de revisão")).not.toBeInTheDocument();
    expect(screen.queryByText("Leituras para explorar")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Rascunhos" }));
    expect(screen.getByText("Leituras para explorar")).toBeInTheDocument();
    expect(screen.queryByText("Checklist da proposta")).not.toBeInTheDocument();
    expect(screen.queryByText("Rotina sem pressa")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Todas" }));
    expect(screen.getByText("Checklist da proposta")).toBeInTheDocument();
    expect(screen.getByText("Rotina sem pressa")).toBeInTheDocument();
  });

  it("cria uma nova ideia pelo modal + Nova ideia", () => {
    renderIdeias();

    fireEvent.click(screen.getByRole("button", { name: /Nova ideia/i }));

    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("Nova ideia")).toBeInTheDocument();

    fireEvent.change(within(dialog).getByLabelText("Título"), {
      target: { value: "Plano de estudos" },
    });
    fireEvent.change(within(dialog).getByLabelText("Conteúdo"), {
      target: { value: "Separar 30 minutos pela manhã para TypeScript." },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Pessoal" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Salvar ideia" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByText("Plano de estudos")).toBeInTheDocument();
    expect(
      screen.getByText("Separar 30 minutos pela manhã para TypeScript.")
    ).toBeInTheDocument();
  });

  it("permite abrir, editar conteúdo e fixar/desafixar uma ideia", () => {
    renderIdeias();

    // Abre a ideia fixada e desafixa
    fireEvent.click(screen.getByRole("button", { name: "Abrir ideia →" }));

    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByDisplayValue("Checklist da proposta")).toBeInTheDocument();

    fireEvent.change(within(dialog).getByLabelText("Conteúdo"), {
      target: { value: "Conteúdo atualizado da proposta." },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: /Desafixar/i }));
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Salvar alterações" })
    );

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(
      screen.getByText("Conteúdo atualizado da proposta.")
    ).toBeInTheDocument();
    // Como foi desafixada, não deve mais haver seção Fixada
    expect(
      screen.queryByRole("heading", { name: "Fixada" })
    ).not.toBeInTheDocument();

    // Agora abre uma ideia recente e fixa ela
    const openButtons = screen.getAllByRole("button", { name: "Abrir →" });
    fireEvent.click(openButtons[0]);

    const editDialog = screen.getByRole("dialog");
    fireEvent.click(within(editDialog).getByRole("button", { name: /^Fixar$/i }));
    fireEvent.click(within(editDialog).getByRole("button", { name: "Fechar" }));

    expect(
      screen.getByRole("heading", { name: "Fixada" })
    ).toBeInTheDocument();
  });
});
