import { stubGlobal, unstubAllGlobals } from "@/shared/lib/test-stubs";
import { assistedRequest } from "./assisted-request";

afterEach(() => unstubAllGlobals());

it.each([true,false])("só troca o provedor com autorização explícita (%s)", async allowed => {
  const fetcher = jest.fn()
    .mockResolvedValueOnce(new Response(null,{status:503, headers:{"X-Caderno-Direct":"available"}}))
    .mockResolvedValueOnce(Response.json({content:"OK"}));
  stubGlobal("fetch",fetcher);
  stubGlobal("confirm",() => allowed);
  const response = await assistedRequest({method:"POST",headers:{"X-Caderno-Model":"custom:abc"},body:"[]"},"os títulos");
  expect(response.status).toBe(allowed ? 200 : 503);
  expect(fetcher).toHaveBeenCalledTimes(allowed ? 2 : 1);
  if (allowed) expect(fetcher.mock.calls[1][1].headers.get("X-Caderno-Model")).toBe("nvidia-direct");
});
