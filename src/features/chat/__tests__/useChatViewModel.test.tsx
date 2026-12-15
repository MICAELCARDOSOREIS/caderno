import React from "react";
import { act, renderHook, waitFor } from "@testing-library/react";
import { CadernoProvider } from "@/shared/lib/caderno-store";
import { INITIAL_CADERNO_STATE } from "@/shared/lib/seed";
import { DataSourceError } from "@/shared/model/errors/DomainErrors";
import { MemoryChatDataSource } from "../infra/MemoryChatDataSource";
import { ChatRateLimitError } from "../model/ChatTypes";
import { ChatUseCases } from "../usecase/ChatUseCases";
import { useChatMemoryViewModel } from "../viewmodel/useChatMemoryViewModel";
import { useChatViewModel } from "../viewmodel/useChatViewModel";
import { useLocalHelpViewModel } from "../viewmodel/useLocalHelpViewModel";
import { useOmniToolsViewModel } from "../viewmodel/useOmniToolsViewModel";

function createWrapper(authenticated = true) {
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return (
      <CadernoProvider
        initialState={{
          ...INITIAL_CADERNO_STATE,
          user: {
            name: "Teste",
            email: "teste@example.org",
            authenticated,
          },
        }}
      >
        {children}
      </CadernoProvider>
    );
  };
}

describe("ViewModels do Chat IA", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("carrega modelos, envia mensagem, cria conversa e trata rate limit via ChatRateLimitError", async () => {
    let shouldLimit = false;
    const dataSource = new MemoryChatDataSource({
      models: [{ id: "m1", label: "Modelo Teste", modelId: "vendor/m1" }],
      replyHandler: async (input) => {
        if (shouldLimit) {
          throw new ChatRateLimitError(
            "Limite temporário atingido. Aguarde para reenviar.",
            30,
          );
        }
        return {
          content: `Eco: ${input.content}`,
          remaining: 42,
        };
      },
    });
    const useCases = new ChatUseCases(dataSource);

    const { result } = renderHook(() => useChatViewModel(useCases), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current[0].remoteModel).toBe("custom:m1");
    });
    expect(result.current[0].help).toBe(false);

    act(() => {
      result.current[1].createNewConversation();
      result.current[1].setDraft("Planejar revisão semanal");
    });

    await act(async () => {
      await result.current[1].sendMessage();
    });

    expect(result.current[0].remaining).toBe(42);
    expect(result.current[0].activeConversation?.messages.at(-1)?.content).toBe(
      "Eco: Planejar revisão semanal",
    );

    shouldLimit = true;
    act(() => {
      result.current[1].setDraft("Mensagem bloqueada");
    });

    await act(async () => {
      await result.current[1].sendMessage();
    });

    expect(result.current[0].blocked).toBe(true);
    expect(result.current[0].wait).toBe(30);
    expect(result.current[0].draft).toBe("Mensagem bloqueada");
    expect(result.current[0].activeConversation?.messages.at(-1)?.content).toContain(
      "Limite temporário atingido",
    );
  });

  it("captura DomainError no envio sem perder o rascunho da conversa ativa", async () => {
    const dataSource = new MemoryChatDataSource({
      models: [{ id: "m1", label: "Modelo Teste", modelId: "vendor/m1" }],
      replyHandler: async () => {
        throw new DataSourceError("Falha simulada do provedor.");
      },
    });
    const useCases = new ChatUseCases(dataSource);

    const { result } = renderHook(() => useChatViewModel(useCases), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current[0].remoteModel).toBe("custom:m1");
    });

    act(() => {
      result.current[1].createNewConversation();
      result.current[1].setDraft("Pergunta importante");
    });

    await act(async () => {
      await result.current[1].sendMessage();
    });

    expect(result.current[0].draft).toBe("Pergunta importante");
    expect(result.current[0].activeConversation?.messages.at(-1)?.content).toBe(
      "Falha simulada do provedor.",
    );
  });

  it("gerencia memória da conta via useChatMemoryViewModel", async () => {
    const dataSource = new MemoryChatDataSource({
      initialMemory: "Prefiro respostas objetivas",
    });
    const useCases = new ChatUseCases(dataSource);
    const onSelect = jest.fn();

    const { result } = renderHook(
      () => useChatMemoryViewModel("", onSelect, useCases),
      { wrapper: createWrapper() },
    );

    await act(async () => {
      await result.current[1].openModal();
    });

    expect(result.current[0].open).toBe(true);
    expect(result.current[0].saved).toBe("Prefiro respostas objetivas");

    act(() => {
      result.current[1].setDraft("Foco em matemática");
    });

    await act(async () => {
      await result.current[1].save();
    });

    expect(result.current[0].saved).toBe("Foco em matemática");

    act(() => {
      result.current[1].applySaved();
    });

    expect(onSelect).toHaveBeenCalledWith("Foco em matemática");
    expect(result.current[0].open).toBe(false);
  });

  it("descobre, valida argumentos e executa ferramentas via useOmniToolsViewModel", async () => {
    const dataSource = new MemoryChatDataSource({
      omniTools: [
        { name: "status", description: "Resumo", inputSchema: { type: "object" } },
      ],
    });
    const useCases = new ChatUseCases(dataSource);
    const onInsert = jest.fn();

    const { result } = renderHook(
      () => useOmniToolsViewModel(onInsert, useCases),
    );

    act(() => {
      result.current[1].openModal();
      result.current[1].setToken("sk-omni");
    });

    await act(async () => {
      await result.current[1].listTools();
    });

    expect(result.current[0].tools).toHaveLength(1);

    act(() => {
      result.current[1].selectTool("status");
      result.current[1].setArgs("{json-invalido");
    });

    await act(async () => {
      await result.current[1].executeTool();
    });

    expect(result.current[0].error).toBe("Revise o JSON dos argumentos.");

    act(() => {
      result.current[1].setArgs('{"scope":"all"}');
    });

    await act(async () => {
      await result.current[1].executeTool();
    });

    expect(result.current[0].output).toContain("status");

    act(() => {
      result.current[1].insertOutput();
    });

    expect(onInsert).toHaveBeenCalledTimes(1);
    expect(result.current[0].open).toBe(false);
    expect(result.current[0].token).toBe("");
  });

  it("enfileira e responde dúvidas offline via useLocalHelpViewModel", () => {
    jest.useFakeTimers();
    try {
      const useCases = new ChatUseCases(new MemoryChatDataSource());
      const { result } = renderHook(() => useLocalHelpViewModel(useCases));

      act(() => {
        result.current[1].submit("Como criar uma tarefa?");
      });

      expect(result.current[0].started).toBe(true);
      expect(result.current[0].current?.question).toBe("Como criar uma tarefa?");

      act(() => {
        jest.advanceTimersByTime(3000);
      });

      expect(result.current[0].current).toBeUndefined();
      expect(result.current[0].history).toHaveLength(1);
      expect(result.current[0].history[0].reply.text).toContain("Agenda");
    } finally {
      jest.useRealTimers();
    }
  });
});
