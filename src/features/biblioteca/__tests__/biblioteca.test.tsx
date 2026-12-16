import { INITIAL_CADERNO_STATE } from "@/shared/lib/seed";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { stubGlobal, unstubAllGlobals } from "@/shared/lib/test-stubs";
import { CadernoProvider } from "@/shared/lib/caderno-store";
import { BibliotecaView } from "../view/BibliotecaView";

jest.mock("next/navigation", () => ({
  usePathname: () => "/biblioteca",
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    prefetch: jest.fn(),
  }),
}));

function renderBiblioteca(childTitle?: string) {
  const initialState = childTitle ? {
    ...INITIAL_CADERNO_STATE,
    library: [...INITIAL_CADERNO_STATE.library, {
      ...INITIAL_CADERNO_STATE.library.find(item => item.id === "lib-2")!,
      id: "filho", boardId: "lib-2", title: childTitle,
    }],
  } : undefined;
  return render(
    <CadernoProvider initialState={initialState}>
      <BibliotecaView />
    </CadernoProvider>,
  );
}

describe("BibliotecaView (F9)", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.history.replaceState(null, "", "/biblioteca");
  });

  it("abre a grade com a ação Documento e preserva o material vinculado ao voltar", () => {
    renderBiblioteca("Material salvo");
    fireEvent.click(screen.getByText("Planilha Q4"));
    const board = screen.getByRole("region", { name: "Quadro de Planilha Q4" });
    expect(within(board).getByRole("button", {name: "Documento"})).toBeInTheDocument();
    expect(board).toHaveAttribute("data-grid", "dots");
    expect(screen.queryByRole("group", { name: "Modos do quadro" })).toBeNull();
    expect(screen.queryByText("Adicionar ao quadro")).toBeNull();
    expect(screen.queryByText("Material salvo")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Catálogo" }));
    expect(screen.getByText(/1 item no quadro/)).toBeInTheDocument();
  });

  it("salva o documento e suas páginas ao sair imediatamente do quadro", () => {
    renderBiblioteca();
    const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
    fireEvent.click(screen.getByText("Planilha Q4"));
    click("Documento");
    fireEvent.change(screen.getByLabelText("Nome do documento"), {target: {value: "Anotações"}});
    fireEvent.change(screen.getByLabelText("Página 1"), {target: {value: "Primeira folha"}});
    click("Adicionar página");
    fireEvent.change(screen.getByLabelText("Página 2"), {target: {value: "Conclusão"}});
    click("Catálogo");
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "conclusao" } });
    fireEvent.click(screen.getByText("Planilha Q4"));
    expect(screen.getByLabelText("Nome do documento")).toHaveValue("Anotações");
    expect(screen.getByLabelText("Página 1")).toHaveValue("Primeira folha");
    expect(screen.getByLabelText("Página 2")).toHaveValue("Conclusão");
  });

  it("renderiza cabeçalho, contadores por tipo e materiais salvos iniciais", () => {
    renderBiblioteca();

    expect(
      screen.getByRole("heading", { name: "Biblioteca", level: 1 }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", {name: "Novo quadro"})).toBeInTheDocument();
    expect(screen.queryByText("Criar mapa mental")).toBeNull();
    const nav = screen.getByRole("navigation", { name: "Tipos de material" });
    expect(
      within(nav).getByRole("button", { name: /Todos/i }),
    ).toHaveTextContent("4");
    expect(
      within(nav).getByRole("button", { name: /Quadros/i }),
    ).toHaveTextContent("2");
    expect(
      within(nav).getByRole("button", { name: /Livros/i }),
    ).toHaveTextContent("1");
    expect(
      within(nav).getByRole("button", { name: /Links/i }),
    ).toHaveTextContent("1");

    expect(screen.getByText("4 itens")).toBeInTheDocument();
    expect(screen.getByText("Proposta de arquitetura")).toBeInTheDocument();
    expect(screen.getByText("Planilha Q4")).toBeInTheDocument();
    expect(screen.getByText("A arte de fazer acontecer")).toBeInTheDocument();
    expect(screen.getByText("Referências de arquitetura")).toBeInTheDocument();
  });

  it("cria, renomeia, duplica e organiza quadros na pasta", () => {
    renderBiblioteca();
    const click = (name: string) => fireEvent.click(screen.getByRole("button", {name}));
    click("Novo quadro");
    fireEvent.change(screen.getByLabelText("Nome"), {target: {value: " Pesquisa "}});
    click("Criar quadro");
    expect(screen.getByRole("region", {name:"Quadro de Pesquisa"})).toBeInTheDocument();
    click("Catálogo");
    click("Mais opções de Pesquisa");
    click("Renomear");
    fireEvent.change(screen.getByLabelText("Nome"), {target: {value: "Projeto"}});
    click("Salvar");
    click("Mais opções de Projeto");
    click("Mover para pasta");
    fireEvent.change(screen.getByLabelText(/Pasta \(deixe/), {target: {value: "Estudos"}});
    click("Salvar");
    click("Mais opções de Projeto");
    click("Duplicar");
    expect(screen.getByRole("link", {name:"Cópia de Projeto"})).toBeInTheDocument();
    click("Favoritar Projeto");
    fireEvent.click(screen.getByRole("button", {name:/Favoritos 1/}));
    expect(screen.queryByText("Cópia de Projeto")).toBeNull();
    expect(screen.getByText("Projeto").closest("tr")).toHaveTextContent("Estudos");
  });

  it("filtra materiais por tipo corretamente", () => {
    renderBiblioteca();

    const nav = screen.getByRole("navigation", { name: "Tipos de material" });

    fireEvent.click(within(nav).getByRole("button", { name: /Livros/i }));
    expect(screen.getByText("1 item")).toBeInTheDocument();
    expect(screen.getByText("A arte de fazer acontecer")).toBeInTheDocument();
    expect(
      screen.queryByText("Proposta de arquitetura"),
    ).not.toBeInTheDocument();

    fireEvent.click(within(nav).getByRole("button", { name: /Quadros/i }));
    expect(screen.getByText("2 itens")).toBeInTheDocument();
    expect(screen.getByText("Proposta de arquitetura")).toBeInTheDocument();
    expect(screen.getByText("Planilha Q4")).toBeInTheDocument();
    expect(
      screen.queryByText("A arte de fazer acontecer"),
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
    expect(screen.getByText("Nenhum material encontrado.")).toBeInTheDocument();
  });

  it("separa os rascunhos e importa um link só pelo endereço", () => {
    renderBiblioteca();
    const click = (name: string) => fireEvent.click(screen.getByRole("button", {name}));
    click("Importar");
    const choose = screen.getByLabelText("Escolher arquivo");
    fireEvent.change(choose, {target: {files: [new File(["abc"], "Aula.txt")]}});
    expect(screen.getByLabelText("Título")).toHaveValue("Aula");
    fireEvent.change(choose, {target: {files: [new File(["abc"], "Resumo.md")]}});
    expect(screen.getByLabelText("Título")).toHaveValue("Resumo");
    click("Link");
    expect(screen.queryByLabelText("Escolher arquivo")).toBeNull();
    expect(screen.getByLabelText("Título (opcional)")).toHaveValue("");
    fireEvent.change(screen.getByLabelText("Endereço do link"), {target: {value:"javascript:alert(1)"}});
    click("Salvar link");
    expect(screen.getByRole("alert")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Endereço do link"), {target: {value:"https://exemplo.org/aula"}});
    click("Arquivo");
    expect(screen.getByLabelText("Título")).toHaveValue("Resumo");
    click("Link");
    click("Salvar link");
    expect(screen.getByRole("link", {name:"exemplo.org"})).toHaveAttribute("href", "https://exemplo.org/aula");
  });

  it("adiciona um novo material pelo modal + Importar material e atualiza contadores", () => {
    renderBiblioteca();

    fireEvent.click(screen.getByRole("button", { name: "Importar" }));
    const dialog = screen.getByRole("dialog");
    expect(
      within(dialog).getByRole("heading", { name: "Importar material" }),
    ).toBeInTheDocument();

    expect(within(dialog).getByRole("button", {name: "Importar arquivo"})).toBeDisabled();
    expect(within(dialog).getByLabelText("Escolher arquivo")).toBeInTheDocument();

    // Seleciona tipo Livro e preenche campos
    fireEvent.click(within(dialog).getByRole("button", { name: "Livro" }));
    fireEvent.change(within(dialog).getByLabelText("Título"), {
      target: { value: "Trabalho Focado" },
    });
    fireEvent.change(within(dialog).getByLabelText("Autor (opcional)"), {
      target: { value: "Cal Newport" },
    });

    fireEvent.click(
      within(dialog).getByRole("button", { name: "Salvar livro" }),
    );

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByText("5 itens")).toBeInTheDocument();
    expect(screen.getByText("Trabalho Focado")).toBeInTheDocument();
    expect(screen.getByText("Cal Newport")).toBeInTheDocument();

    const nav = screen.getByRole("navigation", { name: "Tipos de material" });
    expect(
      within(nav).getByRole("button", { name: /Todos/i }),
    ).toHaveTextContent("5");
    expect(
      within(nav).getByRole("button", { name: /Livros/i }),
    ).toHaveTextContent("2");
  });

  it("abre modal de detalhes ao clicar em Mais opções e exibe link externo quando disponível", () => {
    renderBiblioteca();

    const row = screen
      .getByText("Referências de arquitetura")
      .closest("tr") as HTMLElement;
    expect(within(row).getByRole("link")).toHaveAttribute("href", "https://nextjs.org/docs");
    fireEvent.click(within(row).getByRole("button", { name: /Mais opções/ }));
    fireEvent.click(screen.getByText("Detalhes e anotações"));

    const dialog = screen.getByRole("dialog");
    expect(
      within(dialog).getByRole("heading", {
        name: "Referências de arquitetura",
      }),
    ).toBeInTheDocument();
    expect(within(dialog).getByText("Adicionado em 9 dez")).toBeInTheDocument();
    expect(
      within(dialog).getByText("Coleção de referências para o projeto"),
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

describe("Biblioteca pessoal", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.history.replaceState(null, "", "/biblioteca");
  });

  it("mostra filtros e seleção de estudo somente quando solicitados", () => {
    renderBiblioteca();
    expect(screen.getByLabelText("Exibir")).not.toBeVisible();
    expect(screen.queryByRole("checkbox", { name: /Selecionar Planilha/ })).toBeNull();
    fireEvent.click(screen.getByText("Selecionar para estudar"));
    fireEvent.click(screen.getByRole("checkbox", { name: "Selecionar Planilha Q4" }));
    expect(screen.getByText("Estudar seleção (1)")).toBeEnabled();
    fireEvent.click(screen.getByText("Cancelar"));
    expect(screen.queryByText("Estudar seleção (1)")).toBeNull();
  });

  it("recupera itens da lixeira e mantém favoritos", () => {
    renderBiblioteca();
    const action = (name: string) =>
      fireEvent.click(screen.getByRole("button", { name }));
    action("Favoritar Planilha Q4");
    action("Mais opções de Planilha Q4");
    action("Mover para a lixeira");
    expect(screen.queryByText("Planilha Q4")).toBeNull();
    action("Desfazer");
    action("Filtros");
    fireEvent.change(screen.getByLabelText("Exibir"), {
      target: { value: "Favoritos" },
    });
    expect(screen.getByText("Planilha Q4")).toBeInTheDocument();
    expect(screen.getByText("1 item")).toBeInTheDocument();
  });

  it("oculta os filhos ao arquivar o quadro e os revela ao desarquivá-lo", () => {
    renderBiblioteca("Filho recuperável");
    const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
    click("Mais opções de Planilha Q4");
    click("Arquivar");
    expect(screen.queryByText("Filho recuperável")).not.toBeInTheDocument();

    click("Filtros");
    fireEvent.change(screen.getByLabelText("Exibir"), { target: { value: "Arquivados" } });
    expect(screen.getByText(/1 item no quadro; desarquive para abrir/)).toBeInTheDocument();
    click("Desarquivar quadro");
    fireEvent.change(screen.getByLabelText("Exibir"), { target: { value: "Ativos" } });
    expect(screen.getByText(/1 item no quadro/)).toBeInTheDocument();
  });

  it("revela os itens-filhos ao restaurar a raiz da lixeira", async () => {
    stubGlobal("fetch", jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ usedBytes: 0, fileCount: 0, reclaimableBytes: 0, quotaBytes: 150 * 1024 ** 2 }),
    }));
    renderBiblioteca("Filho restaurável");
    try {
      const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
      click("Mais opções de Planilha Q4");
      click("Mover para a lixeira");
      click("Filtros");
      fireEvent.change(screen.getByLabelText("Exibir"), { target: { value: "Lixeira" } });

      expect(await screen.findByText(/1 item oculto no quadro; restaure a raiz para recuperar o acesso/)).toBeInTheDocument();
      expect(screen.queryByText("Filho restaurável")).not.toBeInTheDocument();
      click("Restaurar");
      fireEvent.change(screen.getByLabelText("Exibir"), { target: { value: "Ativos" } });
      expect(screen.getByText(/1 item no quadro/)).toBeInTheDocument();
    } finally {
      unstubAllGlobals();
    }
  });

  it("esvazia a lixeira da raiz junto com os filhos ocultos", async () => {
    const request = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ usedBytes: 0, fileCount: 0, reclaimableBytes: 0, quotaBytes: 150 * 1024 ** 2 }),
    });
    stubGlobal("fetch", request);
    renderBiblioteca("Filho da lixeira");
    try {
      const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
      click("Mais opções de Planilha Q4");
      click("Mover para a lixeira");
      click("Filtros");
      fireEvent.change(screen.getByLabelText("Exibir"), { target: { value: "Lixeira" } });

      expect(await screen.findByText(/Anexos: 0.0 de 150 MB/)).toBeInTheDocument();
      expect(screen.getByText(/1 item oculto no quadro; restaure a raiz para recuperar o acesso/)).toBeInTheDocument();
      expect(screen.queryByText("Filho da lixeira")).not.toBeInTheDocument();
      const confirm = jest.spyOn(window, "confirm").mockReturnValue(true);
      try {
        click("Esvaziar lixeira");
        await screen.findByText("Lixeira esvaziada. Os quadros e itens vinculados foram removidos.");
      } finally {
        confirm.mockRestore();
      }
      expect(screen.getByText("Lixeira esvaziada. Os quadros e itens vinculados foram removidos.")).toBeInTheDocument();
      expect(screen.queryByText("Planilha Q4")).not.toBeInTheDocument();
    } finally {
      unstubAllGlobals();
    }
  });

  it("retoma a leitura e pesquisa notas sem acentos", () => {
    renderBiblioteca();
    fireEvent.click(screen.getByLabelText("Mais opções de Planilha Q4"));
    fireEvent.click(screen.getByText("Detalhes e anotações"));
    fireEvent.change(screen.getByLabelText("Anotações"), {
      target: { value: "Referência à avaliação anual" },
    });
    fireEvent.change(screen.getByLabelText("Leitura"), {
      target: { value: "Lendo" },
    });
    fireEvent.click(screen.getByRole("button", { name: "+1%" }));
    fireEvent.click(screen.getByRole("button", { name: "Fechar" }));
    expect(screen.getByText("Continuar lendo")).toBeInTheDocument();
    fireEvent.change(screen.getByRole("searchbox"), {
      target: { value: "avaliacao" },
    });
    expect(screen.getByText("1 item")).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("Mais opções de Planilha Q4"));
    fireEvent.click(screen.getByText("Detalhes e anotações"));
    expect(screen.getByLabelText("Porcentagem")).toHaveValue(1);
  });
});

it("envia somente o material escolhido após confirmação e exibe o cartão", async () => {
  window.localStorage.clear();
  const request = jest.fn().mockResolvedValue({
    ok: true,
    json: async () => ({ content: "O que revisar? | O trimestre [1]" }),
  });
  stubGlobal("fetch", request);
  try {
    renderBiblioteca();
    fireEvent.click(screen.getByLabelText("Mais opções de Planilha Q4"));
    fireEvent.click(screen.getByText("Detalhes e anotações"));
    fireEvent.click(screen.getByRole("button", { name: "Estudar com IA" }));
    fireEvent.change(screen.getByLabelText("Atividade"), {
      target: { value: "Flashcards" },
    });
    expect(request).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Enviar à IA" }));
    expect(await screen.findByText("O que revisar?")).toBeInTheDocument();
    const [url, options] = request.mock.calls[0];
    expect(url).toBe("/api/chat");
    expect(options.headers["X-Caderno-Context"]).toBe("library");
    expect(options.body).toContain("Planilha Q4");
    expect(options.body).not.toContain("Proposta de arquitetura");
  } finally {
    unstubAllGlobals();
  }
});
