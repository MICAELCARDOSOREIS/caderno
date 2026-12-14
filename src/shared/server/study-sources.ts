export interface StudySource {title:string; url:string; evidence:string}

export const aiSources:StudySource[]=[
  {title:"OCDE · Definição de sistema de IA (2024)",url:"https://www.oecd.org/en/publications/explanatory-memorandum-on-the-updated-oecd-definition-of-an-ai-system_623da898-en.html",evidence:"Um sistema infere a partir de entradas como gerar previsões, conteúdo, recomendações ou decisões para determinados objetivos. Autonomia e adaptação variam. A área inclui abordagens baseadas em conhecimento e em aprendizado de máquina."},
  {title:"Google · O que é machine learning? (português)",url:"https://developers.google.com/machine-learning/intro-to-ml/what-is-ml?hl=pt-br",evidence:"No aprendizado supervisionado, o modelo aprende relações a partir de exemplos com respostas conhecidas e faz previsões para exemplos novos. Classificação e regressão são tarefas diferentes."},
  {title:"Google · Acurácia, precisão e recall (português)",url:"https://developers.google.com/machine-learning/crash-course/classification/accuracy-precision-recall?hl=pt-br",evidence:"Em classes muito desiguais, a taxa total de acertos pode ocultar que nenhum caso raro foi detectado. Precisão e recall medem proporções com denominadores diferentes."},
  {title:"NIST · Perfil de riscos da IA generativa (2024), seção 2.2",url:"https://nvlpubs.nist.gov/nistpubs/ai/NIST.AI.600-1.pdf#page=10",evidence:"Modelos de linguagem estimam o próximo fragmento de texto. Podem apresentar conteúdo falso com confiança, inclusive citações inventadas. Outros riscos incluem privacidade, vieses e confiança excessiva."},
  {title:"Brynjolfsson, Li e Raymond · Generative AI at Work (2025)",url:"https://doi.org/10.1093/qje/qjae044",evidence:"No estudo de 5.172 profissionais de suporte, o acesso ao assistente elevou a média de problemas resolvidos por hora em 15%. Os efeitos variaram entre os participantes. Não generalizar essa média para outras ocupações."},
  {title:"Google · Separação dos dados de treino, validação e teste",url:"https://developers.google.com/machine-learning/crash-course/overfitting/dividing-datasets?hl=pt-br",evidence:"É importante avaliar a generalização em exemplos fora do treino. A validação orienta ajustes e o teste separado mede o desempenho final."}
];

export function bibliography(sources:StudySource[]) {
  return sources.map((s,i)=>`- [${i+1}] [${s.title.replace(/[\[\]\n]/g," ")}](${s.url})`).join("\n");
}

export const aiGuide=`## O que é inteligência artificial?

Um filtro que identifica mensagens suspeitas e um assistente que escreve respostas são exemplos de IA. O primeiro atribui uma categoria. O segundo gera conteúdo. Nos dois casos, o sistema usa informações de entrada para inferir uma saída ligada a um objetivo. A definição da OCDE também inclui recomendações e decisões. [1]

## Como um filtro aprende a reconhecer spam?

1. **Exemplos.** Uma equipe reúne mensagens classificadas como legítimas ou indesejadas. Se a amostra contém apenas mensagens em inglês, o desempenho em português ainda é uma pergunta em aberto.
2. **Treinamento.** O modelo ajusta seus parâmetros com base nos erros de previsão nos exemplos rotulados. Isso é aprendizado supervisionado. [2]
3. **Validação e teste.** A equipe ajusta o limite que separa as classes e depois verifica o resultado com mensagens reservadas para o teste. Reutilizar os mesmos exemplos pode dar uma falsa impressão de desempenho. [6]
4. **Inferência.** Uma mensagem nova chega. O modelo estima o risco e o aplicativo decide se exibe um aviso ou move a mensagem. Essa consulta pode ocorrer sem treinar o modelo de novo. [1]

## Quando 99% de acerto é um resultado ruim?

Imagine 1.000 mensagens, das quais apenas 10 são spam. Um filtro que libera todas acerta 990 vezes e deixa passar todo o spam. Agora imagine um segundo filtro que bloqueia 12 mensagens, das quais 9 são spam. Este é um exemplo didático, com números hipotéticos. [3]

| Pergunta | Filtro que libera tudo | Segundo filtro |
|---|---|---|
| Quantas mensagens indesejadas foram detectadas? | 0 de 10 | 9 de 10 |
| Quantas legítimas foram bloqueadas? | 0 | 3 |
| Entre as bloqueadas, quantas eram spam? | Sem bloqueios | 9 de 12, ou 75% |

O segundo filtro identifica 90% do spam, mas também bloqueia três mensagens legítimas. Se uma delas for uma proposta de trabalho, faz diferença poder recuperar a mensagem. A escolha de uma métrica depende do custo de cada erro.

## Por que um chatbot pode inventar uma fonte?

Um modelo de linguagem estima quais fragmentos de texto podem vir a seguir. Um título de artigo pode parecer convincente mesmo sem existir. O NIST descreve esse problema como confabulação. Para conferir uma resposta, abra a publicação e procure o trecho que sustenta a afirmação. [4]

## O que sabemos sobre produtividade?

Um estudo com 5.172 profissionais de suporte mediu quantos problemas eles resolviam por hora. Com acesso a um assistente de IA, a média aumentou 15%. Os resultados variaram entre pessoas. A pesquisa não permite garantir o mesmo ganho para estudantes, programadores ou qualquer outra profissão. [5]

**Exercício.** Se o segundo filtro bloqueasse os mesmos 9 spams e mais 9 mensagens legítimas, a detecção continuaria em 90%. A precisão cairia de 75% para 50%. Qual desses indicadores você priorizaria ao filtrar mensagens de uma escola?

## Para conferir e aprofundar

`+bibliography(aiSources);

