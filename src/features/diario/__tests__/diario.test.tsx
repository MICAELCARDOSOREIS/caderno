import React from "react";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { stubGlobal, unstubAllGlobals } from "@/shared/lib/test-stubs";
import { CadernoProvider, useCaderno } from "@/shared/lib/caderno-store";
import { INITIAL_CADERNO_STATE } from "@/shared/lib/seed";
import { getTodayISO } from "@/shared/lib/date";
import {
  MAX_EXTRA_SHEETS_PER_DAY,
  MAX_JOURNALS,
  MAX_STICKERS_PER_SHEET,
  combine,
  diarySchema,
  drawingSchema,
  entryHasContent,
  journalsSchema,
  sheetHasContent,
  sheets,
} from "@/shared/types/diary";
import { FiguraChat } from "@/features/chat/FiguraChat";
import { pageLeft } from "../model/diaryGeometry";
import { DiarioView } from "../view/DiarioView";
import { buildDiaryMarkdown } from "../usecase/DiaryUseCases";

jest.mock("next/navigation", () => ({
  usePathname: () => "/diario",
  useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
}));

describe("Contratos e helpers do Diário", () => {
  it("combina e desdobra folhas com segurança mesmo para lista vazia", () => {
    expect(combine([])).toEqual({ title: "", text: "" });
    const pages = [
      { title: "Manhã", text: "Café" },
      { title: "Noite", text: "Chuva" },
    ];
    expect(sheets(combine(pages))).toEqual(pages);
  });

  it("identifica corretamente se folha e entrada têm conteúdo real", () => {
    expect(sheetHasContent({ title: "  ", text: "\n" })).toBe(false);
    expect(sheetHasContent({ title: "", text: "", stickers: [{ art: 0, x: 10, y: 10, size: 30, angle: 0 }] })).toBe(true);
    expect(entryHasContent({ title: "", text: "", more: [{ title: "", text: "" }] })).toBe(false);
    expect(entryHasContent({ title: "", text: "", more: [{ title: "Nota", text: "" }] })).toBe(true);
  });

  it("exporta Markdown com folhas de texto e indicação para folhas só com figurinhas", () => {
    const md = buildDiaryMarkdown("Viagens", {
      "2026-11-10": { title: "Chegada", text: "Dia ensolarado." },
      "2026-11-11": { title: "", text: "", stickers: [{ art: 0, x: 10, y: 10, size: 30, angle: 0 }] },
    });
    expect(md).toContain("# Viagens");
    expect(md).toContain("## 11/11/2026\n\n*(1 figurinha colada)*");
    expect(md).toContain("## 10/11/2026\n\n**Chegada**\n\nDia ensolarado.");
  });

  it("impõe limites de figuras, folhas extras e diários nos schemas", () => {
    const validSticker = { art: 0, x: 10, y: 10, size: 30, angle: 0 };
    expect(
      diarySchema.safeParse({
        "2026-12-14": {
          title: "Teste",
          text: "Texto",
          stickers: Array.from({ length: MAX_STICKERS_PER_SHEET + 1 }, () => validSticker),
        },
      }).success,
    ).toBe(false);

    expect(
      diarySchema.safeParse({
        "2026-12-14": {
          title: "Teste",
          text: "Texto",
          more: Array.from({ length: MAX_EXTRA_SHEETS_PER_DAY + 1 }, () => ({ title: "", text: "" })),
        },
      }).success,
    ).toBe(false);

    expect(
      journalsSchema.safeParse(
        Array.from({ length: MAX_JOURNALS + 1 }, (_, i) => ({
          id: crypto.randomUUID(),
          name: `Diário ${i}`,
          entries: {},
        })),
      ).success,
    ).toBe(false);

    expect(
      drawingSchema.safeParse({
        label: "Malicioso",
        paths: [{ d: "javascript:alert(1)", fill: "#FFAA55" }],
      }).success,
    ).toBe(false);
  });
});

