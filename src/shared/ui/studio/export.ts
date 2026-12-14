function download(blob:Blob, name:string) {
  const url=URL.createObjectURL(blob);
  const anchor=document.createElement("a");
  anchor.href=url;
  anchor.download=name;
  anchor.click();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
}

export async function exportDiagram(source:SVGSVGElement, bounds:number[], title:string, format:string) {
  const svg=source.cloneNode(true) as SVGSVGElement;
  svg.querySelectorAll("[data-control]").forEach(el=>el.remove());
  svg.removeAttribute("class");
  svg.setAttribute("viewBox",bounds.join(" "));
  const [, ,width,height]=bounds;
  svg.setAttribute("width",String(width));
  svg.setAttribute("height",String(height));
  const rect=document.createElementNS("http://www.w3.org/2000/svg","rect");
  ["x","y","width","height"].forEach((k,i)=>rect.setAttribute(k,String(bounds[i])));
  rect.setAttribute("fill","#fcfaf5");
  svg.prepend(rect);
  // Incorpora apenas o subconjunto latino da fonte local do aplicativo.
  for(const sheet of Array.from(document.styleSheets)) {
    if(!sheet.href || new URL(sheet.href).origin!==location.origin) continue;
    const face=Array.from(sheet.cssRules).find(r=>r instanceof CSSFontFaceRule && /Kalam/i.test(r.cssText) && /U\+0{1,4}(-0*FF|\?\?)/i.test(r.cssText));
    const path=face?.cssText.match(/url\(["']?([^"')]+)/i)?.[1];
    if(!path) continue;
    const url=new URL(path,sheet.href);
    if(url.origin!==location.origin) continue;
    const bytes=new Uint8Array(await (await fetch(url)).arrayBuffer());
    const style=document.createElementNS(rect.namespaceURI,"style");
    style.textContent='@font-face{font-family:Kalam;src:url(data:font/woff2;base64,'+btoa(Array.from(bytes,b=>String.fromCharCode(b)).join(""))+')}';
    svg.prepend(style);
    break;
  }
  const blob=new Blob([new XMLSerializer().serializeToString(svg)],{type:"image/svg+xml;charset=utf-8"});
  const name=title.replace(/[^\p{L}\d -]/gu,"").slice(0,80)||"Mapa";
  if(format==="SVG") return download(blob,name+".svg");
  const image=new Image();
  const url=URL.createObjectURL(blob);
  try {
    image.src=url;
    await image.decode();
    const canvas=document.createElement("canvas");
    const scale=Math.min(2,8192/width,8192/height,Math.sqrt(16000000/(width*height)));
    canvas.width=Math.max(1,Math.round(width*scale));
    canvas.height=Math.max(1,Math.round(height*scale));
    canvas.getContext("2d")!.drawImage(image,0,0,canvas.width,canvas.height);
    if(format==="PNG") {
      const png=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject()));
      download(png,name+".png");
    } else {
      const {jsPDF}=await import("jspdf");
      const pdf=new jsPDF({orientation:width>height?"landscape":"portrait",unit:"pt",format:"a4"});
      const w=pdf.internal.pageSize.getWidth(),h=pdf.internal.pageSize.getHeight();
      const fit=Math.min((w-40)/width,(h-40)/height);
      pdf.addImage(canvas,"PNG",(w-width*fit)/2,(h-height*fit)/2,width*fit,height*fit);
      pdf.save(name+".pdf");
    }
  } finally {URL.revokeObjectURL(url);}
}
