import type {
  AiConfigResult,
  OmniToolRunInput,
  OmniToolRunResult,
  SendChatMessageInput,
  SendChatMessageResult,
} from "./ChatTypes";

/**
 * Contrato da fonte de dados da feature Chat IA.
 */
export interface IChatDataSource {
  getAiConfig(signal?: AbortSignal): Promise<AiConfigResult | null>;
  sendMessage(input: SendChatMessageInput): Promise<SendChatMessageResult>;
  getMemory(): Promise<string>;
  saveMemory(email: string, memory: string): Promise<string>;
  runOmniTool(input: OmniToolRunInput): Promise<OmniToolRunResult>;
}
