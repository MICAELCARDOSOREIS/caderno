import { effectiveModel } from "@/shared/lib/chat-models";
import { ValidationError } from "@/shared/model/errors/DomainErrors";
import type { StickerStyle } from "@/shared/types/diary";
import type { ChatConversation } from "@/shared/types/domain";
import type {
  ChatAttachment,
  LocalHelpReply,
  OmniTool,
  SendChatMessageInput,
  SendChatMessageResult,
  SlidesDeck,
} from "../model/ChatTypes";
import type { IChatDataSource } from "../model/IChatDataSource";
import { parseContentToSlides } from "./exportArtifacts";
import { isFigureRequest, variationCommandFor } from "./figureIntent";
import { supportReply, type Reply } from "./generateAssistantReply";
import type {
  ChatFallbackReply,
  IChatUseCases,
  LoadedAiConfig,
} from "./IChatUseCases";

/**
 * Regras de negócio e orquestração da feature Chat IA.
 */
export class ChatUseCases implements IChatUseCases {
  constructor(private readonly dataSource: IChatDataSource) {}

  async loadAiConfig(
    authenticated: boolean,
    savedModelKey: string,
    signal?: AbortSignal,
  ): Promise<LoadedAiConfig | null> {
    if (!authenticated) {
      return null;
    }
    const config = await this.dataSource.getAiConfig(signal);
    if (!config || !Array.isArray(config.models)) {
      return null;
    }
    return {
      models: config.models,
      effectiveModel: effectiveModel(savedModelKey, config),
    };
  }

  isFigureMessage(
    rawText: string,
    research: string | null,
    styleOverride?: StickerStyle,
  ): boolean {
    if (research?.trim()) {
      return false;
    }
    return Boolean(styleOverride) || isFigureRequest(rawText);
  }

  buildVariationCommand(label: string, style: StickerStyle): string {
    return variationCommandFor(label, style);
  }

  prepareOutgoingContent(
    rawText: string,
    attachments: ChatAttachment[],
  ): string {
    const attachmentBlock = attachments.map((a) => a.content).join("\n");
    return [rawText.trim(), attachmentBlock]
      .filter(Boolean)
      .join("\n\n")
      .slice(0, 2000);
  }

  async sendMessage(input: SendChatMessageInput): Promise<SendChatMessageResult> {
    if (!input.model.trim()) {
      throw new ValidationError("Escolha um modelo de IA antes de enviar.");
    }
    if (!input.content.trim()) {
      throw new ValidationError("Escreva uma mensagem antes de enviar.");
    }
    if (input.research !== undefined && input.research.trim().length < 3) {
      throw new ValidationError(
        "Informe ao menos 3 caracteres para buscar estudos na Crossref.",
      );
    }
    return this.dataSource.sendMessage(input);
  }

  resolveFallbackMessage(figure: boolean, content: string): ChatFallbackReply {
    if (figure) {
      const art = /gato|café/i.test(content)
        ? 2
        : /polvo|livro/i.test(content)
          ? 1
          : /noite|lua|montanha/i.test(content)
            ? 3
            : 0;
      return {
        art,
        content:
          "Sem provedor de IA configurado, escolhi uma figurinha da coleção retrô. Configure sua API em Configurações → API e chaves para gerar novas figurinhas.",
      };
    }
    return {
      content:
        "IA indisponível. Confira o provedor em Configurações. Para dúvidas sobre o Caderno, abra Ajuda local no seletor de modelos.",
    };
  }

  filterConversations(
    conversations: ChatConversation[],
    searchQuery: string,
  ): ChatConversation[] {
    const query = searchQuery.trim().toLowerCase();
    const list = !query
      ? conversations
      : conversations.filter(
          (conv) =>
            conv.title.toLowerCase().includes(query) ||
            conv.messages.some((m) => m.content.toLowerCase().includes(query)),
        );
    const pinned = list.filter((c) => c.pinned);
    const unpinned = list.filter((c) => !c.pinned);
    return [...pinned, ...unpinned];
  }

  buildMarkdownTranscript(conversation: ChatConversation): string {
    return (
      [
        `# ${conversation.title}`,
        "",
        ...conversation.messages.map(
          (m) =>
            `**${m.sender === "user" ? "Você" : "Caderno IA"} (${m.timestamp}):**\n${m.content}`,
        ),
      ].join("\n\n") + "\n"
    );
  }

  buildSlidesDeck(title: string | undefined, content: string): SlidesDeck {
    const resolvedTitle =
      title && title !== "Nova conversa" ? title : "Apresentação";
    return {
      title: resolvedTitle,
      slides: parseContentToSlides(resolvedTitle, content),
    };
  }

  buildSlidesMarkdown(deck: SlidesDeck): string {
    return deck.slides
      .map(
        (slide) =>
          `## ${slide.title}\n${slide.bullets.map((b) => `- ${b}`).join("\n")}`,
      )
      .join("\n\n");
  }

  replyLocalHelp(prompt: string, previous?: LocalHelpReply): LocalHelpReply {
    return supportReply(prompt, previous as Reply | undefined);
  }

  async loadMemory(): Promise<string> {
    return this.dataSource.getMemory();
  }

  async saveMemory(email: string, memory: string): Promise<string> {
    if (memory.length > 1500) {
      throw new ValidationError(
        "A memória pode ter no máximo 1500 caracteres.",
      );
    }
    return this.dataSource.saveMemory(email, memory);
  }

  private parseToolArgs(rawArgs: string): Record<string, unknown> {
    try {
      const parsed = JSON.parse(rawArgs) as unknown;
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new ValidationError("Revise o JSON dos argumentos.");
      }
      return parsed as Record<string, unknown>;
    } catch (error) {
      if (error instanceof ValidationError) {
        throw error;
      }
      throw new ValidationError("Revise o JSON dos argumentos.");
    }
  }

  async listOmniTools(token: string): Promise<OmniTool[]> {
    const trimmed = token.trim();
    if (!trimmed) {
      throw new ValidationError("Informe a chave MCP do OmniRoute.");
    }
    const result = await this.dataSource.runOmniTool({
      token: trimmed,
      args: {},
    });
    return result.tools ?? [];
  }

  async executeOmniTool(
    token: string,
    tool: string,
    rawArgs: string,
  ): Promise<{ output: string; failed: boolean }> {
    const trimmed = token.trim();
    if (!trimmed) {
      throw new ValidationError("Informe a chave MCP do OmniRoute.");
    }
    if (!tool.trim()) {
      throw new ValidationError("Escolha uma ferramenta para executar.");
    }
    const parsedArgs = this.parseToolArgs(rawArgs);
    const result = await this.dataSource.runOmniTool({
      token: trimmed,
      tool,
      args: parsedArgs,
    });
    return {
      output: result.output ?? "",
      failed: Boolean(result.failed),
    };
  }
}
