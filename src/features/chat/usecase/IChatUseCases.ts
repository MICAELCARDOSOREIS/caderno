import type { StickerStyle } from "@/shared/types/diary";
import type { ChatConversation } from "@/shared/types/domain";
import type {
  ChatAttachment,
  ChatModelOption,
  LocalHelpReply,
  OmniTool,
  SendChatMessageInput,
  SendChatMessageResult,
  SlidesDeck,
} from "../model/ChatTypes";

export interface LoadedAiConfig {
  models: ChatModelOption[];
  effectiveModel: string;
}

export interface ChatFallbackReply {
  content: string;
  art?: number;
}

/**
 * Contrato dos casos de uso da feature Chat IA.
 */
export interface IChatUseCases {
  loadAiConfig(
    authenticated: boolean,
    savedModelKey: string,
    signal?: AbortSignal,
  ): Promise<LoadedAiConfig | null>;

  isFigureMessage(
    rawText: string,
    research: string | null,
    styleOverride?: StickerStyle,
  ): boolean;

  buildVariationCommand(label: string, style: StickerStyle): string;

  prepareOutgoingContent(rawText: string, attachments: ChatAttachment[]): string;

  sendMessage(input: SendChatMessageInput): Promise<SendChatMessageResult>;

  resolveFallbackMessage(figure: boolean, content: string): ChatFallbackReply;

  filterConversations(
    conversations: ChatConversation[],
    searchQuery: string,
  ): ChatConversation[];

  buildMarkdownTranscript(conversation: ChatConversation): string;

  buildSlidesDeck(title: string | undefined, content: string): SlidesDeck;

  buildSlidesMarkdown(deck: SlidesDeck): string;

  replyLocalHelp(prompt: string, previous?: LocalHelpReply): LocalHelpReply;

  loadMemory(): Promise<string>;

  saveMemory(email: string, memory: string): Promise<string>;

  listOmniTools(token: string): Promise<OmniTool[]>;

  executeOmniTool(
    token: string,
    tool: string,
    rawArgs: string,
  ): Promise<{ output: string; failed: boolean }>;
}
