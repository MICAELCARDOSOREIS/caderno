import { afterEach, expect, it, vi } from "vitest";
import { assistedRequest } from "./assisted-request";

afterEach(() => vi.unstubAllGlobals());

it.each([true,false])("só troca o provedor com autorização explícita (%s)", async allowed => {
  const fetcher = vi.fn()
    .mockResolvedValueOnce(new Response(null,{status:503, headers:{"X-Caderno-Direct":"available"}}))
    .mockResolvedValueOnce(Response.json({content:"OK"}));
  vi.stubGlobal("fetch",fetcher);
  vi.stubGlobal("confirm",() => allowed);
  const response = await assistedRequest({method:"POST",headers:{"X-Caderno-Model":"custom:abc"},body:"[]"},"os títulos");
  expect(response.status).toBe(allowed ? 200 : 503);
  expect(fetcher).toHaveBeenCalledTimes(allowed ? 2 : 1);
  if (allowed) expect(fetcher.mock.calls[1][1].headers.get("X-Caderno-Model")).toBe("nvidia-direct");
});
