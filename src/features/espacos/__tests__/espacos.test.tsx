import React from "react";
import { INITIAL_CADERNO_STATE } from "@/shared/lib/seed";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CadernoProvider } from "@/shared/lib/caderno-store";
import { AppShell } from "@/features/shell";
import { EspacoView } from "@/features/espacos";

const pushMock = vi.fn();
let pathnameMock = "/hoje";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: pushMock,
    replace: vi.fn(),
    prefetch: vi.fn(),
  }),
  usePathname: () => pathnameMock,
}));

describe("Feature F10 — Espaços Customizados", () => {
  beforeEach(() => {
    window.localStorage.clear();
    pushMock.mockReset();
    pathnameMock = "/hoje";
  });

  it("cria um novo espaço pelo CreateSpaceModal e exibe o item na Sidebar", async () => {
    render(
      <CadernoProvider>
        <AppShell breadcrumb="Hoje">
          <div>Conteúdo</div>
        </AppShell>
      </CadernoProvider>
    );

    fireEvent.click(screen.getByRole("button", { name: /criar espaço/i }));

    const dialog = screen.getByRole("dialog", { name: /criar espaço/i });
    expect(dialog).toBeInTheDocument();

    fireEvent.change(within(dialog).getByLabelText("Nome do espaço"), {
      target: { value: "Projetos pessoais" },
    });

    fireEvent.click(within(dialog).getByRole("button", { name: "Ideias" }));
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Criar espaço" })
    );

    await waitFor(() => {
      expect(
        screen.getByRole("link", { name: "Projetos pessoais" })
      ).toBeInTheDocument();
    });

    expect(pushMock).toHaveBeenCalledWith(
      expect.stringMatching(/^\/espacos\/projetos-pessoais-/)
    );
  });

  it("renderiza a página do espaço customizado com breadcrumb, título e anotações rápidas", () => {
    const initialState = {
        ...INITIAL_CADERNO_STATE,
        spaces: [
          {
            id: "space-1",
            slug: "projetos-pessoais-1234",
            name: "Projetos pessoais",
            icon: "leitura" as const,
          },
        ],
      };
    pathnameMock = "/espacos/projetos-pessoais-1234";

    render(
      <CadernoProvider initialState={initialState}>
        <EspacoView slug="projetos-pessoais-1234" />
      </CadernoProvider>
    );

    expect(
      screen.getByRole("heading", { level: 1, name: "Projetos pessoais" })
    ).toBeInTheDocument();

    expect(screen.getByText("Leitura", { selector: "span" })).toBeInTheDocument();

    const breadcrumbMatches = screen.getAllByText("Projetos pessoais");
    expect(breadcrumbMatches.length).toBeGreaterThanOrEqual(2);

    fireEvent.change(
      screen.getByLabelText("Nova anotação ou item rápido"),
      { target: { value: "Ler capítulo 3 hoje à noite" } }
    );
    fireEvent.click(screen.getByRole("button", { name: /adicionar/i }));

    expect(
      screen.getByText("Ler capítulo 3 hoje à noite")
    ).toBeInTheDocument();

    const checkbox = screen.getByRole("checkbox", {
      name: 'Marcar "Ler capítulo 3 hoje à noite" como concluído',
    });
    fireEvent.click(checkbox);
    expect(checkbox).toHaveAttribute("aria-checked", "true");
    expect(screen.getByText("1 de 1 concluídos")).toBeInTheDocument();

    const main = screen.getByRole("main");
    expect(within(main).getByRole("link", { name: /agenda/i })).toHaveAttribute(
      "href",
      "/agenda"
    );
    expect(
      within(main).getByRole("link", { name: /biblioteca/i })
    ).toHaveAttribute("href", "/biblioteca");
  });

  it("exibe estado de espaço não encontrado com link de volta para /hoje", () => {
    pathnameMock = "/espacos/inexistente";

    render(
      <CadernoProvider>
        <EspacoView slug="inexistente" />
      </CadernoProvider>
    );

    expect(
      screen.getByRole("heading", { level: 1, name: "Espaço não encontrado" })
    ).toBeInTheDocument();

    const backLink = screen.getByRole("link", { name: /voltar para hoje/i });
    expect(backLink).toHaveAttribute("href", "/hoje");
  });

  it("vincula tarefas existentes ao espaço e permite concluir e desvincular no contexto", () => {
    const initialState = {
      ...INITIAL_CADERNO_STATE,
      spaces: [
        {
          id: "space-ctx",
          slug: "projeto-x",
          name: "Projeto X",
          icon: "projetos" as const,
        },
      ],
    };
    pathnameMock = "/espacos/projeto-x";

    render(
      <CadernoProvider initialState={initialState}>
        <EspacoView slug="projeto-x" />
      </CadernoProvider>
    );

    expect(screen.getByText("Contexto do espaço")).toBeInTheDocument();

    const pendingTask = INITIAL_CADERNO_STATE.tasks.find((t) => !t.completed)!;
    fireEvent.change(screen.getByLabelText("Selecionar item para vincular"), {
      target: { value: pendingTask.id },
    });
    fireEvent.click(screen.getByRole("button", { name: /vincular ao espaço/i }));
    expect(screen.getByText("1 item vinculado")).toBeInTheDocument();

    const taskCheckbox = screen.getByRole("checkbox", {
      name: `Concluir tarefa ${pendingTask.title}`,
    });
    fireEvent.click(taskCheckbox);
    expect(taskCheckbox).toHaveAttribute("aria-checked", "true");

    fireEvent.click(
      screen.getByRole("button", { name: `Desvincular tarefa ${pendingTask.title}` })
    );
    expect(screen.getByText("0 itens vinculados")).toBeInTheDocument();
  });

  it("permite editar anotações inline e alternar para visualização em Mapa mental", () => {
    const initialState = {
      ...INITIAL_CADERNO_STATE,
      spaces: [
        {
          id: "space-ia",
          slug: "ia",
          name: "Inteligência Artificial",
          icon: "ideias" as const,
          notes: [{ id: "n-1", text: "Estudar redes neurais", completed: false }],
        },
      ],
    };
    pathnameMock = "/espacos/ia";

    render(
      <CadernoProvider initialState={initialState}>
        <EspacoView slug="ia" />
      </CadernoProvider>
    );

    fireEvent.click(screen.getByRole("button", { name: 'Editar "Estudar redes neurais"' }));
    const editInput = screen.getByLabelText('Editar texto de "Estudar redes neurais"');
    fireEvent.change(editInput, { target: { value: "Estudar transformers" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar edição" }));
    expect(screen.getByText("Estudar transformers")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /mapa mental/i }));
    const map = screen.getByRole("region", { name: "Mapa mental de Inteligência Artificial" });
    expect(within(map).getByText("Anotações")).toBeInTheDocument();
    expect(within(map).getByText("Estudar transformers")).toBeInTheDocument();
  });
});
