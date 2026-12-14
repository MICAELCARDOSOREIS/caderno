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
import { DiarioView } from "../DiarioView";
import { buildDiaryMarkdown } from "../Estante";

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

    const modal = screen.getByRole("dialog", { name: "Figuras" });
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
    expect(screen.getByRole("toolbar", { name: "Ajustar figura" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Girar figura para a esquerda" }));

    const stickerBtn = screen.getByRole("button", { name: "Mover Farol" });
    fireEvent.keyDown(stickerBtn, { key: "Escape" });
    expect(screen.queryByRole("toolbar", { name: "Ajustar figura" })).not.toBeInTheDocument();

    fireEvent.click(stickerBtn);
    fireEvent.keyDown(stickerBtn, { key: "Delete" });
    expect(screen.queryByRole("button", { name: "Mover Farol" })).not.toBeInTheDocument();
  });

  it("permite diminuir, aumentar e restaurar o tamanho do diário com persistência, mostra contagem de palavras e botão Ir para hoje", () => {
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
    fireEvent.click(shrink());
    expect(reset()).toHaveTextContent("85%");
    fireEvent.click(shrink());
    expect(reset()).toHaveTextContent("75%");
    expect(shrink()).toBeDisabled();

    // Abre data passada pelo índice, confere contador de palavras e volta para hoje.
    fireEvent.keyDown(window, { key: "ArrowRight" });
    fireEvent.click(screen.getByRole("button", { name: /Memória antiga/ }));
    expect(screen.getByText(/Folha 1\/1 · 4 palavras/)).toBeInTheDocument();
    const backToday = screen.getByRole("button", { name: "Ir para hoje" });
    fireEvent.click(backToday);
    expect(screen.getByLabelText("Data do diário")).toHaveValue(today);
    expect(screen.getByRole("button", { name: "Exportar diário em Markdown" })).toBeEnabled();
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
