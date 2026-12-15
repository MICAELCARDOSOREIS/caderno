import type { LibraryItem } from "@/shared/types/domain";

export function purgeableLibraryItemIds(items: readonly LibraryItem[]) {
  const trashedRootIds = new Set(
    items.filter(item => item.trashed && !item.boardId).map(item => item.id),
  );
  return new Set(
    items
      .filter(item => item.trashed || (item.boardId && trashedRootIds.has(item.boardId)))
      .map(item => item.id),
  );
}

export function purgeableLibraryFileIds(items: readonly LibraryItem[]) {
  const purgeableItems = purgeableLibraryItemIds(items);
  const retainedFileIds = new Set(
    items.filter(item => !purgeableItems.has(item.id)).flatMap(item => item.fileId ? [item.fileId] : []),
  );
  return new Set(
    items.flatMap(item =>
      purgeableItems.has(item.id) && item.fileId && !retainedFileIds.has(item.fileId) ? [item.fileId] : [],
    ),
  );
}
