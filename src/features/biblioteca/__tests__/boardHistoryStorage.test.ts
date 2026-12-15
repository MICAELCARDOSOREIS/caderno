import {
  boardHistoryStorageKey,
  readBoardHistory,
  writeBoardHistory,
} from "../usecase/boardHistoryStorage";

function storage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
  };
}

it("persiste e restaura undo/redo isolados pelo usuário e pelo quadro", () => {
  const local = storage();
  const key = boardHistoryStorageKey("micael@example.com", "board-1");
  const history = {
    undo: [{ patches: [{ id: "item-1", before: { position: { x: 0, y: 0 } }, after: { position: { x: 20, y: 10 } } }], links: [] }],
    redo: [],
  };

  expect(writeBoardHistory(local, key, "board-1", history)).toBe("");
  expect(readBoardHistory(local, key, "board-1").history).toStrictEqual(history);
  expect(readBoardHistory(local, key, "board-2").history).toEqual({ undo: [], redo: [] });
  expect(boardHistoryStorageKey("outro@example.com", "board-1")).not.toBe(key);
});

it("descarta dados locais malformados com uma mensagem explícita", () => {
  const local = storage();
  const key = boardHistoryStorageKey("micael@example.com", "board-1");
  local.setItem(key, "{");

  expect(readBoardHistory(local, key, "board-1")).toEqual({
    history: { undo: [], redo: [] },
    message: "Não foi possível ler o histórico local deste quadro.",
  });
});
