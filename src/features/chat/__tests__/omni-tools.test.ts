/** @jest-environment node */
import { NextRequest } from "next/server";
import { POST } from "@/app/api/omniroute-mcp/route";
import { getSession } from "@/shared/server/session";

jest.mock("@/shared/server/session", () => ({
  ...jest.requireActual<typeof import("@/shared/server/session")>("@/shared/server/session"),
  getSession: jest.fn(),
}));

function call(tool?:string) {
  return POST(new NextRequest("http://localhost/api/omniroute-mcp", {
    method:"POST", headers:{"Content-Type":"application/json"},
    body:JSON.stringify({token:"demo-client",tool,args:{}}),
  }));
}

it("negocia MCP, lista e executa apenas a ferramenta pedida sem devolver a chave", async ()=>{
  jest.mocked(getSession).mockResolvedValue({id:"demo",name:"Teste",email:"demo@example.org"});
  const fetchBefore = global.fetch;
  const calls:string[]=[];
  global.fetch=jest.fn(async (url,init)=>{
    expect(String(url)).toBe("http://127.0.0.1:20128/api/mcp/stream");
    expect(new Headers(init?.headers).get("authorization")).toBe("Bearer demo-client");
    if (init?.method === "GET") return new Response(null,{status:405});
    const {method,id,params}=JSON.parse(String(init?.body));
    calls.push(method);
    if (method==="notifications/initialized") return new Response(null,{status:202});
    const result = method==="initialize" ?
      {protocolVersion:params.protocolVersion,capabilities:{tools:{}},serverInfo:{name:"demo",version:"1"}} :
      method==="tools/list" ? {tools:[{name:"status",inputSchema:{type:"object"}}]} :
      {content:[{type:"text",text:params.name+" demo-client"}]};
    return Response.json({jsonrpc:"2.0",id,result});
  });
  try {
    expect(await (await call()).json()).toMatchObject({tools:[{name:"status"}]});
    expect(calls).not.toContain("tools/call");
    const result=await (await call("status")).json();
    expect(result.output).toContain("status");
    expect(result.output).not.toContain("demo-client");
    expect(calls.filter(m=>m==="tools/call")).toHaveLength(1);
  } finally {global.fetch=fetchBefore;}
});
