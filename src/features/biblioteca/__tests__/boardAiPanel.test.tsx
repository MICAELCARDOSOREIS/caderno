import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { stubGlobal, unstubAllGlobals } from "@/shared/lib/test-stubs";
import { CadernoProvider } from "@/shared/lib/caderno-store";
import type { LibraryItem } from "@/shared/types/domain";
import { BoardAiPanel } from "../view/BoardAiPanel";

it("mostra o contexto externo antes do envio e exige nova autorização quando ele muda", async () => {
  const request = jest.fn(async (url: string, _options?: { body?: string }) => {
    void _options;
    if (url === "/api/ai-config") {
      return { ok: true, json: async () => ({ models: [{ id: "remote", label: "Modelo remoto", modelId: "provider/model" }] }) };
    }
    return { ok: true, json: async () => ({ content: "Resumo recebido" }) };
  });
  stubGlobal("fetch", request);
  const item: LibraryItem = {
    id: "item-1",
    title: "Plano",
    subtitle: "",
    addedLabel: "",
    type: "Documento",
    content: "Texto confidencial da primeira versão",
  };
  const props = {
    boardTitle: "Quadro de estudo",
    selectedItems: [item],
    onApply: jest.fn(),
    onClose: jest.fn(),
  };
  const view = render(<CadernoProvider><BoardAiPanel {...props} /></CadernoProvider>);

  try {
    const model = await screen.findByLabelText("Motor");
    fireEvent.change(model, { target: { value: "custom:remote" } });
    fireEvent.click(screen.getByRole("button", { name: "Resumir seleção" }));
    fireEvent.click(screen.getByRole("button", { name: "Gerar prévia" }));

    expect(await screen.findByText("Mensagem que será enviada")).toBeInTheDocument();
    expect(screen.getByText(/Texto confidencial da primeira versão/)).toBeInTheDocument();
    expect(request.mock.calls.some(([url]) => url === "/api/chat")).toBe(false);

    const consent = screen.getByRole("checkbox", { name: /autorizo o envio/i });
    fireEvent.click(consent);
    view.rerender(
      <CadernoProvider>
        <BoardAiPanel {...props} selectedItems={[{ ...item, content: "Texto atualizado" }]} />
      </CadernoProvider>,
    );
    expect(screen.getByRole("button", { name: "Enviar mensagem" })).toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: "Gerar prévia" }));
    expect(await screen.findByText(/Texto atualizado/)).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: /autorizo o envio/i })).not.toBeChecked();
    fireEvent.click(screen.getByRole("checkbox", { name: /autorizo o envio/i }));
    fireEvent.click(screen.getByRole("button", { name: "Enviar mensagem" }));

    await waitFor(() => {
      expect(request.mock.calls.some(([url]) => url === "/api/chat")).toBe(true);
    });
    const chatCall = request.mock.calls.find(([url]) => url === "/api/chat");
    expect(chatCall?.[1]?.body).toContain("Texto atualizado");
    expect(chatCall?.[1]?.body).not.toContain("Texto confidencial da primeira versão");
  } finally {
    unstubAllGlobals();
  }
});
