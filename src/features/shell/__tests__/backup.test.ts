import { describe, expect, it } from "vitest";
import { backupSchema } from "../backup";

const backup = {
  version: 1, tasks: [], conversations: [], ideas: [], goals: [], habits: [], spaces: [],
  focus: { priorityTitle: "Estudo", priorityDescription: "", durationMinutes: 25, goalId: "meta",
    sessions: [{ id: "s", date: "2026-12-13", minutes: 25, label: "Ler", goalId: "meta" }] },
  library: [{ id: "l", title: "Texto", subtitle: "", type: "Documento", addedLabel: "Hoje",
    reviews: [{id:"c", question:"Qual?", answer:"Este", due:"2027-01-02", step:2}],
    versions: [{ savedAt: 123, title: "Anterior", content: "Rascunho" }], bookmarks: [1, 2],
    stickyNotes: [{ id: "n", text: "Ler", createdAt: "Hoje", color: "focus", x: 12, y: 48 }] }],
};

describe("Importação do backup", () => {
  it("preserva sessões, vínculo com meta, versões, marcadores e notas sem trocar a identidade", () => {
    expect(backupSchema.parse({ ...backup, user: { authenticated: true } })).toEqual(backup);
  });
  it.each([{ version: 2 }, { tasks: [null] }, { conversations: [{}] },
    { library: [{ ...backup.library[0], url: "javascript:alert(1)" }] },
    { library: [{ ...backup.library[0], bookmarks: [-1] }] },
  ])("rejeita dados incompatíveis antes da restauração (%#)", patch => {
    expect(backupSchema.safeParse({ ...backup, ...patch }).success).toBe(false);
  });
});
