import { MAP_NODE_MIN_HEIGHT, MAP_NODE_WIDTH, getMapBounds, nextConceptPosition, routeMapEdge, toggleMapCards } from "../usecase/mapGeometry";
import { newDiagram } from "@/shared/lib/studio";

describe("mapGeometry", () => {
  it("roteia verticalmente de baixo para cima ou cima para baixo sem cruzar os lados", () => {
    const top = { x: 40, y: 40, w: MAP_NODE_WIDTH, h: MAP_NODE_MIN_HEIGHT };
    const bottom = { x: 70, y: 310, w: MAP_NODE_WIDTH, h: MAP_NODE_MIN_HEIGHT };
    const edge = routeMapEdge(top, bottom, false);
    // Deve sair da borda inferior de top (y = 40 + h) e entrar na borda superior de bottom (y = 310)
    expect(edge.path).toContain(`M156 ${40 + MAP_NODE_MIN_HEIGHT}`);
    expect(edge.path).toContain(",186 310");
    // Ponta da seta chega exatamente em (186, 310) vindo de cima (y das abas < 310)
    const match = edge.arrow.match(/M([\d.-]+) ([\d.-]+) L186 310 L([\d.-]+) ([\d.-]+)/);
    expect(match).not.toBeNull();
    expect(Number(match![2])).toBeLessThan(310);
    expect(Number(match![4])).toBeLessThan(310);
  });

  it("separa curvas e rótulos em conexões bidirecionais horizontais para evitar sobreposição", () => {
    const left = { x: 100, y: 200, w: MAP_NODE_WIDTH, h: MAP_NODE_MIN_HEIGHT };
    const right = { x: 420, y: 180, w: MAP_NODE_WIDTH, h: MAP_NODE_MIN_HEIGHT };
    const forward = routeMapEdge(left, right, true);
    const reverse = routeMapEdge(right, left, true);

    expect(forward.path).not.toBe(reverse.path);
    expect(Math.abs(forward.labelY - reverse.labelY)).toBeGreaterThan(45);
    expect(forward.labelY).toBeLessThan(reverse.labelY);
  });

  it("separa curvas e rótulos em conexões bidirecionais verticais", () => {
    const top = { x: 100, y: 40, w: MAP_NODE_WIDTH, h: MAP_NODE_MIN_HEIGHT };
    const bottom = { x: 110, y: 300, w: MAP_NODE_WIDTH, h: MAP_NODE_MIN_HEIGHT };
    const down = routeMapEdge(top, bottom, true);
    const up = routeMapEdge(bottom, top, true);

    expect(down.path).not.toBe(up.path);
    expect(down.textAnchor).toBe("end");
    expect(up.textAnchor).toBe("start");
    expect(down.labelX).toBeLessThan(up.labelX);
  });

  it("calcula limites do mapa e posiciona novo conceito sem sobrepor existentes", () => {
    const diagram = newDiagram([
      { title: "A", items: [] },
      { title: "B", items: [] },
    ]);
    const next = nextConceptPosition(diagram, diagram.nodes[0]);
    expect(diagram.nodes.every(n => Math.abs(n.x - next.x) >= MAP_NODE_WIDTH + 24 || Math.abs(n.y - next.y) >= MAP_NODE_MIN_HEIGHT + 16)).toBe(true);

    const bounds = getMapBounds(diagram.nodes, { x: 50, y: 20 });
    expect(bounds.x).toBe(50 + diagram.nodes[0].x);
    expect(bounds.y).toBe(20 + diagram.nodes[0].y);
    expect(bounds.w).toBeGreaterThan(MAP_NODE_WIDTH);
  });
});

it("separa as explicações de cartões próximos ao alternar para círculos", () => {
  const map = newDiagram([{ title: "A", items: [] }, { title: "B", items: [] }]);
  const [first, second] = map.nodes;
  second.x = first.x;
  second.y = first.y + 100;
  const expanded = toggleMapCards({ ...map, cards: true });
  expect(expanded.nodes[1].y - expanded.nodes[0].y).toBeGreaterThanOrEqual(MAP_NODE_MIN_HEIGHT);
  expect(second.y).toBe(first.y + 100);
});
