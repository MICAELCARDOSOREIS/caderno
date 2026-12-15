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

  it("filtra mensagens vazias do histórico, bloqueia envio concorrente, cancela via cancelPending e restaura contexto em erro", async () => {
    let rejectOrResolve!: (value: { content: string }) => void;
    const receivedInputs: Array<{ history: Array<{ role: string; content: string }>; content: string; signal?: AbortSignal }> = [];
    let shouldFail = false;

    const dataSource = new MemoryChatDataSource({
      models: [{ id: "m1", label: "Modelo Teste", modelId: "vendor/m1" }],
      replyHandler: async (input) => {
        receivedInputs.push({
          history: input.history,
          content: input.content,
          signal: input.signal,
        });
        if (shouldFail) {
          throw new DataSourceError("Erro simulado");
        }
        return await new Promise<{ content: string }>((resolve, reject) => {
          rejectOrResolve = resolve;
          input.signal?.addEventListener("abort", () => {
            reject(Object.assign(new Error("Aborted"), { name: "AbortError" }));
          });
        });
      },
    });
    const useCases = new ChatUseCases(dataSource);

    const { result } = renderHook(() => useChatViewModel(useCases), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current[0].remoteModel).toBe("custom:m1");
    });

    // Ativa /estudo para verificar abertura automática da busca Crossref
    act(() => {
      result.current[1].applySlashCommand("/estudo", "O que os estudos recentes mostram sobre ");
    });
    expect(result.current[0].research).toBe("");

    act(() => {
      result.current[1].setResearch(null);
      result.current[1].createNewConversation();
      result.current[1].setDraft("Primeira pergunta");
      result.current[1].setLinkDraft("https://exemplo.com/nota");
    });
    act(() => {
      result.current[1].addLink();
    });

    // Inicia envio pendente
    let firstSend!: Promise<void>;
    act(() => {
      firstSend = result.current[1].sendMessage();
    });

    expect(result.current[0].pending).toBe(true);

    // Tentativa concorrente na mesma conversa deve ser ignorada
    act(() => {
      result.current[1].setDraft("Segunda pergunta concorrente");
    });
    await act(async () => {
      await result.current[1].sendMessage();
    });
    expect(receivedInputs).toHaveLength(1);

    // Cancela a geração atual sem adicionar mensagem de erro; preserva o rascunho atual e restaura anexos
    act(() => {
      result.current[1].cancelPending();
    });
    await act(async () => {
      await firstSend;
    });

    expect(result.current[0].pending).toBe(false);
    expect(result.current[0].draft).toBe("Segunda pergunta concorrente");
    expect(result.current[0].attachments).toHaveLength(1);
    expect(
      result.current[0].activeConversation?.messages.filter((m) => m.sender === "assistant"),
    ).toHaveLength(0);

    // Novo envio com erro deve restaurar draft e anexos quando o campo ficou vazio durante o envio
    shouldFail = true;
    act(() => {
      result.current[1].setDraft("Primeira pergunta");
    });
    await act(async () => {
      await result.current[1].sendMessage();
    });
    expect(result.current[0].draft).toBe("Primeira pergunta");
    expect(result.current[0].attachments).toHaveLength(1);

    // Envio bem-sucedido e regeneração
    shouldFail = false;
    act(() => {
      for (const att of result.current[0].attachments) {
        result.current[1].removeAttachment(att.id);
      }
      result.current[1].setDraft("Pergunta válida");
    });
    let validSend!: Promise<void>;
    act(() => {
      validSend = result.current[1].sendMessage();
    });
    rejectOrResolve({ content: "Resposta inicial" });
    await act(async () => {
      await validSend;
    });

    expect(receivedInputs.at(-1)?.history.every((m) => m.content.trim().length > 0)).toBe(true);

    let regenSend!: Promise<void>;
    act(() => {
      regenSend = result.current[1].regenerateLastReply();
    });
    rejectOrResolve({ content: "Resposta regenerada" });
    await act(async () => {
      await regenSend;
    });

    expect(result.current[0].activeConversation?.messages.at(-1)?.content).toBe(
      "Resposta regenerada",
    );
  });

  it("suporta streamingText, texto colado longo, salvar como ideia/espaço, renomear conversa e editar mensagem", async () => {
    const receivedModes: Array<string | undefined> = [];
    const dataSource = new MemoryChatDataSource({
      models: [{ id: "m1", label: "Modelo Teste", modelId: "vendor/m1" }],
      replyHandler: async (input) => {
        receivedModes.push(input.mode);
        input.onStreamDelta?.("Parcial...");
        return {
          content: `Final para: ${input.content}`,
          remaining: 55,
        };
      },
    });
    const useCases = new ChatUseCases(dataSource);

    const { result } = renderHook(
      () => {
        const vm = useChatViewModel(useCases);
        return vm;
      },
      { wrapper: createWrapper() },
    );

    await waitFor(() => {
      expect(result.current[0].remoteModel).toBe("custom:m1");
    });

    act(() => {
      result.current[1].createNewConversation();
    });
    const convId = result.current[0].activeConversation!.id;
    const secondConvId = result.current[0].filteredConversations.at(-1)!.id;

    act(() => {
      result.current[1].renameConversation(convId, "Estudo de Arquitetura");
      result.current[1].setConversationMode("revisor");
      result.current[1].togglePinConversation(secondConvId);
      result.current[1].addPastedText("A".repeat(1600));
      result.current[1].setDraft("Resumir texto");
    });

    expect(result.current[0].activeConversation?.title).toBe("Estudo de Arquitetura");
    expect(result.current[0].conversationMode).toBe("revisor");
    expect(result.current[0].filteredConversations[0]?.id).toBe(secondConvId);
    expect(result.current[0].attachments[0]?.label).toContain("Texto colado (1600 caracteres)");

    await act(async () => {
      await result.current[1].sendMessage();
    });

    expect(receivedModes.at(-1)).toBe("revisor");
    expect(result.current[0].streamingText).toBe("");
    const userMsg = result.current[0].activeConversation!.messages[0];
    expect(userMsg.content).toContain("[Texto colado]");

    act(() => {
      result.current[1].saveReplyAsIdea("Ideia brilhante\nDetalhes extras");
      result.current[1].saveConversationToLibrary();
    });
    const spaceId = result.current[0].spaces[0]?.id;
    if (spaceId) {
      act(() => {
        result.current[1].saveReplyAsSpaceNote("Nota de estudo", spaceId);
      });
    }

    await act(async () => {
      await result.current[1].editAndResendMessage(convId, userMsg.id, "Pergunta editada");
    });

    expect(result.current[0].activeConversation?.messages).toHaveLength(2);
    expect(result.current[0].activeConversation?.messages[0]?.content).toBe("Pergunta editada");
    expect(result.current[0].activeConversation?.messages[1]?.content).toBe(
      "Final para: Pergunta editada",
    );
  });

  it("anexa imagem, gera título automático e resume a conversa", async () => {
    const receivedImages: Array<string[] | undefined> = [];
    const dataSource = new MemoryChatDataSource({
      models: [{ id: "m1", label: "Modelo Teste", modelId: "vendor/m1" }],
      replyHandler: async (input) => {
        receivedImages.push(input.images);
        return { content: `Ok: ${input.content}` };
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
    });

    const pngBytes = new Uint8Array([137, 80, 78, 71]);
    const file = new File([pngBytes], "captura.png", { type: "image/png" });
    Object.defineProperty(file, "arrayBuffer", {
      value: async () => pngBytes.buffer,
    });
    await act(async () => {
      await result.current[1].addFiles({
        0: file,
        length: 1,
        item: (i: number) => (i === 0 ? file : null),
      } as unknown as FileList);
    });

    expect(result.current[0].attachments[0]?.kind).toBe("image");

    await act(async () => {
      await result.current[1].sendMessage("O que há nesta captura?");
    });

    expect(receivedImages[0]?.[0]).toMatch(/^data:image\/png;base64,/);
    expect(result.current[0].activeConversation?.messages[0]?.images).toHaveLength(1);

    act(() => {
      result.current[1].autoTitleConversation();
    });
    expect(result.current[0].activeConversation?.title).toBe("O que há nesta captura?");

    await act(async () => {
      await result.current[1].summarizeConversation();
    });
    expect(result.current[0].activeConversation?.messages.at(-1)?.content).toContain(
      "Resuma os pontos principais",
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
