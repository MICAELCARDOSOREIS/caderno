import { fireEvent, render, screen } from "@testing-library/react";
import { CadernoProvider } from "@/shared/lib/caderno-store";
import { INITIAL_CADERNO_STATE } from "@/shared/lib/seed";
import { Reviews, SaveCards } from "../view/Reviews";
import { grade } from "../usecase/libraryCatalog";

it("salva pares únicos e aplica autoavaliação ao questionário", () => {
  render(<CadernoProvider><SaveCards item={INITIAL_CADERNO_STATE.library[0]} text={"Título\nCor? | Verde\nCor? | Verde"}/><Reviews /></CadernoProvider>);
  fireEvent.click(screen.getByText(/Salvar para revisão/));
  fireEvent.click(screen.getByText("Revisões (1)"));
  expect(screen.queryByText("Verde")).toBeNull();
  fireEvent.click(screen.getByText("Conferir resposta"));
  expect(screen.getByText("Verde")).toBeVisible();
  fireEvent.click(screen.getByText("Acertei"));
  expect(screen.getByText(/Revisão em dia/)).toBeVisible();
});
it("espaça acertos e reinicia após erro na virada do ano", () => {
  const card = {id:"a", question:"Q",answer:"A",due:"2026-12-31",step:2};
  expect(grade(card,true,card.due)).toMatchObject({due:"2027-01-07",step:3});
  expect(grade(card,false,card.due)).toMatchObject({due:"2027-01-01",step:0});
});
