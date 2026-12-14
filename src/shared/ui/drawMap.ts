import type { MindMapBranch } from "./MindMapDiagram";

export async function drawMap(canvas: HTMLCanvasElement, branches: MindMapBranch[]) {
  const css = getComputedStyle(canvas);
  const note = css.getPropertyValue("--font-note").trim() || "cursive";
  const body = css.getPropertyValue("--font-inter").trim() || "sans-serif";
  await Promise.allSettled([
    document.fonts.load("32px " + note.split(",")[0],"Ação"),
    document.fonts.load("20px " + body.split(",")[0],"Consulta"),
  ]);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw Error();
  const c = ctx;
  const count = branches.length;
  const ink = (i:number) => i === count-1 && count > 1 ? "#b43b26" : i < Math.ceil((count-1)/2) ? "#563b30" : "#2469a4";
  function wrap(text:string, width:number) {
    const lines:string[] = [];
    let line = "";
    for (const word of text.trim().split(/\s+/)) {
      if (line && c.measureText(line+" "+word).width > width) {
        lines.push(line);
        line = "";
      }
      if (line) line += " ";
      for (const ch of word) {
        if (c.measureText(line+ch).width > width) {
          lines.push(line);
          line = "";
        }
        line += ch;
      }
    }
    if (line) lines.push(line);
    return lines;
  }
  const layout = branches.map(branch => {
    let size = 32;
    let title: string[];
    do {
      c.font = size + "px " + note;
      title = wrap(branch.title,115);
      if (title.length * size <= 86 || size <= 14) break;
      size -= 2;
    } while (true);
    c.font = "20px " + body;
    const items = branch.items.length ? branch.items : ["Sem itens ainda"];
    const lines = items.flatMap(item => wrap(item,206));
    return { title, size, lines };
  });
  const height = 222 + Math.max(130,...layout.map(b => b.lines.length*28 + 32)) + 16;
  const width = 270*count - 12;
  const ratio = Math.min(2,8192/width,8192/height,Math.sqrt(14000000/(width*height)));
  if (ratio < 0.5) throw Error();
  canvas.width = Math.round(width*ratio);
  canvas.height = Math.round(height*ratio);
  c.scale(ratio,ratio);
  c.fillStyle = "#fcfaf5";
  c.fillRect(0,0,width,height);
  c.lineJoin = c.lineCap = "round";
  c.textAlign = "center";
  c.textBaseline = "middle";

  function arrow(x:number, y:number, endX:number, endY:number, bend=0) {
    const mx = (x+endX)/2, my = (y+endY)/2+bend;
    const angle = Math.atan2(endY-my,endX-mx);
    c.lineWidth = 2.3;
    c.beginPath();
    c.moveTo(x,y);
    c.quadraticCurveTo(mx,my,endX,endY);
    for (const sign of [-1,1]) {
      c.moveTo(endX,endY);
      c.lineTo(endX-12*Math.cos(angle+sign*.49),endY-12*Math.sin(angle+sign*.49));
    }
    c.stroke();
  }
  layout.forEach(({title,size,lines},i) => {
    const x = 129 + 270*i;
    c.fillStyle = c.strokeStyle = ink(i);
    c.lineWidth = 2.8;
    c.beginPath();
    c.arc(x,90,69,0,Math.PI*2);
    c.stroke();
    c.font = size+"px "+note;
    title.forEach((line,n) => {
      const y = 95 + (n-(title.length-1)/2)*Math.min(size,86/title.length);
      c.fillText(line,x,y,115);
      c.fillText(line,x+.6,y,115);
    });
    arrow(x,165,x,213);
    c.lineWidth = 2;
    c.beginPath();
    c.roundRect(x-114.5,222,229,height-238,14);
    c.stroke();
    c.font = "20px "+body;
    lines.forEach((line,n) => c.fillText(line,x,222+(height-238)/2+(n-(lines.length-1)/2)*28,208));
    if (i === count-1) return;
    const {relation,reverse} = branches[i];
    const mid = x+135;
    c.fillStyle = c.strokeStyle = ink(i+1);
    c.font = "600 19px "+body;
    if (relation && reverse) {
      arrow(x+66,65,x+201,65,-47);
      arrow(x+203,116,x+67,116,46);
      c.fillText(relation,mid,23,143);
      c.fillText(reverse,mid,158,143);
    } else {
      if (reverse) arrow(x+196,90,x+73,90);
      else arrow(x+74,90,x+197,90);
      if (relation || reverse) c.fillText(relation || reverse || "",mid,70,118);
    }
  });
}
