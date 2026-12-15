import { FetchHttpClient } from "@/shared/infra/http/httpClient";
import { stubGlobal, unstubAllGlobals } from "@/shared/lib/test-stubs";
import { HttpGoogleCalendarDataSource } from "../infra/HttpGoogleCalendarDataSource";
import { AgendaUseCases } from "../usecase/AgendaUseCases";

const task = {
  id: "1",
  title: "Leitura",
  date: "2026-12-13",
  time: "09:30",
  category: "personal" as const,
  completed: false,
  subtitle: "Privado",
};

function createHttpUseCases() {
  return new AgendaUseCases(
    new HttpGoogleCalendarDataSource(new FetchHttpClient()),
  );
}

afterEach(() => unstubAllGlobals());

it("revalida o horário em todas as páginas e bloqueia um conflito", async () => {
  const remote = jest
    .fn()
    .mockResolvedValueOnce(Response.json({ nextPageToken: "mais" }))
    .mockResolvedValueOnce(
      Response.json({
        items: [
          {
            id: "1",
            start: { dateTime: "2026-12-13T12:00Z" },
            end: { dateTime: "2026-12-13T12:40Z" },
          },
        ],
      }),
    );
  stubGlobal("fetch", remote);
  const useCases = createHttpUseCases();
  await expect(useCases.sendTaskToGoogle("teste", task)).rejects.toThrow(
    /ocupado/,
  );
  expect(remote).toHaveBeenCalledTimes(2);
});

it("envia apenas título e horários, em São Paulo", async () => {
  const remote = jest
    .fn()
    .mockResolvedValueOnce(Response.json({ items: [] }))
    .mockResolvedValueOnce(Response.json({}));
  stubGlobal("fetch", remote);
  const useCases = createHttpUseCases();
  await useCases.sendTaskToGoogle("teste", task);
  const body = JSON.parse(remote.mock.calls[1][1].body);
  expect(Object.keys(body)).toEqual(["summary", "start", "end"]);
  expect(useCases.formatGoogleLocalTime(body.start.dateTime)).toBe("09:30");
  expect(useCases.formatGoogleLocalTime(body.end.dateTime)).toBe("10:00");
});
