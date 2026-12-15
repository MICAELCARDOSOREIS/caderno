import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { CadernoProvider, useCaderno } from "@/shared/lib/caderno-store";
import { useBoardHistory } from "../viewmodel/useBoardHistory";
import { boardHistoryStorageKey, readBoardHistory } from "../usecase/boardHistoryStorage";

function HistoryProbe() {
  const { state, updateLibraryItem } = useCaderno();
  const history = useBoardHistory("lib-2");
  const board = state.library.find(item => item.id === "lib-2");

  return (
    <>
      <button onClick={() => updateLibraryItem("lib-2", { position: { x: 50, y: 60 } })}>Mover item</button>
      <button disabled={!history.canUndo} onClick={() => history.restore("undo")}>Desfazer</button>
      <output data-testid="position">{board?.position ? `${board.position.x},${board.position.y}` : "none"}</output>
    </>
  );
}

it("mantém o histórico por quadro após recarregar e restaura campos originalmente ausentes", async () => {
  window.localStorage.clear();
  const key = boardHistoryStorageKey("marina@caderno.app", "lib-2");
  const firstView = render(<CadernoProvider><HistoryProbe /></CadernoProvider>);
  fireEvent.click(screen.getByRole("button", { name: "Mover item" }));
  await waitFor(() => expect(screen.getByRole("button", { name: "Desfazer" })).toBeEnabled());

  const saved = readBoardHistory(window.localStorage, key, "lib-2").history;
  expect(saved.undo).toHaveLength(1);
  expect(saved.undo[0].patches[0].before).toHaveProperty("position", undefined);

  firstView.unmount();
  render(<CadernoProvider><HistoryProbe /></CadernoProvider>);
  expect(screen.getByRole("button", { name: "Desfazer" })).toBeEnabled();
  fireEvent.click(screen.getByRole("button", { name: "Desfazer" }));
  await waitFor(() => expect(screen.getByTestId("position")).toHaveTextContent("none"));
});
