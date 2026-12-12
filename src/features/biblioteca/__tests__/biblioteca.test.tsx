import { render, screen, fireEvent, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CadernoProvider } from "@/shared/lib/caderno-store";
import { BibliotecaView } from "../BibliotecaView";

vi.mock("next/navigation", () => ({
  usePathname: () => "/biblioteca",
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    prefetch: vi.fn(),
  }),
}));

function renderBiblioteca() {
  return render(
    <CadernoProvider>
      <BibliotecaView />
    </CadernoProvider>
  );
}

describe("BibliotecaView (F9)", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("renderiza cabeçalho, contadores por tipo e materiais salvos iniciais", () => {
    renderBiblioteca();

    expect(
      screen.getByRole("heading", { name: "Biblioteca", level: 1 })
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Encontre suas leituras, documentos e referências salvas."
      )
    ).toBeInTheDocument();

    const nav = screen.getByRole("navigation", { name: "Tipos de material" });
    expect(
      within(nav).getByRole("button", { name: /Todos/i })
    ).toHaveTextContent("4");
    expect(
      within(nav).getByRole("button", { name: /Documentos/i })
    ).toHaveTextContent("2");
    expect(
      within(nav).getByRole("button", { name: /Livros/i })
    ).toHaveTextContent("1");
    expect(
      within(nav).getByRole("button", { name: /Links/i })
    ).toHaveTextContent("1");

    expect(screen.getByText("4 itens")).toBeInTheDocument();
    expect(screen.getByText("Proposta de arquitetura")).toBeInTheDocument();
    expect(screen.getByText("Planilha Q4")).toBeInTheDocument();
    expect(screen.getByText("A arte de fazer acontecer")).toBeInTheDocument();
    expect(screen.getByText("Referências de arquitetura")).toBeInTheDocument();
  });

  it("filtra materiais por tipo corretamente", () => {
    renderBiblioteca();

    const nav = screen.getByRole("navigation", { name: "Tipos de material" });

    fireEvent.click(within(nav).getByRole("button", { name: /Livros/i }));
    expect(screen.getByText("1 item")).toBeInTheDocument();
    expect(screen.getByText("A arte de fazer acontecer")).toBeInTheDocument();
    expect(
      screen.queryByText("Proposta de arquitetura")
    ).not.toBeInTheDocument();

    fireEvent.click(within(nav).getByRole("button", { name: /Documentos/i }));
    expect(screen.getByText("2 itens")).toBeInTheDocument();
    expect(screen.getByText("Proposta de arquitetura")).toBeInTheDocument();
    expect(screen.getByText("Planilha Q4")).toBeInTheDocument();
    expect(
      screen.queryByText("A arte de fazer acontecer")
    ).not.toBeInTheDocument();

    fireEvent.click(within(nav).getByRole("button", { name: /Links/i }));
    expect(screen.getByText("1 item")).toBeInTheDocument();
    expect(screen.getByText("Referências de arquitetura")).toBeInTheDocument();

    fireEvent.click(within(nav).getByRole("button", { name: /Todos/i }));
    expect(screen.getByText("4 itens")).toBeInTheDocument();
  });

  it("filtra materiais por busca textual e exibe estado vazio quando não há correspondência", () => {
    renderBiblioteca();

    const searchInput = screen.getByRole("searchbox", {
      name: "Buscar na Biblioteca",
    });

    fireEvent.change(searchInput, { target: { value: "David Allen" } });
    expect(screen.getByText("1 item")).toBeInTheDocument();
    expect(screen.getByText("A arte de fazer acontecer")).toBeInTheDocument();
    expect(screen.queryByText("Planilha Q4")).not.toBeInTheDocument();

    fireEvent.change(searchInput, {
      target: { value: "termo-inexistente-xyz" },
    });
    expect(screen.getByText("0 itens")).toBeInTheDocument();
    expect(
      screen.getByText("Nenhum material encontrado.")
    ).toBeInTheDocument();
  });

  it("adiciona um novo material pelo modal + Adicionar item e atualiza contadores", () => {
    renderBiblioteca();

    fireEvent.click(screen.getByRole("button", { name: /Adicionar item/i }));
    const dialog = screen.getByRole("dialog");
    expect(
      within(dialog).getByRole("heading", { name: "Adicionar item" })
    ).toBeInTheDocument();

    // Valida envio sem título
    fireEvent.click(within(dialog).getByRole("button", { name: "Salvar material" }));
    expect(
      within(dialog).getByText("Informe um título para o material.")
    ).toBeInTheDocument();

    // Seleciona tipo Livro e preenche campos
    fireEvent.click(within(dialog).getByRole("button", { name: "Livro" }));
    fireEvent.change(within(dialog).getByLabelText("Título"), {
      target: { value: "Trabalho Focado" },
    });
    fireEvent.change(within(dialog).getByLabelText("Descrição ou autor"), {
      target: { value: "Cal Newport" },
    });

    fireEvent.click(within(dialog).getByRole("button", { name: "Salvar material" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByText("5 itens")).toBeInTheDocument();
    expect(screen.getByText("Trabalho Focado")).toBeInTheDocument();
    expect(screen.getByText("Cal Newport")).toBeInTheDocument();

    const nav = screen.getByRole("navigation", { name: "Tipos de material" });
    expect(
      within(nav).getByRole("button", { name: /Todos/i })
    ).toHaveTextContent("5");
    expect(
      within(nav).getByRole("button", { name: /Livros/i })
    ).toHaveTextContent("2");
  });

  it("abre modal de detalhes ao clicar em Abrir → e exibe link externo quando disponível", () => {
    renderBiblioteca();

    const row = screen
      .getByText("Referências de arquitetura")
      .closest("tr") as HTMLElement;
    fireEvent.click(within(row).getByRole("button", { name: "Abrir →" }));

    const dialog = screen.getByRole("dialog");
    expect(
      within(dialog).getByRole("heading", {
        name: "Referências de arquitetura",
      })
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText("Adicionado em 9 dez")
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText("Coleção de referências para o projeto")
    ).toBeInTheDocument();

    const externalLink = within(dialog).getByRole("link", {
      name: /https:\/\/nextjs\.org\/docs/i,
    });
    expect(externalLink).toHaveAttribute("href", "https://nextjs.org/docs");
    expect(externalLink).toHaveAttribute("target", "_blank");

    fireEvent.click(within(dialog).getByRole("button", { name: "Fechar" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
