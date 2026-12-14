import { render, screen, fireEvent, within } from "@testing-library/react";
import { stubGlobal, unstubAllGlobals } from "@/shared/lib/test-stubs";
import { CadernoProvider } from "@/shared/lib/caderno-store";
import { BibliotecaView } from "../BibliotecaView";

jest.mock("next/navigation", () => ({
  usePathname: () => "/biblioteca",
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    prefetch: jest.fn(),
  }),
}));

function renderBiblioteca() {
  return render(
    <CadernoProvider>
      <BibliotecaView />
    </CadernoProvider>,
  );
}

describe("BibliotecaView (F9)", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.history.replaceState(null, "", "/biblioteca");
  });

  it("abre no catálogo e mantém notas e conexões no quadro do documento escolhido", () => {
    renderBiblioteca();
    const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
    expect(screen.queryByRole("region", { name: /Quadro de/ })).toBeNull();
    fireEvent.click(screen.getByText("Planilha Q4"));
    const board = screen.getByRole("region", { name: "Quadro de Planilha Q4" });
    expect(screen.queryByText("Proposta de arquitetura")).toBeNull();
    click("Nova nota");
    fireEvent.change(screen.getByLabelText("Título da nota"), { target: { value: "Reunião de equipe" } });
    fireEvent.change(screen.getByLabelText("Texto da nota"), { target: { value: "Revisar prazos" } });
    click("Salvar nota");
    click("Conectar materiais");
    fireEvent.click(within(board).getByText("Planilha Q4"));
    fireEvent.click(screen.getByText("Reunião de equipe"));
    expect(board.querySelectorAll("path[data-link]")).toHaveLength(1);
    click("Catálogo");
    expect(screen.queryByText("Reunião de equipe")).toBeNull();
    expect(screen.getByText("1 item no quadro")).toBeInTheDocument();
    click("Abrir quadro de Proposta de arquitetura");
    expect(screen.queryByText("Revisar prazos")).toBeNull();
    click("Catálogo");
    click("Abrir quadro de Planilha Q4");
    fireEvent.click(screen.getByText("Reunião de equipe"));
    expect(screen.getByLabelText("Texto da nota")).toHaveValue("Revisar prazos");
    click("Fechar modal");
    click("Catálogo");
  });

  it("exibe e edita mapa mental diretamente fora no quadro, sem precisar entrar em cartão", () => {
    renderBiblioteca();
    const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
    fireEvent.click(screen.getByText("Planilha Q4"));
    click("Criar mapa mental");

    // Continua no próprio quadro, com o mapa já expandido fora
    expect(screen.getByRole("region", { name: "Quadro de Planilha Q4" })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Mapa mental: Novo mapa" })).toBeInTheDocument();
    expect(screen.getByLabelText("Nome de Tema")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Título do mapa"), {
      target: { value: "Arquitetura do sistema" },
    });
    expect(
      screen.getByRole("group", { name: "Mapa mental: Arquitetura do sistema" }),
    ).toBeInTheDocument();

    click("Adicionar conceito");
    expect(screen.getByText("2 conceitos")).toBeInTheDocument();

    const targetSelect = screen.getByLabelText("Conectar ao conceito") as HTMLSelectElement;
    const firstPeerId = targetSelect.options[1].value;
    fireEvent.change(targetSelect, { target: { value: firstPeerId } });
    // Ao trocar o foco para o conceito de destino, o alvo antigo não permite auto-conexão
    fireEvent.focus(screen.getByLabelText("Nome de Tema"));
    expect(screen.getByRole("button", { name: "Conectar" })).toBeDisabled();

    fireEvent.focus(screen.getByLabelText("Nome de Novo conceito"));
    const targetSelectAgain = screen.getByLabelText("Conectar ao conceito") as HTMLSelectElement;
    fireEvent.change(targetSelectAgain, { target: { value: targetSelectAgain.options[1].value } });
    fireEvent.change(screen.getByLabelText("Rótulo da conexão"), {
      target: { value: "depende de" },
    });
    click("Conectar");
    expect(screen.getByRole("button", { name: "Remover conexão para Tema" })).toBeInTheDocument();
    expect(screen.getByText("depende de")).toBeInTheDocument();

    const moveHandle = screen.getByRole("button", { name: "Mover conceito Novo conceito (Shift + setas)" });
    const nodeArticle = moveHandle.closest("article")!;
    const leftBefore = parseFloat(nodeArticle.style.left);
    fireEvent.keyDown(moveHandle, { key: "ArrowRight", shiftKey: true });
    expect(parseFloat(nodeArticle.style.left)).toBe(leftBefore + 20);

    click("Excluir conceito");
    expect(screen.getByText("1 conceito")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Excluir conceito" })).toBeDisabled();
    click("Catálogo");
  });

  it("abre mapa mental criado no catálogo diretamente com os conceitos fora no quadro", () => {
    renderBiblioteca();
    fireEvent.click(screen.getByRole("button", { name: "Criar mapa mental" }));
    expect(screen.getByRole("region", { name: "Quadro de Novo mapa" })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Mapa mental: Novo mapa" })).toBeInTheDocument();
    expect(screen.getByLabelText("Nome de Tema")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Catálogo" }));
  });

  it("renderiza cabeçalho, contadores por tipo e materiais salvos iniciais", () => {
    renderBiblioteca();

    expect(
      screen.getByRole("heading", { name: "Biblioteca", level: 1 }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Abra um documento para organizar notas, mapas e arquivos no quadro dele.",
      ),
    ).toBeInTheDocument();

    const nav = screen.getByRole("navigation", { name: "Tipos de material" });
    expect(
      within(nav).getByRole("button", { name: /Todos/i }),
    ).toHaveTextContent("4");
    expect(
      within(nav).getByRole("button", { name: /Documentos/i }),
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

  it("filtra materiais por tipo corretamente", () => {
    renderBiblioteca();

    const nav = screen.getByRole("navigation", { name: "Tipos de material" });

    fireEvent.click(within(nav).getByRole("button", { name: /Livros/i }));
    expect(screen.getByText("1 item")).toBeInTheDocument();
    expect(screen.getByText("A arte de fazer acontecer")).toBeInTheDocument();
    expect(
      screen.queryByText("Proposta de arquitetura"),
    ).not.toBeInTheDocument();

    fireEvent.click(within(nav).getByRole("button", { name: /Documentos/i }));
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

  it("adiciona um novo material pelo modal + Adicionar item e atualiza contadores", () => {
    renderBiblioteca();

    fireEvent.click(screen.getByRole("button", { name: /Adicionar item/i }));
    const dialog = screen.getByRole("dialog");
    expect(
      within(dialog).getByRole("heading", { name: "Adicionar item" }),
    ).toBeInTheDocument();

    // Valida envio sem título
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Salvar material" }),
    );
    expect(
      within(dialog).getByText("Informe um título para o material."),
    ).toBeInTheDocument();

    // Seleciona tipo Livro e preenche campos
    fireEvent.click(within(dialog).getByRole("button", { name: "Livro" }));
    fireEvent.change(within(dialog).getByLabelText("Título"), {
      target: { value: "Trabalho Focado" },
    });
    fireEvent.change(within(dialog).getByLabelText("Descrição ou autor"), {
      target: { value: "Cal Newport" },
    });

    fireEvent.click(
      within(dialog).getByRole("button", { name: "Salvar material" }),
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
  beforeEach(() => window.localStorage.clear());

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

  it("retoma a leitura e pesquisa notas sem acentos", () => {
    renderBiblioteca();
    fireEvent.click(within(screen.getByText("Planilha Q4").closest("tr")!).getByText("Abrir →"));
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
    fireEvent.click(within(screen.getByText("Planilha Q4").closest("tr")!).getByText("Abrir →"));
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
    fireEvent.click(within(screen.getByText("Planilha Q4").closest("tr")!).getByText("Abrir →"));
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
