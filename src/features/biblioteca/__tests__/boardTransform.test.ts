import { blockLabels, workspaceBlockSchema, type BlockKind } from "@/shared/lib/workspace-block";
import type { BoardObject } from "../model/libraryTypes";
import { resizeItem, dragScale, localDelta, scaledBox } from "../usecase/boardTransform";
import { calculate, sheetValues, createBlock } from "../usecase/workspaceBlocks";
import { modeForItem } from "../usecase/boardMode";

const box = {x:12,y:24,w:100,h:50};
const object = {box, origin:{x:12,y:24}, item:{id:"n",sticky:true}} as BoardObject;
test("a alça mantém o canto oposto fixo em qualquer zoom",()=>{
  const amount=dragScale(object,"nw",{x:-50,y:-25},.5);
  expect(amount).toBe(2);
  expect(resizeItem(object,amount,"nw")).toMatchObject({layout:{scale:2},position:{x:-88,y:-26}});
  expect(resizeItem(object,20).layout?.scale).toBe(8);
  expect(resizeItem(object,0).layout?.scale).toBe(.1);
  expect(resizeItem({...object,item:{...object.item,layout:{locked:true}}},2)).toEqual({});
});
test("a rotação e a escala afetam o contorno e o deslocamento local",()=>{
  const item={...object.item,layout:{angle:90,scale:2}};
  expect(scaledBox(item,box).w).toBeCloseTo(100);
  expect(scaledBox(item,box).h).toBeCloseTo(200);
  expect(localDelta(item,0,24).x).toBeCloseTo(12);
});
test.each(Object.keys(blockLabels) as BlockKind[])("o bloco %s nasce no modo correto e permite backup",kind=>{
  const block=createBlock(kind);
  expect(workspaceBlockSchema.parse(block)).toEqual(block);
  expect(modeForItem({...object.item,block})).toBe(kind);
});
test("fórmulas aceitam referências, médias e sinalizam ciclos",()=>{
  expect(sheetValues([["A","B"],["3","=A1*2"],["4","=SOMA(A1:B1)"],["=MEDIA(A1:A2)","=B3"]])).toEqual([["A","B"],["3","6"],["4","9"],["3.5","#ERRO"]]);
  expect(calculate("raiz(9)+2*x^2",2)).toBe(11);
  expect(()=>calculate("window.alert(1)")).toThrow();
});
