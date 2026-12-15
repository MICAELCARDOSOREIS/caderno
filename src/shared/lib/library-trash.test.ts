import { purgeableLibraryFileIds, purgeableLibraryItemIds } from "./library-trash";

const fileA = "a".repeat(64);
const fileB = "b".repeat(64);

it("inclui os filhos de um quadro na lixeira, mas preserva anexos ainda usados", () => {
  const items = [
    { id: "board", title: "Quadro", type: "Documento" as const, subtitle: "", addedLabel: "", trashed: true, fileId: fileA },
    { id: "child", title: "Filho", type: "Documento" as const, subtitle: "", addedLabel: "", boardId: "board", fileId: fileB },
    { id: "active", title: "Ativo", type: "Documento" as const, subtitle: "", addedLabel: "", fileId: fileA },
  ];

  expect([...purgeableLibraryItemIds(items)]).toEqual(["board", "child"]);
  expect([...purgeableLibraryFileIds(items)]).toEqual([fileB]);
});

it("permite limpar individualmente um item filho na lixeira", () => {
  const items = [
    { id: "board", title: "Quadro", type: "Documento" as const, subtitle: "", addedLabel: "" },
    { id: "child", title: "Filho", type: "Documento" as const, subtitle: "", addedLabel: "", boardId: "board", trashed: true, fileId: fileB },
  ];

  expect([...purgeableLibraryItemIds(items)]).toEqual(["child"]);
  expect([...purgeableLibraryFileIds(items)]).toEqual([fileB]);
});
