import { ValidationError } from "@/shared/model/errors/DomainErrors";
import type {
  AiConfigResult,
  ChatModelOption,
  OmniTool,
  OmniToolRunInput,
  OmniToolRunResult,
  SendChatMessageInput,
  SendChatMessageResult,
} from "../model/ChatTypes";
import type { IChatDataSource } from "../model/IChatDataSource";

export interface MemoryChatDataSourceOptions {
  models?: ChatModelOption[];
  initialMemory?: string;
  omniTools?: OmniTool[];
  replyHandler?: (input: SendChatMessageInput) => SendChatMessageResult | Promise<SendChatMessageResult>;
}

/**
 * Implementação em memória do DataSource de Chat IA para testes isolados e modo offline.
 */
export class MemoryChatDataSource implements IChatDataSource {
  private readonly models: ChatModelOption[];
  private memory: string;
  private readonly omniTools: OmniTool[];
  private readonly replyHandler?: MemoryChatDataSourceOptions["replyHandler"];

  constructor(options: MemoryChatDataSourceOptions = {}) {
    this.models = options.models ?? [
      { id: "memory-default", label: "Caderno (Memória)", modelId: "memory/caderno" },
    ];
    this.memory = options.initialMemory ?? "";
    this.omniTools = options.omniTools ?? [];
    this.replyHandler = options.replyHandler;
  }

  async getAiConfig(): Promise<AiConfigResult | null> {
    return { models: this.models.map((m) => ({ ...m })) };
  }

  async sendMessage(input: SendChatMessageInput): Promise<SendChatMessageResult> {
    if (this.replyHandler) {
      return this.replyHandler(input);
    }
    if (input.figure) {
      return {
        local: true,
        content: "Sem provedor configurado no modo em memória.",
      };
    }
    return {
      content: `Resposta simulada para: ${input.content}`,
      remaining: 59,
    };
  }

  async getMemory(): Promise<string> {
    return this.memory;
  }

  async saveMemory(_email: string, memory: string): Promise<string> {
    this.memory = memory.trim();
    return this.memory;
  }

  async runOmniTool(input: OmniToolRunInput): Promise<OmniToolRunResult> {
    if (!input.token.trim()) {
      throw new ValidationError("Informe a chave MCP do OmniRoute.");
    }
    if (!input.tool) {
      return { tools: this.omniTools.map((t) => ({ ...t })) };
    }
    return {
      output: JSON.stringify({ tool: input.tool, args: input.args ?? {} }),
      failed: false,
    };
  }
}
