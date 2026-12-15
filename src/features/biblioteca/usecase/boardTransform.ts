import type { LibraryItem } from "@/shared/types/domain";
import type { BoardObject, Box, Point } from "../model/libraryTypes";
import { isBoardDocument, isBoardFrame, limitFrameSize, limitWidth, sheetWidth } from "./boardLayout";

export function itemScale(item: LibraryItem) {
  if (isBoardFrame(item)) return item.layout!.frame!.w / 620;
  if (isBoardDocument(item)) return (item.sheetWidth ?? sheetWidth) / sheetWidth;
  return Math.max(0.1, Math.min(8, item.layout?.scale ?? 1));
}

export function nativeSize(item: LibraryItem) {
  return isBoardDocument(item) || isBoardFrame(item);
}

export function scaledBox(item: LibraryItem, box: Box): Box {
  if (nativeSize(item)) return box;
  const scale = itemScale(item);
  const angle = (item.layout?.angle ?? 0) * Math.PI / 180;
  const sin = Math.abs(Math.sin(angle));
  const cos = Math.abs(Math.cos(angle));
  return { ...box, w: scale * (cos * box.w + sin * box.h), h: scale * (cos * box.h + sin * box.w) };
}

export function localDelta(item: LibraryItem, dx: number, dy: number) {
  const a = (item.layout?.angle ?? 0) * Math.PI / 180;
  return {
    x: (dx * Math.cos(a) + dy * Math.sin(a)) / itemScale(item),
    y: (dy * Math.cos(a) - dx * Math.sin(a)) / itemScale(item),
  };
}

export function resizeItem(object: BoardObject, requested: number, corner = "se"): Partial<LibraryItem> {
  const { item, box, origin } = object;
  if (item.layout?.locked || !Number.isFinite(requested)) return {};
  let patch: Partial<LibraryItem>;
  let width: number;
  let height: number;
  if (isBoardFrame(item)) {
    const frame = limitFrameSize(620 * requested, box.h * requested / itemScale(item));
    patch = { layout: { ...item.layout, frame } };
    width = frame.w;
    height = frame.h;
  } else if (isBoardDocument(item)) {
    width = limitWidth(sheetWidth * requested);
    patch = { sheetWidth: width };
    height = box.h * width / box.w;
  } else {
    const scale = Math.max(0.1, Math.min(8, Math.round(requested * 100) / 100));
    patch = {layout: {...item.layout, scale}};
    width = box.w * scale / itemScale(item);
    height = box.h * scale / itemScale(item);
  }
  patch.position = {
    x: origin.x + (corner.includes("w") ? box.w - width : 0),
    y: origin.y + (corner.includes("n") ? box.h - height : 0),
  };
  return patch;
}

export function dragScale(object: BoardObject, corner: string, delta: Point, zoom: number) {
  const {w,h} = object.box;
  const dx = corner.includes("w") ? -delta.x : delta.x;
  const dy = corner.includes("n") ? -delta.y : delta.y;
  return itemScale(object.item) * (1 + (dx * w + dy * h) / (zoom * (w*w + h*h)));
}

export function inLasso(points:Point[],box:Box) {
  const x=box.x+box.w/2, y=box.y+box.h/2;
  let inside=false;
  for(let i=0,j=points.length-1;i<points.length;j=i++){
    const a=points[i],b=points[j];
    if((a.y>y)!==(b.y>y) && x<(b.x-a.x)*(y-a.y)/(b.y-a.y)+a.x) inside=!inside;
  }
  return inside;
}

export function alignObjects(objects:BoardObject[],axis:"x"|"y",distribute:boolean){
  const sorted=objects.filter(o=>!o.item.layout?.locked).sort((a,b)=>a.box[axis]-b.box[axis]);
  if(sorted.length<2)return [];
  const dim=axis==="x"?"w":"h";
  let pos=sorted[0].box[axis];
  const extent=Math.max(...sorted.map(o=>o.box[axis]+o.box[dim]))-pos;
  const gap=(extent-sorted.reduce((n,o)=>n+o.box[dim],0))/(sorted.length-1);
  return sorted.map(({item,origin,box})=>{
    const position={...origin,[axis]:origin[axis]+pos-box[axis]};
    if(distribute)pos+=gap+box[dim];
    return {id:item.id,position};
  });
}
