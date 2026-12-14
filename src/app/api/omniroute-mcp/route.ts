import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport, StreamableHTTPError } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { getSession, validMutation } from "@/shared/server/session";
import { consumeRateLimit, tooManyRequestsResponse } from "@/shared/server/rate-limit";

const input = z.object({
  token: z.string().trim().min(1).max(512).regex(/^\S+$/),
  tool: z.string().min(1).max(160).optional(),
  args: z.record(z.string(), z.unknown()).optional(),
});
const reply = (data:unknown, status=200) => Response.json(data, {status,headers:{"Cache-Control":"no-store"}});

export async function POST(request:NextRequest) {
  const user = await getSession(request);
  if (!user || !validMutation(request)) return new Response(null,{status:403});
  const limit = await consumeRateLimit({key:"omni-mcp:"+user.id,limit:30,windowMs:60000});
  if (!limit.allowed) return tooManyRequestsResponse(limit);
  const raw = await request.text();
  if (Buffer.byteLength(raw)>64000) return reply({error:"Argumentos muito grandes."},413);
  let payload: unknown;
  try { payload = JSON.parse(raw); }
  catch { return reply({error:"JSON inválido."},400); }
  const parsed = input.safeParse(payload);
  if (!parsed.success) return reply({error:"Informe a chave MCP e argumentos válidos."},400);
  const {token,tool,args} = parsed.data;
  const endpoint = new URL("http://127.0.0.1:20128/api/mcp/stream");
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(25000)]);
  const transport = new StreamableHTTPClientTransport(endpoint, {
    requestInit: {headers:{Authorization:"Bearer " + token},redirect:"error"},
    fetch: (url,init) => {
      if (String(url) !== endpoint.href) throw Error();
      return fetch(url,{...init,redirect:"error",cache:"no-store",signal:init?.signal ? AbortSignal.any([init.signal,signal]) : signal});
    },
  });
  const client = new Client({name:"caderno",version:"1.0.0"});
  try {
    await client.connect(transport);
    if (!tool) {
      const tools = [];
      let cursor: string | undefined;
      do {
        const page = await client.listTools({cursor});
        for (const entry of page.tools) tools.push({name:entry.name,description:entry.description,inputSchema:entry.inputSchema});
        cursor = page.nextCursor;
      } while(cursor && tools.length < 500);
      return reply({tools});
    }
    const result = await client.callTool({name:tool,arguments:args ?? {}});
    const output = JSON.stringify(result.content ?? result.structuredContent ?? {}).replaceAll(token,"[oculto]");
    return reply({output:output.slice(0,32000),failed:!!result.isError});
  } catch (err) {
    const code = err instanceof StreamableHTTPError ? err.code : undefined;
    const denied = code === 401 || code === 403;
    return reply({error:denied ? "Acesso negado pelo OmniRoute. Confira as permissões MCP da chave." :
      "Não foi possível concluir a operação. Confira o MCP HTTP do OmniRoute na porta 20128. Verifique o resultado antes de repetir uma alteração."},502);
  } finally {
    if (transport.sessionId) await transport.terminateSession().catch(()=>{});
    await client.close().catch(()=>{});
  }
}
