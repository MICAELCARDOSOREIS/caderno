import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { blocksOf } from "../Organize";
import { WordEditor } from "../WordEditor";

it("mantém trechos de código com linhas vazias no mesmo bloco", () => {
  expect(blocksOf("Antes\n\n~~~\nA\n\nB\n~~~\n\nDepois")).toEqual(["Antes","~~~\nA\n\nB\n~~~","Depois"]);
});

it("acrescenta linhas e colunas e mantém o conteúdo ao salvar Markdown", () => {
  const change = vi.fn();
  render(<WordEditor markdown={"| Nome |\n| --- |\n| Caderno |"} onChangeMarkdown={change} paperLight zoom={100} />);
  fireEvent.click(screen.getByText("Caderno"));
  fireEvent.click(screen.getByText("Adicionar linha"));
  fireEvent.click(screen.getByText("Adicionar coluna"));
  expect(screen.getAllByRole("row")).toHaveLength(3);
  expect(screen.getAllByRole("columnheader")).toHaveLength(2);
  expect(change.mock.lastCall?.[0]).toContain("| Caderno | … |");
});
