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
    click("Planejamento");
    click("Nova nota");
    fireEvent.change(screen.getByLabelText("Título da nota"), { target: { value: "Reunião de equipe" } });
    fireEvent.change(screen.getByLabelText("Texto da nota"), { target: { value: "Revisar prazos" } });
    click("Salvar nota");
    click("Conectar materiais");
    fireEvent.click(within(board).getByRole("button", { name: "Conectar Planilha Q4" }));
    click("Planejamento");
    fireEvent.click(screen.getByText("Reunião de equipe"));
    expect(board.querySelectorAll("path[data-link]")).toHaveLength(1);
    click("Catálogo");
    expect(screen.queryByText("Reunião de equipe")).toBeNull();
    expect(screen.getByText("1 item no quadro")).toBeInTheDocument();
    click("Abrir quadro de Proposta de arquitetura");
    expect(screen.queryByText("Revisar prazos")).toBeNull();
    click("Catálogo");
    click("Abrir quadro de Planilha Q4");
    click("Planejamento");
    fireEvent.click(screen.getByText("Reunião de equipe"));
    expect(screen.getByLabelText("Texto da nota")).toHaveValue("Revisar prazos");
    click("Fechar modal");
    click("Catálogo");
  });

  it("cria cartões conectados, alterna o estilo e mantém formas e texto no quadro", () => {
    renderBiblioteca();
    const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
    click("Abrir quadro de Planilha Q4");
    click("Mapas mentais");
    click("Criar mapa em cartões");
    expect(screen.getByText("1 conceito")).toBeInTheDocument();
    click("Adicionar conceito ao mapa");
    const map = screen.getByRole("group", { name: "Mapa mental: Novo mapa" });
    expect(map.querySelectorAll("[data-node]")).toHaveLength(2);
    expect(map.querySelector("path[stroke-width='3']")).toBeInTheDocument();
    click("Mapa em cartões");
    expect(map.querySelectorAll("[data-node] circle:not([data-control])")).toHaveLength(2);
    click("Desfazer no mapa");
    expect(map).toHaveAttribute("data-cards", "true");
    click("Diagramas");
    click("Formas de diagramas");
    click("Violeta");
    fireEvent.change(screen.getByLabelText("Pesquisar formas"), { target: { value: "losan" } });
    expect(screen.queryByRole("button", {name:"Triângulo"})).toBeNull();
    click("Losango");
    fireEvent.change(screen.getByLabelText("Texto do elemento"), { target: { value: "Decisão" } });
    fireEvent.change(screen.getByLabelText("Tamanho da letra"), { target: { value: "24" } });
    expect(screen.getByText("Decisão")).toHaveStyle({fontSize:"24px"});
    expect(screen.getByText("Decisão").closest("article")).toHaveAttribute("data-mark", "losango");
    click("Adicionar texto");
    fireEvent.change(screen.getByLabelText("Texto do elemento"), { target: { value: "Resumo" } });
    expect(screen.getByText("Resumo").closest("article")).toHaveAttribute("data-mark", "texto");
    click("Catálogo");
  });

  it("configura a malha, cria áreas e desfaz alterações no quadro", () => {
    renderBiblioteca();
    const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
    click("Abrir quadro de Planilha Q4");
    const board = screen.getByRole("region", { name: "Quadro de Planilha Q4" });
    expect(board).toHaveAttribute("data-grid", "dots");
    click("Planejamento");
    click("Grade e alinhamento");
    click("Quadriculado");
    expect(board).toHaveAttribute("data-grid", "lines");
    click("Nova moldura");
    click("Desfazer no quadro");
    expect(screen.queryByLabelText("Título da moldura")).toBeNull();
    expect(board).toHaveAttribute("data-grid", "lines");
    click("Refazer no quadro");
    expect(screen.getByLabelText("Título da moldura")).toBeInTheDocument();
    click("Desfazer no quadro");
    click("Nova moldura");
    const title = screen.getByLabelText("Título da moldura");
    fireEvent.change(title, { target: { value: "Planejamento" } });
    click("Bloquear");
    expect(title).toHaveAttribute("readonly");
    click("Desbloquear");
    click("Duplicar");
    expect(screen.getAllByLabelText("Título da moldura")).toHaveLength(2);
    click("Excluir seleção");
    expect(screen.getAllByLabelText("Título da moldura")).toHaveLength(1);
    click("Desfazer no quadro");
    expect(screen.getAllByLabelText("Título da moldura")).toHaveLength(2);
    click("Apresentar");
    click("Sair da apresentação");
    click("Catálogo");
  });

  it("permite seleção múltipla, agrupar/desagrupar, envolver em moldura, organizar quadro, minimapa e navegar slides", () => {
    renderBiblioteca();
    const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
    click("Abrir quadro de Planilha Q4");

    // Cria duas notas na grade
    click("Planejamento");
    click("Nova nota");
    fireEvent.change(screen.getByLabelText("Título da nota"), { target: { value: "Ideia A" } });
    click("Salvar nota");
    click("Planejamento");
    click("Nova nota");
    fireEvent.change(screen.getByLabelText("Título da nota"), { target: { value: "Ideia B" } });
    click("Salvar nota");

    // Seleciona ambas via Shift + clique
    fireEvent.click(screen.getByText("Ideia A"), { shiftKey: true });
    fireEvent.click(screen.getByText("Ideia B"), { shiftKey: true });
    expect(screen.getByRole("group", { name: "Ações da seleção" })).toHaveTextContent("2");

    // Agrupa e desagrupa
    click("Agrupar");
    expect(screen.getByText("Ideia A").closest("article")).toHaveAttribute("data-grouped", "true");
    expect(screen.getByText("Ideia B").closest("article")).toHaveAttribute("data-grouped", "true");
    click("Desagrupar");
    expect(screen.getByText("Ideia A").closest("article")).toHaveAttribute("data-grouped", "false");

    // Envolve a seleção em uma moldura e cria outra para testar navegação de apresentação
    click("Nova moldura");
    const firstFrame = screen.getByLabelText("Título da moldura");
    fireEvent.change(firstFrame, { target: { value: "Bloco 1" } });
    click("Limpar seleção");
    click("Nova moldura");
    const frames = screen.getAllByLabelText("Título da moldura");
    fireEvent.change(frames[1], { target: { value: "Bloco 2" } });

    // Alterna minimapa nas preferências
    expect(screen.getByRole("button", { name: "Minimapa" })).toBeInTheDocument();
    click("Grade e alinhamento");
    fireEvent.click(screen.getByLabelText("Mostrar minimapa"));
    expect(screen.queryByRole("button", { name: "Minimapa" })).toBeNull();
    fireEvent.click(screen.getByLabelText("Mostrar minimapa"));
    expect(screen.getByRole("button", { name: "Minimapa" })).toBeInTheDocument();

    // Organiza a grade automaticamente
    click("Organizar quadro");

    // Navega entre molduras no modo apresentação (botões e teclado global)
    click("Apresentar");
    const desk = screen.getByRole("region", { name: "Quadro de Planilha Q4" }).closest("[data-present]");
    expect(desk).toHaveAttribute("data-present", "true");
    const presentBar = screen.getByRole("region", { name: "Modo apresentação" });
    expect(presentBar).toHaveTextContent("1 / 2");
    click("Próxima moldura");
    expect(presentBar).toHaveTextContent("2 / 2");
    fireEvent.keyDown(window, { key: "ArrowLeft" });
    expect(presentBar).toHaveTextContent("1 / 2");
    fireEvent.keyDown(window, { key: "Escape" });
    expect(desk).toHaveAttribute("data-present", "false");
    expect(screen.queryByRole("region", { name: "Modo apresentação" })).toBeNull();
    click("Catálogo");
  });

  it("cria ramos com Tab/Enter, recolhe galhos, desenha livremente, edita Mermaid e aplica templates na grade", () => {
    renderBiblioteca();
    const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
    click("Abrir quadro de Planilha Q4");
    const board = screen.getByRole("region", { name: "Quadro de Planilha Q4" });

    // Mapa mental: Tab cria filho, Enter cria irmão, botão recolhe e expande galho
    click("Mapas mentais");
    click("Criar mapa mental");
    const rootInput = screen.getByLabelText("Nome de Tema");
    fireEvent.keyDown(rootInput, { key: "Tab" });
    expect(screen.getByText("2 conceitos")).toBeInTheDocument();
    const childInput = screen.getByLabelText("Nome de Novo conceito");
    fireEvent.keyDown(childInput, { key: "Enter" });
    expect(screen.getByText("3 conceitos")).toBeInTheDocument();
    click("Recolher galho de Tema");
    expect(screen.queryAllByLabelText("Nome de Novo conceito")).toHaveLength(0);
    click("Expandir galho de Tema");
    expect(screen.getAllByLabelText("Nome de Novo conceito")).toHaveLength(2);

    // Desenho livre com marca-texto + desfazer no quadro
    click("Desenho");
    click("Caneta");
    expect(screen.getByRole("toolbar", { name: "Opções de desenho" })).toBeInTheDocument();
    click("Modo marca-texto");
    fireEvent(
      board,
      new MouseEvent("pointerdown", { bubbles: true, button: 0, buttons: 1, clientX: 100, clientY: 100 }),
    );
    fireEvent(
      board,
      new MouseEvent("pointermove", { bubbles: true, button: 0, buttons: 1, clientX: 180, clientY: 140 }),
    );
    fireEvent(
      board,
      new MouseEvent("pointerup", { bubbles: true, button: 0, buttons: 0, clientX: 180, clientY: 140 }),
    );
    expect(screen.getByRole("article", { name: "Desenho: Marcação" })).toBeInTheDocument();
    click("Sair do modo desenho");
    click("Borracha");
    fireEvent(screen.getByRole("article", { name: "Desenho: Marcação" }).querySelector("path")!, new MouseEvent("pointerdown", { bubbles: true, button: 0 }));
    expect(screen.queryByRole("article", { name: "Desenho: Marcação" })).toBeNull();
    click("Desfazer no quadro");
    expect(screen.getByRole("article", { name: "Desenho: Marcação" })).toBeInTheDocument();
    click("Desfazer no quadro");
    expect(screen.queryByRole("article", { name: "Desenho: Marcação" })).toBeNull();

    // Diagrama Mermaid editável
    click("Diagramas");
    click("Novo diagrama Mermaid");
    expect(screen.getByRole("article", { name: "Diagrama Mermaid: Diagrama Mermaid" })).toBeInTheDocument();
    expect(screen.getByLabelText("Código Mermaid")).toHaveValue("flowchart LR");
    fireEvent.change(screen.getByLabelText("Código Mermaid"), {
      target: { value: "sequenceDiagram\n  Usuario->>Caderno: Organizar dia" },
    });
    expect(screen.getByText("Organizar dia")).toBeInTheDocument();

    // Templates prontos (Matriz SWOT)
    click("Planejamento");
    click("Templates");
    fireEvent.click(screen.getByRole("button", { name: /Matriz SWOT/i }));
    expect(screen.getByText("Forças")).toBeInTheDocument();
    expect(screen.getByText("Fraquezas")).toBeInTheDocument();
    expect(screen.getByText("Oportunidades")).toBeInTheDocument();
    expect(screen.getByText("Ameaças")).toBeInTheDocument();
    click("Catálogo");
  });

  it("cria tabelas a partir de notas, converte linhas em notas, gerencia Kanban e linha do tempo na grade", () => {
    renderBiblioteca();
    const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
    click("Abrir quadro de Planilha Q4");

    // Cria nota, seleciona e transforma em Tabela
    click("Planejamento");
    click("Nova nota");
    fireEvent.change(screen.getByLabelText("Título da nota"), { target: { value: "Definir arquitetura" } });
    fireEvent.change(screen.getByLabelText("Texto da nota"), { target: { value: "Validar schema" } });
    click("Salvar nota");
    fireEvent.click(screen.getByText("Definir arquitetura"), { shiftKey: true });
    click("Converter notas em tabela");
    const tableCard = screen.getByRole("article", { name: "Tabela: Tabela de notas" });
    expect(within(tableCard).getByDisplayValue("Definir arquitetura")).toBeInTheDocument();
    click("Adicionar linha na tabela");
    click("Converter linhas em notas");
    expect(screen.getAllByText("Definir arquitetura").length).toBeGreaterThanOrEqual(2);

    // Quadro Kanban: adiciona cartão e move para a próxima coluna
    click("Limpar seleção");
    click("Novo Kanban");
    const kanban = screen.getByRole("article", { name: "Quadro Kanban: Quadro Kanban" });
    fireEvent.click(within(kanban).getByRole("button", { name: "Adicionar cartão em A fazer" }));
    expect(within(kanban).getByDisplayValue("Novo cartão")).toBeInTheDocument();
    fireEvent.click(within(kanban).getByRole("button", { name: "Mover Novo cartão para a direita" }));
    const inProgressCol = within(kanban).getByRole("region", { name: "Coluna Em andamento" });
    expect(within(inProgressCol).getByDisplayValue("Novo cartão")).toBeInTheDocument();

    // Linha do tempo / Roadmap: adiciona marco e alterna status
    click("Nova linha do tempo");
    const timeline = screen.getByRole("article", { name: "Linha do tempo: Roadmap" });
    fireEvent.click(within(timeline).getByRole("button", { name: "Adicionar marco na linha do tempo" }));
    expect(within(timeline).getByDisplayValue("Novo marco")).toBeInTheDocument();
    const statusBtn = within(timeline).getByRole("button", { name: "Status de Novo marco: Planejado" });
    fireEvent.click(statusBtn);
    expect(
      within(timeline).getByRole("button", { name: "Status de Novo marco: Em andamento" }),
    ).toBeInTheDocument();
    click("Catálogo");
  });

  it("executa timer embutido, votação/priorização e IA na grade com consentimento explícito", () => {
    renderBiblioteca();
    const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
    click("Abrir quadro de Planilha Q4");

    // Timer embutido
    click("Timer da grade");
    const timer = screen.getByRole("region", { name: "Timer da grade" });
    expect(within(timer).getByLabelText("Tempo restante na grade")).toHaveTextContent("25:00");
    fireEvent.click(within(timer).getByRole("button", { name: "5 min" }));
    expect(within(timer).getByLabelText("Tempo restante na grade")).toHaveTextContent("05:00");
    fireEvent.click(within(timer).getByRole("button", { name: "Iniciar timer da grade" }));
    expect(within(timer).getByRole("button", { name: "Pausar timer da grade" })).toBeInTheDocument();
    fireEvent.click(within(timer).getByRole("button", { name: "Fechar timer da grade" }));

    // Votação / Priorização em notas
    click("Planejamento");
    click("Nova nota");
    fireEvent.change(screen.getByLabelText("Título da nota"), { target: { value: "Opção Alpha" } });
    click("Salvar nota");
    click("Votar e priorizar");
    const voteBar = screen.getByRole("region", { name: "Modo votação" });
    const voteAlpha = screen.getByRole("button", { name: "Votar em Opção Alpha" });
    fireEvent.click(voteAlpha);
    fireEvent.click(voteAlpha);
    expect(voteBar).toHaveTextContent("2 votos");
    fireEvent.click(within(voteBar).getByRole("button", { name: "Destacar mais votados" }));
    expect(screen.getByRole("group", { name: "Ações da seleção" })).toHaveTextContent("1");
    fireEvent.click(within(voteBar).getByRole("button", { name: "Encerrar votação" }));
    expect(screen.getByLabelText("2 votos em Opção Alpha")).toBeInTheDocument();

    // IA na grade (gerar mapa mental local + resumir seleção com consentimento obrigatório)
    click("IA na grade");
    let aiPanel = screen.getByRole("region", { name: "Assistente IA na grade" });
    fireEvent.change(within(aiPanel).getByLabelText("Tema para a IA na grade"), {
      target: { value: "Estudo, Conceitos, Prática" },
    });
    fireEvent.click(within(aiPanel).getByRole("button", { name: "Gerar prévia" }));
    fireEvent.click(within(aiPanel).getByRole("button", { name: "Inserir na grade" }));
    expect(screen.getByRole("group", { name: "Mapa mental: Estudo" })).toBeInTheDocument();

    click("Planejamento");
    click("IA na grade");
    aiPanel = screen.getByRole("region", { name: "Assistente IA na grade" });
    // Seleciona nota e exige consentimento explícito antes de resumir
    fireEvent.click(screen.getByText("Opção Alpha"), { shiftKey: true });
    fireEvent.click(within(aiPanel).getByRole("button", { name: "Resumir seleção" }));
    const generateBtn = within(aiPanel).getByRole("button", { name: "Gerar prévia" });
    expect(generateBtn).toBeDisabled();
    fireEvent.click(within(aiPanel).getByRole("checkbox"));
    expect(generateBtn).toBeEnabled();
    fireEvent.click(generateBtn);
    fireEvent.click(within(aiPanel).getByRole("button", { name: "Inserir na grade" }));
    expect(screen.getByText(/Resumo \(/)).toBeInTheDocument();
    click("Catálogo");
  });

  it("abre menu contextual ao clicar com botão direito no mapa mental e preserva malha ao desfazer", () => {
    renderBiblioteca();
    const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
    click("Abrir quadro de Planilha Q4");
    const board = screen.getByRole("region", { name: "Quadro de Planilha Q4" });

    // Cria mapa mental e aciona menu contextual direto no conceito
    click("Mapas mentais");
    click("Criar mapa mental");
    const node = screen.getByLabelText("Nome de Tema").closest("[data-map-node]")!;
    fireEvent.contextMenu(node);
    const lockButtons = screen.getAllByRole("button", { name: "Bloquear" });
    expect(lockButtons.length).toBeGreaterThanOrEqual(2);
    fireEvent.click(lockButtons[0]);

    // Altera preferência de malha e desfaz o bloqueio sem reverter a malha escolhida
    click("Grade e alinhamento");
    click("Liso");
    expect(board).toHaveAttribute("data-grid", "none");
    click("Desfazer no quadro");
    expect(board).toHaveAttribute("data-grid", "none");
    click("Catálogo");
  });

  it("gera texto por IA na folha ativa, permite desfazer e mantém a grade visível", async () => {
    stubGlobal("fetch", jest.fn(async (url: string) => url === "/api/ai-config"
      ? Response.json({ models: [{ id: "pessoal", label: "Meu modelo", modelId: "vendor/model" }] })
      : Response.json({ content: "## Aprendizado de máquina\n\nUma seção gerada" })));
    try {
      renderBiblioteca();
      const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
      click("Abrir quadro de Planilha Q4");
      const board = screen.getByRole("region", { name: "Quadro de Planilha Q4" });
      expect(screen.queryByText("Voltar ao quadro")).toBeNull();
      expect(screen.getByRole("toolbar", { name: "Ferramentas de formatação" })).toBeInTheDocument();
      click("Novo documento");
      expect(screen.getByLabelText("Título do documento")).toHaveValue("Novo documento");
      click("Assistente IA");
      await screen.findByRole("option", { name: "Meu modelo" });
      fireEvent.change(screen.getByLabelText("Instrução para a IA"), { target: { value: "Crie uma seção" } });
      expect(screen.getByLabelText("Enviar instrução")).toBeEnabled();
      click("Enviar instrução");
      expect(fetch).toHaveBeenCalledWith("/api/chat", expect.anything());
      const sheet = within(board).getByRole("article", { name: "Documento: Novo documento" });
      expect(within(sheet).getByRole("toolbar", { name: "Ferramentas de formatação" })).toBeInTheDocument();
      expect(within(sheet).getByLabelText("Título do documento")).toBeInTheDocument();
      expect(await within(sheet).findByText("Uma seção gerada", {}, { timeout: 5000 })).toBeInTheDocument();
      expect(within(board).getByRole("article", { name: "Documento: Planilha Q4" })).not.toHaveTextContent("Uma seção gerada");
      click("Desfazer");
      expect(within(sheet).queryByText("Uma seção gerada")).toBeNull();
      click("Refazer");
      click("Markdown");
      expect(within(sheet).getByLabelText("Conteúdo do documento")).toHaveValue("## Aprendizado de máquina\n\nUma seção gerada");
      expect(location.search).not.toContain("ler=");
    } finally {
      unstubAllGlobals();
    }
  });

  it("alterna modos e preserva edição, estilo e conteúdo oculto no mesmo quadro", () => {
    renderBiblioteca();
    const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
    click("Abrir quadro de Planilha Q4");
    click("Documentos");
    expect(screen.queryByLabelText("Nova nota")).toBeNull();
    click("Formatar folha");
    fireEvent.change(screen.getByLabelText("Tamanho"), { target: { value: "24" } });
    const editor = screen.getByLabelText("Editor visual estilo Word");
    editor.innerHTML = "<p>Rascunho salvo</p>";
    fireEvent.input(editor);
    click("Mapas mentais");
    expect(screen.queryByText("Rascunho salvo")).toBeNull();
    click("Criar mapa mental");
    expect(screen.getByRole("group", { name: /Mapa mental:/ })).toBeInTheDocument();
    click("Desenho");
    expect(screen.queryByRole("group", { name: /Mapa mental:/ })).toBeNull();
    click("Caneta");
    click("Diagramas");
    expect(screen.queryByLabelText("Opções de desenho")).toBeNull();
    click("Novo diagrama Mermaid");
    click("Documentos");
    expect(screen.getByLabelText("Editor visual estilo Word")).toHaveTextContent("Rascunho salvo");
    expect(screen.getByLabelText("Editor visual estilo Word")).toHaveStyle({ fontSize: "24px" });
    expect(screen.queryByRole("button", { name: "Geral" })).toBeNull();
    click("Mapas mentais");
    expect(screen.getByRole("group", { name: /Mapa mental:/ })).toBeInTheDocument();
    expect(screen.getByText("1 item")).toBeInTheDocument();
  });

  it("edita, move e redimensiona a folha na grade e preserva o conteúdo ao reabrir", () => {
    renderBiblioteca();
    const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
    click("Abrir quadro de Planilha Q4");
    const board = screen.getByRole("region", { name: "Quadro de Planilha Q4" });
    const editor = within(board).getByRole("textbox", { name: "Editor visual estilo Word" });
    const paper = editor.closest("article")!;
    editor.innerHTML = "<h2>Pesquisa</h2><p>Um parágrafo</p><table><tbody><tr><th>Item</th></tr><tr><td>Dados</td></tr></tbody></table>";
    fireEvent.input(editor);
    const move = screen.getByRole("button", { name: "Mover Planilha Q4" });
    fireEvent.keyDown(move, { key: "ArrowRight" });
    expect(paper.style.left).toBe("20px");
    click("Aumentar folha de Planilha Q4");
    expect(paper.style.width).toBe("880px");
    click("Diminuir folha de Planilha Q4");
    fireEvent.keyDown(screen.getByLabelText("Redimensionar folha de Planilha Q4"), { key: "ArrowLeft" });
    expect(paper.style.width).toBe("760px");
    click("Catálogo");
    click("Abrir quadro de Planilha Q4");
    const reopened = screen.getByLabelText("Editor visual estilo Word");
    expect(reopened.closest("article")).toHaveStyle({ width: "760px", left: "20px" });
    expect(within(reopened).getByRole("heading")).toHaveTextContent("Pesquisa");
    expect(within(reopened).getByRole("table")).toHaveTextContent("Dados");
    expect(location.search).not.toContain("ler=");
  });

  it("move uma seleção com clique no destino, sem exigir arraste", () => {
    renderBiblioteca();
    const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
    click("Abrir quadro de Planilha Q4");
    click("Planejamento");
    click("Nova nota");
    fireEvent.change(screen.getByLabelText("Título da nota"), { target: { value: "Mover sem arrastar" } });
    click("Salvar nota");

    const note = screen.getByText("Mover sem arrastar").closest<HTMLElement>("[data-card]")!;
    fireEvent.click(screen.getByText("Mover sem arrastar"), { shiftKey: true });
    expect(note).toHaveAttribute("data-selected", "true");
    const before = { left: note.style.left, top: note.style.top };
    click("Mover seleção por clique");
    expect(screen.getByText("Modo mover: clique no destino. Escape cancela.")).toBeInTheDocument();
    const board = screen.getByRole("region", { name: "Quadro de Planilha Q4" });
    fireEvent.click(board, { clientX: 900, clientY: 600 });

    const movedNote = screen.getByText("Mover sem arrastar").closest<HTMLElement>("[data-card]")!;
    expect(movedNote.style.left !== before.left || movedNote.style.top !== before.top).toBe(true);
    expect(screen.queryByText("Modo mover: clique no destino. Escape cancela.")).not.toBeInTheDocument();
  });

  it("exibe e edita mapa mental diretamente fora no quadro, sem precisar entrar em cartão", () => {
    renderBiblioteca();
    const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
    fireEvent.click(screen.getByText("Planilha Q4"));
    click("Mapas mentais");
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
    const map = screen.getByRole("group", { name: "Mapa mental: Arquitetura do sistema" });
    expect(map.querySelectorAll("svg [data-node] > circle:not([data-control])")).toHaveLength(2);
    expect(map.querySelectorAll("svg [data-node] > g > rect")).toHaveLength(2);
    expect(screen.queryByRole("dialog")).toBeNull();

    expect(screen.queryByLabelText("Conectar ao conceito")).toBeNull();
    click("Conexões");
    expect(screen.getByLabelText("Relação de Tema")).toBeInTheDocument();
    const targetSelect = screen.getByLabelText("Conectar ao conceito") as HTMLSelectElement;
    const firstPeerId = targetSelect.options[1].value;
    fireEvent.change(targetSelect, { target: { value: firstPeerId } });
    // Ao trocar o foco para o conceito de destino, o alvo antigo não permite auto-conexão
    fireEvent.focus(screen.getByLabelText("Nome de Tema"));
    expect(screen.queryByLabelText("Conectar ao conceito")).toBeNull();

    fireEvent.focus(screen.getByLabelText("Nome de Novo conceito"));
    click("Conexões");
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
    click("Desfazer no mapa");
    expect(parseFloat(nodeArticle.style.left)).toBe(leftBefore);
    click("Refazer no mapa");
    expect(parseFloat(nodeArticle.style.left)).toBe(leftBefore + 20);
    click("Alinhar em linha");
    expect(parseFloat(nodeArticle.style.left)).toBe(310);
    const bodyHandle = screen.getByRole("button", { name: "Mover explicação de Novo conceito (Shift + setas)" });
    const body = bodyHandle.parentElement!;
    const topBefore = parseFloat(body.style.top);
    const conceptTop = nodeArticle.style.top;
    fireEvent.keyDown(bodyHandle, { key: "ArrowDown", shiftKey: true });
    expect(parseFloat(body.style.top)).toBe(topBefore + 20);
    expect(nodeArticle.style.top).toBe(conceptTop);
    click("Desfazer no mapa");
    expect(parseFloat(body.style.top)).toBe(topBefore);
    click("Exportar mapa");
    expect(screen.getByRole("button", { name: "SVG" })).toBeInTheDocument();
    click("Exportar mapa");

    click("Excluir conceito");
    expect(screen.getByText("1 conceito")).toBeInTheDocument();
    fireEvent.focus(screen.getByLabelText("Nome de Tema"));
    expect(screen.queryByRole("button", { name: "Excluir conceito" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Conexões" })).toBeNull();
    click("Catálogo");
  });

  it("cria e edita páginas no quadro sem abrir outro editor", () => {
    renderBiblioteca();
    const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
    click("Criar página");
    expect(screen.getByRole("region", { name: "Quadro de Nova página" })).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.change(screen.getByLabelText("Bloco 1"), { target: { value: "Texto no quadro" } });
    click("Desfazer");
    expect(screen.getByLabelText("Bloco 1")).toHaveValue("");
    click("Refazer");
    click("Concluir");
    expect(screen.queryByLabelText("Bloco 1")).toBeNull();
    click("Catálogo");
    expect(screen.queryByText("Editar página")).toBeNull();
    click("Abrir quadro de Nova página");
    expect(screen.getByLabelText("Bloco 1")).toHaveValue("Texto no quadro");
    click("Nova página em blocos");
    expect(screen.getByLabelText("Bloco 1")).toHaveValue("");
    expect(screen.queryByRole("dialog")).toBeNull();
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
    renderBiblioteca();
    const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
    click("Abrir quadro de Planilha Q4");
    click("Planejamento");
    click("Nova nota");
    fireEvent.change(screen.getByLabelText("Título da nota"), { target: { value: "Filho recuperável" } });
    click("Salvar nota");
    click("Catálogo");
    click("Mais opções de Planilha Q4");
    click("Arquivar");
    expect(screen.queryByText("Filho recuperável")).not.toBeInTheDocument();

    click("Filtros");
    fireEvent.change(screen.getByLabelText("Exibir"), { target: { value: "Arquivados" } });
    expect(screen.getByText(/1 item no quadro; desarquive para abrir/)).toBeInTheDocument();
    click("Desarquivar quadro");
    fireEvent.change(screen.getByLabelText("Exibir"), { target: { value: "Ativos" } });
    click("Abrir quadro de Planilha Q4");
    click("Planejamento");
    expect(screen.getByText("Filho recuperável")).toBeInTheDocument();
  });

  it("revela os itens-filhos ao restaurar a raiz da lixeira", async () => {
    stubGlobal("fetch", jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ usedBytes: 0, fileCount: 0, reclaimableBytes: 0, quotaBytes: 150 * 1024 ** 2 }),
    }));
    renderBiblioteca();
    try {
      const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
      click("Abrir quadro de Planilha Q4");
      click("Planejamento");
      click("Nova nota");
      fireEvent.change(screen.getByLabelText("Título da nota"), { target: { value: "Filho restaurável" } });
      click("Salvar nota");
      click("Catálogo");
      click("Mais opções de Planilha Q4");
      click("Mover para a lixeira");
      click("Filtros");
      fireEvent.change(screen.getByLabelText("Exibir"), { target: { value: "Lixeira" } });

      expect(await screen.findByText(/1 item oculto no quadro; restaure a raiz para recuperar o acesso/)).toBeInTheDocument();
      expect(screen.queryByText("Filho restaurável")).not.toBeInTheDocument();
      click("Restaurar");
      fireEvent.change(screen.getByLabelText("Exibir"), { target: { value: "Ativos" } });
      click("Abrir quadro de Planilha Q4");
      click("Planejamento");
      expect(screen.getByText("Filho restaurável")).toBeInTheDocument();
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
    renderBiblioteca();
    try {
      const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
      click("Abrir quadro de Planilha Q4");
      click("Planejamento");
      click("Nova nota");
      fireEvent.change(screen.getByLabelText("Título da nota"), { target: { value: "Filho da lixeira" } });
      click("Salvar nota");
      click("Catálogo");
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