function strip(raw:string){
  return raw.replace(/<[^>]*>/g," ").replace(/&amp;/g,"&").replace(/\s+/g," ").trim();
}

export async function searchStudies(query:string):Promise<StudySource[]> {
  const url=new URL("https://api.crossref.org/works");
  url.search=new URLSearchParams({"query.title":query,filter:"has-abstract:true,type:journal-article",rows:"10",select:"title,abstract,DOI,container-title,published"}).toString();
  const response=await fetch(url,{headers:{Accept:"application/json","User-Agent":"Caderno/1.0"},signal:AbortSignal.timeout(7500),redirect:"error",cache:"no-store"});
  if(!response.ok) throw Error("Busca bibliográfica indisponível");
  const rows=(await response.json()).message?.items;
  if(!Array.isArray(rows)) return [];
  const sources:StudySource[]=[];
  const terms=(s:string)=>s.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase().match(/[a-z0-9]{3,}/g)??[];
  const keywords=new Set(terms(query).filter(t=>!["como","que","dos","das","com","para","the","and","sobre"].includes(t)));
  for(const row of rows) {
    if(typeof row?.title?.[0]!=="string" || typeof row.abstract!=="string" || typeof row.DOI!=="string" ||
      !/^10\.\d{4,9}\/[-._;()/:A-Z0-9]+$/i.test(row.DOI))continue;
    const title=strip(row.title[0]);
    const evidence=strip(row.abstract).slice(0,1800);
    const tokens=new Set(terms(title+" "+evidence));
    if(!keywords.size || [...keywords].filter(t=>tokens.has(t)).length<Math.ceil(keywords.size*.65) ||
      evidence.length<150 || /retract(ed|ion)|withdrawn/i.test(title))continue;
    const doi="https://doi.org/"+row.DOI.replaceAll("(","%28").replaceAll(")","%29");
    if(sources.some(s=>s.url===doi))continue;
    sources.push({title:[title,row["container-title"]?.[0],row.published?.["date-parts"]?.[0]?.[0]].filter(Boolean).join(" · "),url:doi,evidence});
    if(sources.length===4)break;
  }
  return sources;
}

export function sourcedAnswer(content:string,sources:StudySource[],live:boolean){
  const clean=content.replace(/\[([^\]]+)\]\(https?:\/\/[^)]+\)/gi,"$1")
    .replace(/(?:https?:\/\/|www\.)\S+|\b10\.\d{4,9}\/\S+/gi,"")
    .replace(/\[(\d+)\]/g,(_,n)=>sources[Number(n)-1]?"["+n+"]":"");
  const hasRefs=/\[\d+\]/.test(clean);
  return clean.trim()+"\n\n## "+(live?"Resumos localizados na Crossref":"Referências selecionadas sobre IA")+"\n\n"+
    (live?"Consulta a resumos, sem leitura dos artigos completos. ":"")+
    (hasRefs?"":"A resposta não indicou quais trechos apoiam cada afirmação. Confira as referências.\n")+
    "\n"+bibliography(sources);
}
