import { sharedContainer } from "@/shared/di/container";
import { HttpLibraryDataSource } from "../infra/HttpLibraryDataSource";
import { MemoryLibraryDataSource } from "../infra/MemoryLibraryDataSource";
import type { ILibraryDataSource } from "../model/ILibraryDataSource";
import { BoardUseCases, type IBoardUseCases } from "../usecase/BoardUseCases";
import { LibraryUseCases, type ILibraryUseCases } from "../usecase/LibraryUseCases";
import { ReaderUseCases, type IReaderUseCases } from "../usecase/ReaderUseCases";

function createLibraryDataSource(): ILibraryDataSource {
  if (sharedContainer.mode === "memory") {
    return new MemoryLibraryDataSource();
  }
  return new HttpLibraryDataSource(sharedContainer.httpClient);
}

const libraryDataSource: ILibraryDataSource = createLibraryDataSource();

export const libraryUseCases: ILibraryUseCases = new LibraryUseCases(libraryDataSource);
export const boardUseCases: IBoardUseCases = new BoardUseCases(libraryDataSource);
export const readerUseCases: IReaderUseCases = new ReaderUseCases(libraryDataSource);
