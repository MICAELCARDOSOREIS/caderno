"use client";

import { useRef, useState, type PointerEvent } from "react";
import type { LibraryItem } from "@/shared/types/domain";
import type { BoardObject, BoardView } from "../model/libraryTypes";
import { dragScale, itemScale, nativeSize, resizeItem } from "../usecase/boardTransform";

export function useObjectTransform(
  update: (id: string, patch: Partial<LibraryItem>) => void,
  move: (view: BoardView) => void,
) {
  const [preview, setPreview] = useState<{id:string; patch:Partial<LibraryItem>}>();
  const drag = useRef<{object:BoardObject; corner:string; x:number; y:number; zoom:number; pointer:number; patch?:Partial<LibraryItem>} | null>(null);

  function start(e: PointerEvent<HTMLButtonElement>, object: BoardObject, corner: string, view: BoardView) {
    if (e.button !== 0 || object.item.layout?.locked || drag.current) return;
    e.preventDefault();
    e.stopPropagation();
    move(view);
    e.currentTarget.setPointerCapture?.(e.pointerId);
    drag.current = {object, corner, x:e.clientX, y:e.clientY, zoom:view.zoom, pointer:e.pointerId};
  }
  function slide(e: PointerEvent<HTMLButtonElement>) {
    const d = drag.current;
    if (!d || d.pointer !== e.pointerId) return;
    const scale = dragScale(d.object, d.corner, {x:e.clientX-d.x, y:e.clientY-d.y}, d.zoom);
    d.patch = resizeItem(d.object, scale, d.corner);
    setPreview({id:d.object.item.id, patch:d.patch});
  }
  function finish(e: PointerEvent<HTMLButtonElement>) {
    const d = drag.current;
    if (!d || d.pointer !== e.pointerId) return;
    drag.current = null;
    setPreview(undefined);
    if (e.type === "pointerup" && d.patch) update(d.object.item.id, d.patch);
  }
  function resize(object: BoardObject, scale: number, view: BoardView) {
    if (object.item.layout?.locked) return;
    move(view);
    update(object.item.id, resizeItem(object, scale));
  }
  return { preview, start, slide, finish, resize, itemScale, nativeSize };
}
