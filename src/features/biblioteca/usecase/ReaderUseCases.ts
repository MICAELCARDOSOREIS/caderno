import { DataSourceError } from "@/shared/model/errors/DomainErrors";
import type { LibraryItem } from "@/shared/types/domain";
import type { ILibraryDataSource } from "../model/ILibraryDataSource";
import type { AiConfigPayload, ReaderOutlineItem } from "../model/libraryTypes";
import {
  blocksOf,
  docxText,
  extractOutline,
  pdfDocument,
  readerLabel,
} from "./libraryCatalog";

export type LoadedPdfDocument = Awaited<ReturnType<typeof pdfDocument>>;

export interface IReaderUseCases {
  loadContent(item: LibraryItem, signal?: AbortSignal): Promise<LoadedPdfDocument | string>;
  getAiConfig(signal?: AbortSignal): Promise<AiConfigPayload | null>;
  runAiInstruction(params: {
    title: string;
    content: string;
    selectedText: string;
    instruction: string;
    model: string;
    signal?: AbortSignal;
  }): Promise<string>;
  extractOutline(draft: string): ReaderOutlineItem[];
  parseBlocks(text: string): string[];
}

export class ReaderUseCases implements IReaderUseCases {
  constructor(private readonly dataSource: ILibraryDataSource) {}

  async loadContent(item: LibraryItem, signal?: AbortSignal): Promise<LoadedPdfDocument | string> {
    if (!item.fileId || readerLabel(item) !== "Ler PDF") {
      if (!item.fileId || (item.content !== undefined && !item.truncated)) {
        return item.content ?? "";
      }
      if (/\.docx$/i.test(item.fileName || "")) {
        const buffer = await this.dataSource.fetchFileArrayBuffer(item.fileId, signal);
        return docxText(buffer);
      }
      return this.dataSource.fetchFileText(item.fileId, signal);
    }

    const buffer = await this.dataSource.fetchFileArrayBuffer(item.fileId, signal);
    return pdfDocument(buffer);
  }

  async getAiConfig(signal?: AbortSignal): Promise<AiConfigPayload | null> {
    return this.dataSource.getAiConfig(signal);
  }

  async runAiInstruction(params: {
    title: string;
    content: string;
    selectedText: string;
    instruction: string;
    model: string;
    signal?: AbortSignal;
  }): Promise<string> {
    const hasSelection = params.selectedText.trim().length > 0;
    const targetText = (hasSelection ? params.selectedText : params.content).slice(0, 18000);
    const scopeLabel = hasSelection ? "Trecho selecionado" : "Conteúdo do documento";
    const fullPrompt = [
      `Documento: "${params.title || "Sem título"}"`,
      `Instrução do editor: ${params.instruction.trim()}`,
      "Responda diretamente com o texto solicitado em Markdown limpo, sem introduções ou explicações fora do conteúdo.",
      `${scopeLabel}:\n${targetText || "(vazio)"}`,
    ].join("\n\n");

    const data = await this.dataSource.askAi(
      [{ role: "user", content: fullPrompt }],
      { model: params.model, signal: params.signal },
    );

    const result = data.content?.trim();
    if (!result) {
      throw new DataSourceError("A IA não retornou conteúdo.");
    }
    return result;
  }

  extractOutline(draft: string): ReaderOutlineItem[] {
    return extractOutline(draft);
  }

  parseBlocks(text: string): string[] {
    return blocksOf(text);
  }
}