describe("DiarioView — escrita, estante, figuras e acessibilidade", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.history.replaceState(null, "", "/diario");
    stubGlobal("confirm", jest.fn(() => true));
    stubGlobal(
      "matchMedia",
      jest.fn().mockImplementation((query: string) => ({
        matches: query.includes("prefers-reduced-motion"),
        media: query,
        addEventListener: jest.fn(),
        removeEventListener: jest.fn(),
      })),
    );
  });

  afterEach(() => {
    jest.useRealTimers();
    unstubAllGlobals();
  });

  it("vira cada folha da data antes da contracapa e preserva rascunhos", () => {
    render(
      <CadernoProvider initialState={structuredClone(INITIAL_CADERNO_STATE)}>
        <DiarioView />
      </CadernoProvider>,
    );
    const click = (name: string) => fireEvent.click(screen.getByLabelText(name));
    const text = () => screen.getByLabelText("Texto do diário");
    fireEvent.click(within(screen.getByRole("banner")).getByText("Escrever hoje"));
    for (const value of ["Primeira", "Segunda"]) {
      fireEvent.change(text(), { target: { value } });
      click("Nova folha");
      expect(text()).toHaveValue("");
    }
    expect(screen.getByText("Folha 3 de 3")).toBeInTheDocument();
    click("Página anterior");
    expect(text()).toHaveValue("Segunda");
    fireEvent.keyDown(window, { key: "ArrowLeft" });
    expect(text()).toHaveValue("Primeira");
    click("Próxima página");
    expect(text()).toHaveValue("Segunda");
    click("Folha seguinte");
    click("Próxima página");
    expect(screen.getByText("Contracapa")).toBeInTheDocument();
    click("Página anterior");
    click("Excluir página");
    expect(screen.getByText("Folha 2 de 2")).toBeInTheDocument();
    expect(text()).toHaveValue("Segunda");
  });

  it("mantém heading principal acessível, navega pelas setas e salva rascunho ao trocar de diário", () => {
    const initial = structuredClone(INITIAL_CADERNO_STATE);
    const today = getTodayISO();
    let latestState = initial;
    function Probe() {
      latestState = useCaderno().state;
      return null;
    }

    render(
      <CadernoProvider initialState={initial}>
        <DiarioView />
        <Probe />
      </CadernoProvider>,
    );

    expect(screen.getByRole("heading", { level: 1, name: /Diário pessoal — Meu diário/ })).toBeInTheDocument();

    // Avança capa -> perfil via seta do teclado.
    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(screen.getByText("Perfil e índice")).toBeInTheDocument();

    // Vai para o editor via ação do banner.
    const banner = screen.getByRole("banner");
    fireEvent.click(within(banner).getByRole("button", { name: "Escrever hoje" }));

    const textArea = screen.getByLabelText("Texto do diário");
    fireEvent.change(textArea, { target: { value: "Memória salva antes do debounce" } });

    // Cria novo diário imediatamente (antes de 900ms) — deve fazer flush do principal no unmount!
    fireEvent.click(screen.getByRole("button", { name: "Novo diário" }));
    const dialog = screen.getByRole("dialog", { name: "Novo diário" });
    fireEvent.change(within(dialog).getByLabelText("Nome do diário"), { target: { value: "Viagens" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Criar diário" }));

    expect(latestState.diary?.[today]?.text).toBe("Memória salva antes do debounce");
    expect(latestState.journals).toHaveLength(1);
    expect(latestState.journals?.[0].name).toBe("Viagens");

    // Exclui o diário adicional e testa Desfazer.
    fireEvent.click(screen.getByRole("button", { name: "Excluir diário" }));
    expect(latestState.journals).toHaveLength(0);
    fireEvent.click(screen.getByRole("button", { name: "Desfazer" }));
    expect(latestState.journals).toHaveLength(1);
    expect(latestState.journals?.[0].name).toBe("Viagens");
  });

  it("impede nomes duplicados na estante e limpa entrada vazia das estatísticas", () => {
    jest.useFakeTimers();
    const initial = structuredClone(INITIAL_CADERNO_STATE);
    const today = getTodayISO();
    initial.diary = { [today]: { title: "Dia bom", text: "Texto inicial" } };
    let latestState = initial;
    function Probe() {
      latestState = useCaderno().state;
      return null;
    }

    render(
      <CadernoProvider initialState={initial}>
        <DiarioView />
        <Probe />
      </CadernoProvider>,
    );

    // Tenta criar diário com nome reservado "meu diário" (case-insensitive).
    fireEvent.click(screen.getByRole("button", { name: "Novo diário" }));
    const dialog = screen.getByRole("dialog", { name: "Novo diário" });
    fireEvent.change(within(dialog).getByLabelText("Nome do diário"), { target: { value: "meu diário" } });
    expect(within(dialog).getByRole("alert")).toHaveTextContent("Já existe um diário com esse nome.");
    expect(within(dialog).getByRole("button", { name: "Criar diário" })).toBeDisabled();
    fireEvent.click(within(dialog).getByRole("button", { name: "Fechar modal" }));

    // Apaga todo conteúdo da página única -> entrada deve ser removida no debounce.
    fireEvent.click(within(screen.getByRole("banner")).getByRole("button", { name: "Escrever hoje" }));
    fireEvent.change(screen.getByLabelText("Título do dia"), { target: { value: "" } });
    fireEvent.change(screen.getByLabelText("Texto do diário"), { target: { value: "" } });
    act(() => jest.advanceTimersByTime(950));
    expect(latestState.diary?.[today]).toBeUndefined();
  });

  it("deduplica figuras do Chat IA, permite excluir página com Desfazer e move figura pelas setas", () => {
    const initial = structuredClone(INITIAL_CADERNO_STATE);
    const today = getTodayISO();
    const sol = { label: "Sol retrô", paths: [{ d: "M10 60 Q50 10 90 60 Z", fill: "#FFAA55" }] };
    initial.diary = { [today]: { title: "Manhã", text: "Caminhada" } };
    initial.conversations[0].messages.push(
      { id: "m-art-1", sender: "assistant", content: "Sol retrô", timestamp: "10:00", art: sol },
      { id: "m-art-2", sender: "assistant", content: "Sol retrô", timestamp: "10:01", art: sol },
    );
    let latestState = initial;
    function Probe() {
      latestState = useCaderno().state;
      return null;
    }

    render(
      <CadernoProvider initialState={initial}>
        <DiarioView />
        <Probe />
      </CadernoProvider>,
    );

    fireEvent.click(within(screen.getByRole("banner")).getByRole("button", { name: "Escrever hoje" }));
    fireEvent.click(screen.getByRole("button", { name: "Figuras" }));

    const modal = screen.getByRole("complementary", { name: "Figuras" });
    expect(within(modal).getAllByRole("button", { name: "Colar Sol retrô" })).toHaveLength(1);
    fireEvent.click(within(modal).getByRole("button", { name: "Colar Sol retrô" }));

    const stickerBtn = screen.getByRole("button", { name: "Mover Sol retrô" });
    const leftBefore = stickerBtn.style.left;
    fireEvent.keyDown(stickerBtn, { key: "ArrowLeft" });
    expect(stickerBtn.style.left).not.toBe(leftBefore);
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    expect(latestState.diary?.[today]?.stickers).toHaveLength(1);

    // Exclui página com confirmação e desfaz pelo toast global.
    fireEvent.click(screen.getByRole("button", { name: "Excluir página" }));
    expect(latestState.diary?.[today]).toBeUndefined();
    fireEvent.click(screen.getByRole("button", { name: "Desfazer" }));
    expect(latestState.diary?.[today]?.title).toBe("Manhã");
  });

  it("aplica deep link uma única vez, limpa a URL e não sequestra navegação ao editar volumes", () => {
    const initial = structuredClone(INITIAL_CADERNO_STATE);
    const journalId = crypto.randomUUID();
    const today = getTodayISO();
    initial.journals = [
      { id: journalId, name: "Estudos", entries: { [today]: { title: "Capítulo 1", text: "Notas profundas" } } },
    ];
    window.history.replaceState(null, "", `/diario?diario=${journalId}&data=${today}&folha=0`);

    render(
      <CadernoProvider initialState={initial}>
        <DiarioView />
      </CadernoProvider>,
    );

    expect(screen.getByLabelText("Texto do diário")).toHaveValue("Notas profundas");
    expect(window.location.search).toBe("");

    // Troca para outro volume e cria um terceiro — não pode voltar para "Estudos".
    fireEvent.change(screen.getByLabelText("Escolher diário"), { target: { value: "principal" } });
    fireEvent.click(screen.getByRole("button", { name: "Novo diário" }));
    const dialog = screen.getByRole("dialog", { name: "Novo diário" });
    fireEvent.change(within(dialog).getByLabelText("Nome do diário"), { target: { value: "Viagens" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Criar diário" }));

    expect(screen.getByRole("heading", { level: 1, name: /Diário pessoal — Viagens/ })).toBeInTheDocument();
  });

  it("busca páginas sem diferenciar acentos, omite folhas em branco e respeita atalhos de teclado da figura", () => {
    const initial = structuredClone(INITIAL_CADERNO_STATE);
    const today = getTodayISO();
    initial.diary = {
      [today]: {
        title: "Café da manhã",
        text: "Férias tranquilas na serra",
        more: [{ title: "", text: "" }],
      },
    };

    render(
      <CadernoProvider initialState={initial}>
        <DiarioView />
      </CadernoProvider>,
    );

    // Seta focada na Estante não deve virar a capa do diário.
    const newJournalBtn = screen.getByRole("button", { name: "Novo diário" });
    fireEvent.keyDown(newJournalBtn, { key: "ArrowRight" });
    expect(screen.getByText("Capa")).toBeInTheDocument();

    // Avança para Perfil e índice e verifica busca sem acentos e ausência de folha "Em branco".
    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(screen.queryByText("Em branco")).not.toBeInTheDocument();
    const searchInput = screen.getByLabelText("Buscar nas páginas");
    fireEvent.change(searchInput, { target: { value: "cafe" } });
    expect(screen.getByRole("button", { name: /Café da manhã/ })).toBeInTheDocument();
    fireEvent.change(searchInput, { target: { value: "ferias" } });
    expect(screen.getByRole("button", { name: /Café da manhã/ })).toBeInTheDocument();

    // Abre a página, cola figura e testa rotação anti-horária, Escape e Delete.
    fireEvent.click(screen.getByRole("button", { name: /Café da manhã/ }));
    fireEvent.click(screen.getByRole("button", { name: "Figuras" }));
    fireEvent.click(screen.getByRole("button", { name: "Colar Farol" }));
    expect(screen.queryByText("Pronto")).not.toBeInTheDocument();
    const figure = screen.getByRole("button", { name: "Mover Farol" });
    fireEvent.pointerDown(figure);
    fireEvent.click(figure, { detail: 1 });
    expect(figure).toHaveAttribute("aria-pressed", "false");
    fireEvent.doubleClick(figure);
    const resize = screen.getByRole("button", { name: "Redimensionar figura" });
    const width = figure.style.width;
    fireEvent.keyDown(resize, { key: "ArrowRight" });
    expect(figure.style.width).not.toBe(width);
    fireEvent.keyDown(resize, { key: "ArrowLeft" });
    expect(figure.style.width).toBe(width);
    fireEvent.pointerDown(document.body);
    expect(resize).not.toBeInTheDocument();
    fireEvent.doubleClick(figure);
    fireEvent.click(screen.getByRole("button", { name: "Girar figura para a esquerda" }));

    const stickerBtn = screen.getByRole("button", { name: "Mover Farol" });
    fireEvent.keyDown(stickerBtn, { key: "Escape" });
    expect(screen.queryByRole("group", { name: "Ajustar figura" })).not.toBeInTheDocument();

    fireEvent.click(stickerBtn);
    fireEvent.keyDown(stickerBtn, { key: "Delete" });
    expect(screen.queryByRole("button", { name: "Mover Farol" })).not.toBeInTheDocument();
  });

  it("permite colar figuras na capa e persistir na capa do diário", () => {
    const initial = structuredClone(INITIAL_CADERNO_STATE);
    let latestState = initial;
    function Probe() {
      latestState = useCaderno().state;
      return null;
    }

    render(
      <CadernoProvider initialState={initial}>
        <DiarioView />
        <Probe />
      </CadernoProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Figuras" }));
    const tray = screen.getByRole("complementary", { name: "Figuras" });
    fireEvent.click(within(tray).getByRole("button", { name: "Colar Farol" }));

    expect(screen.getByRole("button", { name: "Mover Farol" })).toBeInTheDocument();
    expect(latestState.coverStickers).toHaveLength(1);
  });

  it("permite diminuir, aumentar e restaurar o tamanho do diário com persistência, mostra contagem de palavras e volta para hoje pela aba", () => {
    const initial = structuredClone(INITIAL_CADERNO_STATE);
    const today = getTodayISO();
    const past = "2026-11-10";
    initial.diary = {
      [past]: { title: "Memória antiga", text: "Quatro palavras escritas aqui" },
    };

    const { unmount } = render(
      <CadernoProvider initialState={initial}>
        <DiarioView />
      </CadernoProvider>,
    );

    const shrink = () => screen.getByRole("button", { name: "Diminuir tamanho do diário" });
    const reset = () => screen.getByRole("button", { name: "Restaurar tamanho padrão do diário" });
    const grow = () => screen.getByRole("button", { name: "Aumentar tamanho do diário" });

    expect(reset()).toHaveTextContent("100%");
    expect(reset()).toBeDisabled();

    fireEvent.click(grow());
    expect(reset()).toHaveTextContent("115%");
    expect(reset()).toBeEnabled();
    fireEvent.click(grow());
    expect(reset()).toHaveTextContent("130%");
    expect(grow()).toBeDisabled();
    expect(window.localStorage.getItem("caderno-diary-scale")).toBe("1.3");

    // Remonta e confirma que o tamanho escolhido persiste.
    unmount();
    render(
      <CadernoProvider initialState={initial}>
        <DiarioView />
      </CadernoProvider>,
    );
    expect(reset()).toHaveTextContent("130%");

    fireEvent.click(reset());
    expect(reset()).toHaveTextContent("100%");
    expect(shrink()).toBeDisabled();

    // Abre data passada pelo índice, confere contador de palavras e volta para hoje.
    fireEvent.keyDown(window, { key: "ArrowRight" });
    fireEvent.click(screen.getByRole("button", { name: /Memória antiga/ }));
    const toolbar = screen.getByRole("group", { name: "Ferramentas da folha" });
    expect(toolbar.closest("[data-page]")).toBeNull();
    expect(within(toolbar).getByRole("button", { name: "Figuras" })).toBeInTheDocument();
    expect(within(toolbar).getByRole("button", { name: "Salvar" })).toBeInTheDocument();
    expect(within(toolbar).getByText(/Folha 1\/1 · 4 palavras/)).toBeInTheDocument();
    const backToday = screen.getByRole("button", { name: "Hoje" });
    fireEvent.click(backToday);
    expect(screen.getByLabelText("Data do diário")).toHaveValue(today);
    expect(screen.getByRole("button", { name: "Exportar diário em Markdown" })).toBeEnabled();
  });

  it("preserva as bordas na folha dupla ao abrir figuras posicionadas no celular", () => {
    expect(pageLeft(-27.5, 55)).toBe(-27.5);
    expect(pageLeft(99, 55)).toBe(72.5);
    expect(pageLeft(43, 45)).toBe(86);
    expect(pageLeft(50, 45)).toBe(0);
    // Figura atravessando a lombada: metade esquerda e metade direita alinhadas à dobra
    expect(pageLeft(43, 30, "left")).toBe(86);
    expect(pageLeft(43, 30, "right")).toBe(-14);
  });

  it("distingue toque duplo, gesto cancelado e virada sobre uma figura", () => {
    const initial = structuredClone(INITIAL_CADERNO_STATE);
    initial.diary = {
      [getTodayISO()]: {
        title: "", text: "Primeira",
        stickers: [{ art: 0, x: 72, y: 12, size: 32, angle: 45 }],
        more: [{ title: "", text: "Segunda" }],
      },
    };
    render(<CadernoProvider initialState={initial}><DiarioView /></CadernoProvider>);
    fireEvent.click(within(screen.getByRole("banner")).getByText("Escrever hoje"));
    const figure = screen.getByRole("button", { name: "Mover Farol" });
    const start = () => fireEvent.touchStart(figure, { touches: [{ clientX: 240, clientY: 150 }] });
    const end = (x: number) => fireEvent.touchEnd(figure, { changedTouches: [{ clientX: x, clientY: 150 }] });
    start();
    fireEvent.touchCancel(figure);
    end(50);
    expect(screen.getByLabelText("Texto do diário")).toHaveValue("Primeira");
    start();
    end(240);
    expect(figure).toHaveAttribute("aria-pressed", "false");
    start();
    end(241);
    expect(figure).toHaveAttribute("aria-pressed", "true");
    start();
    end(50);
    expect(screen.getByLabelText("Texto do diário")).toHaveValue("Primeira");
    fireEvent.pointerDown(document.body);
    start();
    end(50);
    expect(screen.getByLabelText("Texto do diário")).toHaveValue("Segunda");
  });

  it("permite posicionar figuras em todo o caderno aberto (página esquerda e direita)", () => {
    const initial = structuredClone(INITIAL_CADERNO_STATE);
    const today = getTodayISO();
    initial.diary = {
      [today]: {
        title: "Caderno aberto",
        text: "Espaço livre",
        stickers: [{ art: 0, x: 52, y: 20, size: 32, angle: 0 }],
      },
    };
    let latestState = initial;
    function Probe() {
      latestState = useCaderno().state;
      return null;
    }

    render(
      <CadernoProvider initialState={initial}>
        <DiarioView />
        <Probe />
      </CadernoProvider>,
    );

    fireEvent.click(within(screen.getByRole("banner")).getByRole("button", { name: "Escrever hoje" }));

    const stickerBtn = screen.getByRole("button", { name: "Mover Farol" });
    const textarea = screen.getByLabelText("Texto do diário");
    // A figura fica na camada do caderno inteiro, não presa dentro da caixa de texto (.writing).
    expect(textarea.parentElement).not.toContainElement(stickerBtn);
    expect(screen.getAllByLabelText("Atalhos do diário")).toHaveLength(1);
    expect(stickerBtn).toHaveAttribute("data-side", "right");
    expect(stickerBtn.style.height).toBe("");

    // Move para a página esquerda (x < 50) e depois até a borda direita (100 - size*0.25 = 92).
    fireEvent.keyDown(stickerBtn, { key: "ArrowLeft" });
    fireEvent.keyDown(stickerBtn, { key: "ArrowLeft" });
    expect(parseFloat(stickerBtn.style.left)).toBe(46);
    expect(stickerBtn).toHaveAttribute("data-side", "left");

    for (let k = 0; k < 16; k++) {
      fireEvent.keyDown(stickerBtn, { key: "ArrowRight" });
    }
    expect(parseFloat(stickerBtn.style.left)).toBe(92);

    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    expect(latestState.diary?.[today]?.stickers?.[0].x).toBe(92);

    for (const [horizontal, vertical, x, y] of [
      ["ArrowLeft", "ArrowUp", -8, -8],
      ["ArrowRight", "ArrowUp", 92, -8],
      ["ArrowRight", "ArrowDown", 92, 92],
      ["ArrowLeft", "ArrowDown", -8, 92],
    ] as const) {
      for (let k = 0; k < 35; k++) {
        fireEvent.keyDown(stickerBtn, { key: horizontal });
        fireEvent.keyDown(stickerBtn, { key: vertical });
      }
      fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
      expect(latestState.diary?.[today]?.stickers?.[0]).toMatchObject({ x, y });
      expect(diarySchema.safeParse(latestState.diary).success).toBe(true);
    }
  });

  it("abre a bandeja de figuras ao lado do caderno sem modal e permite arrastar diretamente para a folha", () => {
    const initial = structuredClone(INITIAL_CADERNO_STATE);
    const today = getTodayISO();
    initial.diary = { [today]: { title: "Dia livre", text: "Texto" } };

    render(
      <CadernoProvider initialState={initial}>
        <DiarioView />
      </CadernoProvider>,
    );

    fireEvent.click(within(screen.getByRole("banner")).getByRole("button", { name: "Escrever hoje" }));
    fireEvent.click(screen.getByRole("button", { name: "Figuras" }));

    // A bandeja aparece junto ao caderno na mesa, sem abrir dialog bloqueando a folha.
    const tray = screen.getByRole("complementary", { name: "Figuras" });
    expect(tray).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    const book = document.querySelector("[data-page]") as HTMLElement;
    jest.spyOn(book, "getBoundingClientRect").mockReturnValue({
      left: 300,
      top: 100,
      right: 900,
      bottom: 500,
      width: 600,
      height: 400,
      x: 300,
      y: 100,
      toJSON: () => ({}),
    });

    const farolBtn = within(tray).getByRole("button", { name: "Colar Farol" });
    const pointer = (type: string, clientX: number, clientY: number) =>
      Object.assign(new MouseEvent(type, { bubbles: true, cancelable: true, clientX, clientY, button: 0 }), {
        pointerId: 1,
      });
    fireEvent(farolBtn, pointer("pointerdown", 80, 160));
    fireEvent(farolBtn, pointer("pointermove", 600, 300));
    fireEvent(farolBtn, pointer("pointerup", 600, 300));

    const stickerBtn = screen.getByRole("button", { name: "Mover Farol" });
    expect(stickerBtn).toBeInTheDocument();
    // Soltou perto do centro (50%, 50%) — descontando metade do tamanho da figurinha, fica dentro da folha.
    expect(parseFloat(stickerBtn.style.left)).toBeGreaterThan(25);
    expect(parseFloat(stickerBtn.style.left)).toBeLessThan(60);

    fireEvent.click(within(tray).getByRole("button", { name: "Fechar figuras" }));
    expect(screen.queryByRole("complementary", { name: "Figuras" })).not.toBeInTheDocument();
  });

  it("abre o mural anual dobrável pelo marcador lateral, navega para um dia escrito e fecha por Escape ou botão", () => {
    const initial = structuredClone(INITIAL_CADERNO_STATE);
    const today = getTodayISO();
    const year = today.slice(0, 4);
    const past = `${year}-01-15`;
    initial.diary = {
      [past]: { title: "Janeiro vivo", text: "Um registro mais longo para testar intensidade máxima no mural anual." },
      [today]: { title: "Hoje", text: "Nota" },
    };

    render(
      <CadernoProvider initialState={initial}>
        <DiarioView />
      </CadernoProvider>,
    );

    // Avança para Perfil e índice (página 1).
    fireEvent.keyDown(window, { key: "ArrowRight" });

    expect(screen.queryByText("MEU MURAL")).not.toBeInTheDocument();
    const openWall = () => fireEvent.click(screen.getByRole("button", { name: "Abrir mural anual" }));
    openWall();

    const wall = screen.getByRole("region", { name: `Mural anual de ${year}` });
    expect(within(wall).getByText("JAN")).toBeInTheDocument();
    expect(within(wall).getByText("DEZ")).toBeInTheDocument();
    expect(screen.getByText("2 dias escritos")).toBeInTheDocument();
    expect(screen.getByText("Pergunta do dia")).toBeInTheDocument();

    const heavyDay = within(wall).getByRole("button", { name: /15 de jan\..*palavras/i });
    expect(heavyDay).toHaveAttribute("data-level", "4");

    // Fecha com Escape e reabre pelo marcador lateral.
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("region", { name: `Mural anual de ${year}` })).toBeNull();

    openWall();

    // Fecha pelo botão acessível mantido para o fluxo E2E.
    fireEvent.click(screen.getByRole("button", { name: "Fechar inspiração" }));
    expect(screen.queryByRole("region", { name: `Mural anual de ${year}` })).toBeNull();

    // Reabre e clica no dia de janeiro -> vai direto para o editor dessa data.
    openWall();
    fireEvent.click(within(screen.getByRole("region", { name: `Mural anual de ${year}` })).getByRole("button", { name: /15 de jan\..*palavras/i }));
    expect(screen.getByLabelText("Data do diário")).toHaveValue(past);
    expect(screen.getByLabelText("Texto do diário")).toHaveValue(
      "Um registro mais longo para testar intensidade máxima no mural anual.",
    );
  });
});

describe("FiguraChat — colagem segura no Diário", () => {
  it("não cria folha fantasma em data vazia e cola corretamente no diário escolhido", () => {
    const initial = structuredClone(INITIAL_CADERNO_STATE);
    const journalId = crypto.randomUUID();
    const today = getTodayISO();
    initial.journals = [{ id: journalId, name: "Estudos", entries: {} }];
    let latestState = initial;
    function Probe() {
      latestState = useCaderno().state;
      return null;
    }

    render(
      <CadernoProvider initialState={initial}>
        <FiguraChat art={0} />
        <Probe />
      </CadernoProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Colar no diário" }));
    const dialog = screen.getByRole("dialog", { name: "Colar figura" });

    // Em data ainda vazia não deve existir opção "Nova folha" (que criaria Folha 1 em branco).
    expect(within(dialog).queryByRole("option", { name: "Nova folha" })).toBeNull();

    fireEvent.change(within(dialog).getByLabelText("Diário"), { target: { value: journalId } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Confirmar colagem" }));

    const entry = latestState.journals?.[0].entries[today];
    expect(entry?.stickers).toHaveLength(1);
    expect(entry?.more).toBeUndefined();
    expect(screen.getByRole("link", { name: "Abrir Diário" })).toHaveAttribute(
      "href",
      `/diario?diario=${journalId}&data=${today}&folha=0`,
    );
  });
});
