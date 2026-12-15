import { calculate } from "../viewmodel/boardPresentation";

export function FunctionPlot({expression}:{expression:string}) {
  let path = "", continuous = false;
  for (let i=0;i<=500;i++) {
    try {
      const y = 120 - 25*calculate(expression,i/25-10);
      if (Math.abs(y)>10000) throw Error();
      path += (continuous?"L":"M")+i+" "+y;
      continuous = true;
    } catch {continuous=false;}
  }
  if (!path) return <p>{expression?"Confira a expressão ou o domínio.":"Digite uma função de x, por exemplo sen(x) ou x^2."}</p>;
  return <svg viewBox="0 0 500 240" aria-label="Gráfico da função de −10 a 10">
    <path d="M0 120H500M250 0V240" stroke="currentColor" opacity=".3"/>
    <path d={path} stroke="var(--role-work)" strokeWidth="2" fill="none"/>
    <text x="5" y="140">−10</text><text x="475" y="140">10</text>
  </svg>;
}

export function Plot({rows,variant}:{rows:string[][];variant:string}) {
  const data = rows.slice(1).filter(r=>r[1]?.trim() && Number.isFinite(Number(r[1].replace(",","."))))
    .map(([label,value])=>({label,n:Number(value.replace(",","."))}));
  if(!data.length) return <p>Preencha a segunda coluna com valores numéricos.</p>;
  const max = Math.max(...data.map(v=>Math.abs(v.n))) || 1;
  const total = data.reduce((s,v)=>s+v.n,0);
  const min = Math.min(0,...data.map(v=>v.n));
  const range = Math.max(0,...data.map(v=>v.n))-min || 1;
  const y = (n:number)=>195-170*(n-min)/range;
  const w = 560/data.length;
  const radial = (t:number,r:number)=>[300+r*Math.sin(2*Math.PI*t),110-r*Math.cos(2*Math.PI*t)].join(",");
  if (["Pizza","Radar"].includes(variant) && (min<0||!total)) return <p>Use valores positivos para esta visualização.</p>;
  const xy = data.map(({n},i)=>variant==="Radar"?radial(i/data.length,90*n/max):[20+(i+.5)*w,y(n)].join(","));
  return <svg viewBox="0 0 600 235" role="img" aria-label={variant}>
    {variant==="Radar" ? <polygon points={xy.join(" ")} fill="var(--role-work)" fillOpacity=".2" stroke="var(--role-work)"/> :
      variant!=="Pizza" && <path d={"M20 "+y(0)+"h560"} stroke="currentColor" opacity=".35"/>}
    {variant==="Linha" && <polyline points={xy.join(" ")} stroke="var(--role-work)" fill="none" strokeWidth="2"/>}
    {data.map(({label,n},i)=>{
      const [x,cy]=xy[i].split(",");
      const start = data.slice(0,i).reduce((s,v)=>s+v.n,0)/total;
      return <g key={i} fill="var(--role-work)">
        <title>{label+" · "+n}</title>
        {variant==="Pizza"? <circle cx="300" cy="110" r="47" fill="none" stroke="currentColor" strokeWidth="92" pathLength="1"
          strokeOpacity={.25+.75*(i+1)/data.length} strokeDasharray={n/total+" 1"} strokeDashoffset={-start}/> :
          variant==="Barras"? <rect x={20+(i+.15)*w} y={Math.min(y(0),y(n))} height={Math.abs(y(n)-y(0))} width={.7*w} rx="2"/> :
          <circle cx={x} cy={cy} r="4"/>}
        {data.length<=10 && <text x={20+(i+.5)*w} y="223" textAnchor="middle" fill="currentColor">{label.slice(0,8)} · {n}</text>}
      </g>;
    })}
  </svg>;
}
