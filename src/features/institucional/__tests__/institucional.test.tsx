import { fireEvent, render, screen } from "@testing-library/react";
import {
  HELP_ARTICLES,
  HelpCenterView,
  LEGAL_DOCUMENTS,
  LegalDocumentView,
} from "../index";

describe("Páginas institucionais, legais e Central de Ajuda", () => {
  it("renderiza Política de Privacidade com tabela de dados, índice e links institucionais", () => {
    render(<LegalDocumentView document={LEGAL_DOCUMENTS.privacidade} />);

    expect(
      screen.getByRole("link", { name: "Pular para o conteúdo" })
    ).toHaveAttribute("href", "#conteudo-principal");
    expect(
      screen.getByRole("heading", { level: 1, name: "Política de Privacidade" })
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Lei Geral de Proteção de Dados Pessoais/i)
    ).toBeInTheDocument();
    expect(screen.getByText("Identificação e acesso")).toBeInTheDocument();
    expect(
      screen.getAllByRole("link", { name: /Termos de Uso/i })[0]
    ).toHaveAttribute("href", "/termos");
  });

  it("renderiza Termos de Uso, Cookies, Segurança e Sobre sem erros", () => {
    for (const key of ["termos", "cookies", "seguranca", "sobre"] as const) {
      const { unmount } = render(
        <LegalDocumentView document={LEGAL_DOCUMENTS[key]} />
      );
      expect(
        screen.getByRole("heading", { level: 1, name: LEGAL_DOCUMENTS[key].title })
      ).toBeInTheDocument();
      unmount();
    }
  });

  it("permite buscar sem acentos, filtrar categorias e limpar busca na Central de Ajuda", () => {
    render(<HelpCenterView />);

    expect(
      screen.getByRole("heading", { level: 1, name: "Central de Ajuda" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("status")
    ).toHaveTextContent(`${HELP_ARTICLES.length} guias encontrados`);

    const search = screen.getByLabelText("Buscar na Central de Ajuda");
    fireEvent.change(search, { target: { value: "diario" } });
    expect(
      screen.getByRole("heading", { name: "Escrever no Diário e colar figurinhas" })
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Limpar busca" }));
    expect(search).toHaveValue("");

    fireEvent.click(
      screen.getByRole("button", { name: "Conta, Backup & Offline" })
    );
    expect(
      screen.getByRole("heading", {
        name: "Gerar código de recuperação e redefinir senha",
      })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", {
        name: "Usar o Foco do Dia (blocos de 25 min)",
      })
    ).not.toBeInTheDocument();

    fireEvent.change(search, { target: { value: "termo-inexistente-xyz" } });
    expect(screen.getByText(/Nenhum guia corresponde/i)).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: "Mostrar todos os guias" })
    );
    expect(
      screen.getByRole("status")
    ).toHaveTextContent(`${HELP_ARTICLES.length} guias encontrados`);
  });
});
