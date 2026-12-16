import { backupSchema } from "../backup";

const backup = {
  version: 1, tasks: [], conversations: [], ideas: [], goals: [], habits: [], spaces: [],
  focus: { priorityTitle: "Estudo", priorityDescription: "", durationMinutes: 25, goalId: "meta",
    sessions: [{ id: "s", date: "2026-12-13", minutes: 25, label: "Ler", goalId: "meta" }] },
  library: [{ id: "l", title: "Texto", subtitle: "", type: "Documento", addedLabel: "Hoje",
    boardId: "documento", position: { x: -201, y: 45.5 }, sticky: true,
    reviews: [{id:"c", question:"Qual?", answer:"Este", due:"2027-01-02", step:2}],
    versions: [{ savedAt: 123, title: "Anterior", content: "Rascunho" }], bookmarks: [1, 2],
    stickyNotes: [{ id: "n", text: "Ler", createdAt: "Hoje", color: "focus", x: 12, y: 48 }] }],
};

describe("Importação do backup", () => {
  it("preserva o documento A4 do quadro e rejeita uma lista vazia de páginas", () => {
    const boardDocument = { title: "Aula", pages: ["Uma", "Duas"], width: 480, x: 15, y: 20 };
    const data = { ...backup, library: [{ ...backup.library[0], boardDocument }] };
    expect(backupSchema.parse(data).library[0].boardDocument).toEqual(boardDocument);
    boardDocument.pages = [];
    expect(backupSchema.safeParse(data).success).toBe(false);
  });
  it("mantém as páginas do diário e rejeita datas inválidas", () => {
    const entry = { title: "Viagem", text: "Dia de sol" };
    const diary = { "2026-12-01": entry };
    expect(backupSchema.parse({ ...backup, diary }).diary).toEqual(diary);
    expect(backupSchema.safeParse({ ...backup, diary: { "2026-02-30": entry } }).success).toBe(false);
  });
  it("preserva diários separados e impede identificadores duplicados", () => {
    const book = { id: crypto.randomUUID(), name:"Viagem", entries:{"2026-12-01":{title:"Chegada", text:"Lisboa"}} };
    expect(backupSchema.parse({...backup, journals:[book]}).journals).toEqual([book]);
    expect(backupSchema.safeParse({...backup, journals:[book,book]}).success).toBe(false);
  });
  it("mantém textos do diário fora do resumo enviado à IA", async () => {
    const { contextSummary } = await import("@/shared/server/assistant-context");
    const parsed = backupSchema.parse(backup);
    const summary = contextSummary({
      ...parsed,
      user: { name: "Teste", email: "t@example.com", authenticated: true },
      diary: { "2026-12-14": { title: "Segredo", text: "Texto íntimo confidencial" } },
      journals: [{ id: crypto.randomUUID(), name: "Privado", entries: { "2026-12-14": { title: "Outro", text: "Diário secreto" } } }],
    }, true);
    expect(summary).not.toContain("Segredo");
    expect(summary).not.toContain("confidencial");
    expect(summary).not.toContain("Diário secreto");
  });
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
