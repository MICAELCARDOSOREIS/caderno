import { blockLabels, type BlockKind, type WorkspaceBlock } from "@/shared/lib/workspace-block";
import type { LibraryItem } from "@/shared/types/domain";
import { getTodayISO } from "@/shared/lib/date";

export function createBlock(kind: BlockKind, source?: LibraryItem): WorkspaceBlock {
  const content = source?.content ?? "";
  const rows = (): string[][] => {
    switch (kind) {
      case "slides": case "storyboard":
        return content ? content.split(/\n(?=#{1,3} )|\n---\n/).slice(0,100).map(section => {
          const [title,...body] = section.split("\n");
          return [title.replace(/^#+\s*/, ""),body.join("\n")];
        }) : [["",""]];
      case "sheet": case "database": case "chart": {
        const table = source?.studio?.kind === "table" ? source.studio : null;
        if (table) return [table.columns,...table.rows];
        if (source?.block?.kind === "sheet") return source.block.rows.map(row => [...row]);
        const columns = kind === "chart" ? ["Categoria","Valor"] : ["A","B","C"];
        return [columns,...Array.from({length:kind === "chart" ? 3 : 5}, () => columns.map(()=>""))];
      }
      case "calendar": case "schedule": return [[getTodayISO(),"",""]];
      case "quiz": return source?.reviews?.length ? source.reviews.map(c=>[c.question,c.answer,"","",""]) : [["","","","",""]];
      case "study": return [["",content,"",""]];
      case "code": case "math": return [[content]];
      case "prototype": case "wireframe": return [];
      default: return [["","","",""]];
    }
  };
  return {kind, rows:rows()};
}

export function blockText(block: WorkspaceBlock) {
  return block.rows.map(row => row.filter(Boolean).join(" | ")).join("\n");
}

export function buildBlockItem(kind: BlockKind, boardId: string, source?: LibraryItem) {
  const block = createBlock(kind,source);
  return {type:"Documento" as const, boardId, title:source?.title || blockLabels[kind],
    subtitle:blockLabels[kind], block, content:blockText(block)};
}

// Gramática numérica restrita. Nenhum código digitado pelo usuário é executado.
export function calculate(expression: string, x = 0): number {
  const input = expression.toLowerCase().replace(/\s/g,"").replace(/,/g,".");
  if (input.length > 500) throw Error();
  let i = 0;
  function factor():number {
    const sign = input[i];
    if (sign === "-" || sign === "+") { i++; return (sign === "-" ? -1 : 1) * factor(); }
    const call = /^(sin|sen|cos|tan|sqrt|raiz|abs|log|ln)?\(/.exec(input.slice(i));
    let n: number;
    if (call) {
      i += call[0].length;
      const value = sum();
      if (input[i++] !== ")") throw Error();
      const functions: Record<string,(v:number)=>number> = {sin:Math.sin,sen:Math.sin,cos:Math.cos,tan:Math.tan,sqrt:Math.sqrt,raiz:Math.sqrt,abs:Math.abs,log:Math.log10,ln:Math.log};
      n = call[1] ? functions[call[1]](value) : value;
    } else {
      const token = /^(?:\d+(?:\.\d*)?|\.\d+|pi|x)/.exec(input.slice(i))?.[0];
      if (!token) throw Error();
      i+=token.length;
      n = token === "pi" ? Math.PI : token === "x" ? x : Number(token);
    }
    if (input[i] === "^") { i++; n **= factor(); }
    return n;
  }
  function product() {
    let v = factor();
    while(input[i]==="*" || input[i]==="/") v = input[i++] === "*" ? v * factor() : v / factor();
    return v;
  }
  function sum() {
    let v = product();
    while(input[i]==="+" || input[i]==="-") v = input[i++] === "+" ? v + product() : v - product();
    return v;
  }
  const result = sum();
  if (i !== input.length || !Number.isFinite(result)) throw Error();
  return result;
}

export function sheetValues(rows: string[][]) {
  const pending = new Set<string>();
  const cache = new Map<string,string>();
  function read(r:number,c:number):string {
    const key = r+":"+c;
    if (pending.has(key) || pending.size > 60 || !rows[r] || rows[r][c] === undefined) throw Error();
    const raw = rows[r][c];
    if (!raw.startsWith("=")) return raw;
    if (cache.has(key)) return cache.get(key)!;
    pending.add(key);
    try {
      const numeric = (row:number,col:number) => {
        const value = Number(read(row,col).replace(",","."));
        if (!Number.isFinite(value)) throw Error();
        return value;
      };
      const formula = raw.slice(1).toUpperCase().replace(/(SOMA|SUM|MEDIA|MÉDIA|MIN|MAX)\(([A-Z])(\d+):([A-Z])(\d+)\)/g,
        (_,fn,a,r1,b,r2) => {
          const values:number[] = [];
          if (+r2 >= rows.length || +r1 < 1) throw Error();
          for(let y=+r1;y<=+r2;y++) for(let j=a.charCodeAt(0);j<=b.charCodeAt(0);j++) values.push(numeric(y,j-65));
          if (!values.length) throw Error();
          const sum = values.reduce((total,n)=>total+n,0);
          return String(fn==="MIN"?Math.min(...values):fn==="MAX"?Math.max(...values):fn.endsWith("DIA")?sum/values.length:sum);
        }).replace(/([A-Z])(\d+)/g,(_,letter,row) => "("+numeric(+row,letter.charCodeAt(0)-65)+")");
      const result = String(Number(calculate(formula).toPrecision(12)));
      cache.set(key,result);
      return result;
    } catch { cache.set(key,"#ERRO"); return "#ERRO"; }
    finally {pending.delete(key);}
  }
  return rows.map((row,r)=>row.map((_,c)=>read(r,c)));
}
