import { sharedContainer } from "@/shared/di/container";
import { HttpChatDataSource } from "../infra/HttpChatDataSource";
import { MemoryChatDataSource } from "../infra/MemoryChatDataSource";
import type { IChatDataSource } from "../model/IChatDataSource";
import { ChatUseCases } from "../usecase/ChatUseCases";
import type { IChatUseCases } from "../usecase/IChatUseCases";

function createChatDataSource(): IChatDataSource {
  if (sharedContainer.mode === "memory") {
    return new MemoryChatDataSource();
  }
  return new HttpChatDataSource(sharedContainer.httpClient);
}

const chatDataSource: IChatDataSource = createChatDataSource();

/**
 * Instância única dos casos de uso do Chat IA composta pelo container da feature.
 */
export const chatUseCases: IChatUseCases = new ChatUseCases(chatDataSource);
