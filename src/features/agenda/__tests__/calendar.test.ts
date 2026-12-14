import { afterEach, expect, it, vi } from "vitest";
import { localTime, sendTask } from "../calendar";

const task = { id: "1", title: "Leitura", date: "2026-12-13", time: "09:30", category: "personal" as const, completed: false, subtitle: "Privado" };
afterEach(() => vi.unstubAllGlobals());
it("revalida o horário em todas as páginas e bloqueia um conflito", async () => {
  const remote = vi.fn().mockResolvedValueOnce(Response.json({ nextPageToken: "mais" }))
    .mockResolvedValueOnce(Response.json({ items: [{ id: "1", start: { dateTime: "2026-12-13T12:00Z" }, end: { dateTime: "2026-12-13T12:40Z" } }] }));
  vi.stubGlobal("fetch", remote);
  await expect(sendTask("teste", task)).rejects.toThrow(/ocupado/);
  expect(remote).toHaveBeenCalledTimes(2);
});
it("envia apenas título e horários, em São Paulo", async () => {
  const remote = vi.fn().mockResolvedValueOnce(Response.json({ items: [] })).mockResolvedValueOnce(Response.json({}));
  vi.stubGlobal("fetch", remote);
  await sendTask("teste",task);
  const body = JSON.parse(remote.mock.calls[1][1].body);
  expect(Object.keys(body)).toEqual(["summary","start","end"]);
  expect(localTime(body.start.dateTime)).toBe("09:30");
  expect(localTime(body.end.dateTime)).toBe("10:00");
});
