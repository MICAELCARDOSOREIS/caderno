import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { stubGlobal, unstubAllGlobals } from "@/shared/lib/test-stubs";
import { LocalHelp } from "../view/LocalHelp";

function send(question: string) {
  const input = screen.getByLabelText("Pergunta de suporte");
  fireEvent.change(input, { target: { value: question } });
  fireEvent.keyDown(input, { key: "Enter" });
}
function finish() {
  act(() => jest.advanceTimersByTime(3000));
}
describe("Conversa de suporte local", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    stubGlobal("fetch", jest.fn());
  });
  afterEach(() => {
    jest.useRealTimers();
    unstubAllGlobals();
  });
  it("responde na ordem, considera o assunto anterior e cancela perguntas", () => {
    render(<LocalHelp />);
    send("Como criar uma tarefa?");
    send("Como usar o foco?");
    send("E como repetir?");
    expect(screen.getByText(/2 na fila/)).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("Cancelar pergunta 1"));
    expect(screen.getByText(/1 na fila/)).toBeInTheDocument();
    finish();
    const log = within(screen.getByRole("log"));
    expect(log.getByText(/Abra Agenda/)).toBeInTheDocument();
    expect(log.queryByText("E como repetir?")).toBeNull();
    finish();
    expect(log.getByText(/escolha a recorrência diária/)).toBeInTheDocument();
    expect(log.queryByText("Como usar o foco?")).toBeNull();
    expect(screen.queryByRole("list")).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });
  it("interrompe, avança e limpa a fila sem reabrir respostas antigas", () => {
    const { rerender } = render(<LocalHelp />);
    send("Como criar uma meta?");
    send("Como abrir um PDF?");
    fireEvent.click(screen.getByText("Parar"));
    expect(screen.getByText("Resposta interrompida.")).toBeInTheDocument();
    finish();
    rerender(<LocalHelp active={false} />);
    expect(screen.queryByRole("log")).toBeNull();
    rerender(<LocalHelp />);
    fireEvent.click(screen.getByText("Não funcionou"));
    finish();
    expect(screen.getByText(/Confira o formato/)).toBeInTheDocument();
    send("Dúvida sobre metas");
    send("Dúvida sobre agenda");
    fireEvent.click(screen.getByText("Limpar conversa"));
    finish();
    expect(screen.queryByRole("log")).toBeNull();
    expect(screen.getByText("Como posso ajudar?")).toBeInTheDocument();
  });
  it("responde saudações e pedidos gerais de explicação sem repetir a mensagem padrão", () => {
    render(<LocalHelp />);
    send("oi");
    finish();
    const log = within(screen.getByRole("log"));
    expect(log.getByText(/Sou a Ajuda local do Caderno/)).toBeInTheDocument();

    send("como");
    finish();
    expect(
      log.getByText(/O Caderno organiza seu dia em um só lugar/),
    ).toBeInTheDocument();

    send("Como usar o foco?");
    finish();
    send("me explique");
    finish();
    expect(log.getByText(/Confira se a sessão está pausada/)).toBeInTheDocument();
  });
});
