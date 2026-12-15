import type {
  AiConfigPayload,
  ChatAiMessage,
  ChatAiResponse,
  LibraryFileUsage,
} from "./libraryTypes";

export interface AskAiOptions {
  model: string;
  signal?: AbortSignal;
}

/**
 * Contrato da fonte de dados remota/local para operações de arquivos e IA da Biblioteca.
 * Toda tradução de erro HTTP/rede para `DomainError` ocorre na camada `infra/`.
 */
export interface ILibraryDataSource {
  getFileUsage(signal?: AbortSignal): Promise<LibraryFileUsage>;
  uploadFile(file: File, accountEmail: string): Promise<{ id: string }>;
  fetchFileArrayBuffer(fileId: string, signal?: AbortSignal): Promise<ArrayBuffer>;
  fetchFileText(fileId: string, signal?: AbortSignal): Promise<string>;
  getAiConfig(signal?: AbortSignal): Promise<AiConfigPayload | null>;
  askAi(messages: ChatAiMessage[], options: AskAiOptions): Promise<ChatAiResponse>;
}
