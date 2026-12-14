import { expect, it } from "vitest";
import { parseMindMap } from "./MindMapDiagram";

it("preserva os dois sentidos sem inverter a implementação", () => {
  const result = parseMindMap(`## Mapa mental: Catálogo
### View | ação | estado
- Mostra a tela.
### View Model | consulta | livros
- Controla o estado.
### Use Case | usa
- Organiza a consulta.
### Model | | implementa
- Define o contrato.
### Infra
- Consulta os dados.`);
  expect(result?.branches.map(b => [b.title,b.relation,b.reverse])).toEqual([
    ["View","ação","estado"],["View Model","consulta","livros"],["Use Case","usa",undefined],
    ["Model","","implementa"],["Infra",undefined,undefined],
  ]);
});
