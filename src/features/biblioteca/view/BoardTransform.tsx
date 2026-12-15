"use client";

import { Minus, Plus, RotateCw } from "lucide-react";
import type { ReactNode } from "react";
import type { BoardObject, Point } from "../model/libraryTypes";
import type { useLibraryBoardViewModel } from "../viewmodel/useLibraryBoardViewModel";
import s from "../workbench.module.css";

export type BoardVM = ReturnType<typeof useLibraryBoardViewModel>;

export function ObjectLayer({ object, point, children }: {object:BoardObject; point:Point; children:ReactNode}) {
  const {item, box, rawBox = box, origin} = object;
  const {scale = 1, angle = 0, layer = 0} = item.layout ?? {};
  const x = rawBox.x + rawBox.w/2 + point.x - origin.x;
  const y = rawBox.y + rawBox.h/2 + point.y - origin.y;
  return <div className={s.layer} data-layer={item.id} style={{
    zIndex: 10001 + layer,
    transformOrigin: x + "px " + y + "px",
    transform: `translate(${(box.w-rawBox.w)/2}px,${(box.h-rawBox.h)/2}px) rotate(${angle}deg) scale(${scale})`,
  }}>{children}</div>;
}

const corners = { nw:"superior esquerdo", ne:"superior direito", sw:"inferior esquerdo", se:"inferior direito" };

export function ResizeControls({vm}: {vm:BoardVM}) {
  const {selectedObjects, tool, presenting, searching, transform, view} = vm;
  if (selectedObjects.length !== 1 || tool !== "select" || presenting || searching || vm.movingItems) return null;
  const object = selectedObjects[0];
  const {item,box} = object;
  if (item.layout?.locked) return null;
  const scale = transform.itemScale(item);
  const resize = (amount:number) => transform.resize(object, amount, view);
  const width = box.w * view.zoom;
  const height = box.h * view.zoom;
  const left = view.x + box.x * view.zoom;
  const top = view.y + box.y * view.zoom;
  return <>
    <div className={s.bounds} style={{left,top,width,height}}>
      {Object.entries(corners).map(([corner,label]) => (
        <button key={corner} type="button" data-corner={corner}
          title="Arraste para redimensionar" aria-label={"Redimensionar " + item.title + " pelo canto " + label}
          onPointerDown={e => transform.start(e,object,corner,view)}
          onPointerMove={transform.slide} onPointerUp={transform.finish}
          onPointerCancel={transform.finish} onLostPointerCapture={transform.finish}
          onKeyDown={e => {
            if (!e.key.startsWith("Arrow")) return;
            e.preventDefault();
            const delta = e.key === "ArrowRight" || e.key === "ArrowUp" ? 0.1 : -0.1;
            resize(scale + delta);
          }} />
      ))}
    </div>
    <div className={s.resize} role="group" aria-label="Tamanho do objeto"
      style={{
        left: Math.max(4,Math.min(vm.size.x - 194,left + width/2 - 94)),
        top: Math.max(vm.size.x <= 660 ? 166 : 125,Math.min(vm.size.y - 115,
          top > 190 ? top - 54 : top + height + 14)),
      }}>
      <button aria-label="Diminuir objeto" title="Diminuir objeto" onClick={() => resize(scale/1.2)}><Minus /></button>
      <button aria-label="Restaurar tamanho original" title="Restaurar tamanho original" onClick={() => resize(1)}>{Math.round(scale*100)}%</button>
      <button aria-label="Aumentar objeto" title="Aumentar objeto" onClick={() => resize(scale*1.2)}><Plus /></button>
      {!transform.nativeSize(item) && <button title="Girar 15°" aria-label="Girar objeto" onClick={() => {
        vm.move(view);
        vm.updateLibraryItem(item.id,{position:object.origin,layout:{...item.layout,angle:((item.layout?.angle ?? 0)+15)%360}});
      }}><RotateCw />{item.layout?.angle ? item.layout.angle+"°" : ""}</button>}
    </div>
  </>;
}
