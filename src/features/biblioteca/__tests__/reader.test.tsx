import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { stubGlobal, unstubAllGlobals } from "@/shared/lib/test-stubs";
import type { LibraryItem } from "@/shared/types/domain";
import { LibraryReader } from "../view/LibraryReader";

const mockUpdateLibraryItem = jest.fn();

const mockSampleItem: LibraryItem = {
  id: "doc-1",
  type: "Documento",
  title: "Apresentação",
  subtitle: "Rascunho inicial",
  addedLabel: "12 dez",
  content: "## Tópicos\n\nTexto inicial",
};

jest.mock("@/shared/lib/caderno-store", () => ({
  useCaderno: () => ({
    state: { library: [mockSampleItem], user: { email: "teste@example.org" } },
    updateLibraryItem: mockUpdateLibraryItem,
  }),
}));

describe("LibraryReader — Editor completo com IA", () => {
  beforeEach(() => {
    mockUpdateLibraryItem.mockReset();
  });

  afterEach(() => {
    unstubAllGlobals();
  });

  it("edita título e conteúdo, aplica formatação Markdown, desfaz e salva", async () => {
    render(<LibraryReader id="doc-1" />);

    expect(await screen.findByLabelText("Editor visual estilo Word")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Markdown" }));

    const editor = await screen.findByLabelText("Conteúdo do documento");
    expect(editor).toHaveValue("## Tópicos\n\nTexto inicial");

    fireEvent.change(screen.getByLabelText("Título do documento"), {
      target: { value: "Apresentação 2026" },
    });

    fireEvent.click(screen.getByRole("button", { name: "Negrito" }));
    expect((editor as HTMLTextAreaElement).value).toContain("**negrito**");

    fireEvent.click(screen.getByRole("button", { name: "Desfazer" }));
    expect(editor).toHaveValue("## Tópicos\n\nTexto inicial");

    fireEvent.click(screen.getByRole("button", { name: "Salvar documento" }));
    expect(mockUpdateLibraryItem).toHaveBeenCalledWith(
      "doc-1",
      expect.objectContaining({
        title: "Apresentação 2026",
        content: "## Tópicos\n\nTexto inicial",
      }),
    );

    fireEvent.click(screen.getByRole("button", { name: "Visualizar" }));
    expect(screen.queryByLabelText("Conteúdo do documento")).toBeNull();
    expect(screen.getByText("Tópicos")).toBeInTheDocument();
  });

  it("consulta o Assistente IA e insere a sugestão no editor", async () => {
    stubGlobal(
      "fetch",
      jest.fn(async (url: string) => url === "/api/ai-config"
        ? Response.json({ models: [{ id: "pessoal", label: "Meu modelo", modelId: "vendor/model" }] })
        : Response.json({ content: "## Novos tópicos\n\n- IA aplicada" })),
    );

    render(<LibraryReader id="doc-1" />);
    await screen.findByLabelText("Editor visual estilo Word");
    fireEvent.click(screen.getByRole("button", { name: "Markdown" }));
    const editor = await screen.findByLabelText("Conteúdo do documento");

    fireEvent.click(screen.getByRole("button", { name: "Assistente IA" }));
    expect(
      screen.getByRole("complementary", { name: "Assistente de IA do editor" }),
    ).toBeInTheDocument();

    await screen.findByRole("option", { name: "Meu modelo" });
    fireEvent.click(screen.getByRole("button", { name: "Resumir" }));
    await waitFor(() =>
      expect(screen.getByText("Novos tópicos")).toBeInTheDocument(),
    );

    fireEvent.click(screen.getByRole("button", { name: "Inserir no editor" }));
    expect((editor as HTMLTextAreaElement).value).toContain(
      "## Novos tópicos\n\n- IA aplicada",
    );
  });

  it("exibe o sumário navegável das seções do documento", async () => {
    render(<LibraryReader id="doc-1" />);
    await screen.findByLabelText("Editor visual estilo Word");

    fireEvent.click(screen.getByRole("button", { name: /Sumário/i }));
    const outline = screen.getByRole("complementary", { name: "Sumário do documento" });
    expect(outline).toBeInTheDocument();
    expect(outline).toHaveTextContent("Tópicos");
  });

  it("permite grifar texto e criar post-it no painel lateral", async () => {
    render(<LibraryReader id="doc-1" />);
    await screen.findByLabelText("Editor visual estilo Word");

    fireEvent.click(screen.getByRole("button", { name: "Markdown" }));
    const editor = await screen.findByLabelText("Conteúdo do documento");
    fireEvent.click(screen.getByRole("button", { name: "Grifar trecho" }));
    expect((editor as HTMLTextAreaElement).value).toContain("==destaque==");

    fireEvent.click(screen.getByRole("button", { name: /Post-its/i }));
    fireEvent.change(screen.getByLabelText("Novo post-it"), {
      target: { value: "Revisar ponto 2 amanhã" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Fixar post-it" }));
    expect(mockUpdateLibraryItem).toHaveBeenCalledWith(
      "doc-1",
      expect.objectContaining({
        stickyNotes: expect.arrayContaining([
          expect.objectContaining({ text: "Revisar ponto 2 amanhã" }),
        ]),
      }),
    );
  });
});
