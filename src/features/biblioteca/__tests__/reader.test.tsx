import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { LibraryItem } from "@/shared/types/domain";
import { LibraryReader } from "../LibraryReader";

const updateLibraryItem = vi.fn();

const sampleItem: LibraryItem = {
  id: "doc-1",
  type: "Documento",
  title: "Apresentação",
  subtitle: "Rascunho inicial",
  addedLabel: "12 dez",
  content: "## Tópicos\n\nTexto inicial",
};

vi.mock("@/shared/lib/caderno-store", () => ({
  useCaderno: () => ({
    state: { library: [sampleItem] },
    updateLibraryItem,
  }),
}));

describe("LibraryReader — Editor completo com IA", () => {
  beforeEach(() => {
    updateLibraryItem.mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("edita título e conteúdo, aplica formatação Markdown, desfaz e salva", async () => {
    render(<LibraryReader id="doc-1" />);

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
    expect(updateLibraryItem).toHaveBeenCalledWith(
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
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ content: "## Novos tópicos\n\n- IA aplicada" }),
      }),
    );

    render(<LibraryReader id="doc-1" />);
    const editor = await screen.findByLabelText("Conteúdo do documento");

    fireEvent.click(screen.getByRole("button", { name: "Assistente IA" }));
    expect(
      screen.getByRole("complementary", { name: "Assistente de IA do editor" }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Resumir" }));
    await waitFor(() =>
      expect(screen.getByText("Novos tópicos")).toBeInTheDocument(),
    );

    fireEvent.click(screen.getByRole("button", { name: "Inserir no editor" }));
    expect((editor as HTMLTextAreaElement).value).toContain(
      "## Novos tópicos\n\n- IA aplicada",
    );
  });
});
