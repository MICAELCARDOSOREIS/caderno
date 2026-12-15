import { DataSourceError } from "@/shared/model/errors/DomainErrors";
import type { AskAiOptions, ILibraryDataSource } from "../model/ILibraryDataSource";
import type {
  AiConfigPayload,
  ChatAiMessage,
  ChatAiResponse,
  LibraryFileUsage,
} from "../model/libraryTypes";

export interface MemoryLibraryOptions {
  fileUsage?: LibraryFileUsage;
  aiConfig?: AiConfigPayload | null;
  aiReply?: string;
  files?: Record<string, string | ArrayBuffer>;
}

/**
 * Implementação em memória do DataSource da Biblioteca para testes isolados e modo offline.
 */
export class MemoryLibraryDataSource implements ILibraryDataSource {
  private fileUsage: LibraryFileUsage;
  private aiConfig: AiConfigPayload | null;
  private aiReply: string;
  private files = new Map<string, string | ArrayBuffer>();
  private sequence = 0;

  constructor(options: MemoryLibraryOptions = {}) {
    this.fileUsage = options.fileUsage ?? {
      usedBytes: 0,
      fileCount: 0,
      reclaimableBytes: 0,
      quotaBytes: 150 * 1024 ** 2,
    };
    this.aiConfig = options.aiConfig ?? { models: [] };
    this.aiReply = options.aiReply ?? "Resposta simulada em memória.";
    if (options.files) {
      for (const [id, data] of Object.entries(options.files)) {
        this.files.set(id, data);
      }
    }
  }

  async getFileUsage(): Promise<LibraryFileUsage> {
    return { ...this.fileUsage };
  }

  async uploadFile(file: File): Promise<{ id: string }> {
    this.sequence += 1;
    const id = `mem-${String(this.sequence).padStart(60, "0")}`;
    const text = await file.text();
    this.files.set(id, text);
    this.fileUsage = {
      ...this.fileUsage,
      fileCount: this.fileUsage.fileCount + 1,
      usedBytes: this.fileUsage.usedBytes + file.size,
    };
    return { id };
  }

  async fetchFileArrayBuffer(fileId: string): Promise<ArrayBuffer> {
    const content = this.files.get(fileId);
    if (content === undefined) {
      throw new DataSourceError("Arquivo não encontrado.", "FILE_NOT_FOUND", 404);
    }
    if (content instanceof ArrayBuffer) return content;
    return new TextEncoder().encode(content).buffer;
  }

  async fetchFileText(fileId: string): Promise<string> {
    const content = this.files.get(fileId);
    if (content === undefined) {
      throw new DataSourceError("Arquivo não encontrado.", "FILE_NOT_FOUND", 404);
    }
    if (typeof content === "string") return content;
    return new TextDecoder().decode(content);
  }

  async getAiConfig(): Promise<AiConfigPayload | null> {
    return this.aiConfig ? structuredClone(this.aiConfig) : null;
  }

  async askAi(_messages: ChatAiMessage[], options: AskAiOptions): Promise<ChatAiResponse> {
    if (options.signal?.aborted) {
      throw new DOMException("Aborted", "AbortError");
    }
    return { content: this.aiReply };
  }
}
