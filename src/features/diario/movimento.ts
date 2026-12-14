import { useLayoutEffect, useRef, type PointerEvent } from "react";
import s from "./diario.module.css";

// Cada faixa acompanha a tangente da folha. A distância entre faixas
// permanece constante ao longo do arco, inclusive ao cruzar a lombada.
function trajetorias(width: number, count: number, reverse: boolean) {
  const transforms: Keyframe[][] = Array.from({ length: count }, () => []);
  const shades: Keyframe[][] = Array.from({ length: count }, () => []);
  for (let step = 0; step <= 48; step++) {
    const t = reverse ? 1 - step / 48 : step / 48;
    const progress = (1 - Math.cos(t * Math.PI)) / 2;
    const bend = count === 1 ? 0 : Math.sin(progress * Math.PI) * 0.86;
    let x = 0;
    let z = 0;
    for (let i = 0; i < count; i++) {
      const u = (i + 0.5) / count;
      const angle = Math.PI * progress + bend * (0.5 - u);
      const shade = Math.max(0, Math.min(1, Math.sin(angle) * (0.08 + 0.15 * (1 - u))));
      transforms[i].push({
        transform: `translate3d(${x}px,0,${z}px) rotateY(${-angle}rad)`,
      });
      shades[i].push({ opacity: shade });
      x += (width / count) * Math.cos(angle);
      z += (width / count) * Math.sin(angle);
    }
  }
  return { transforms, shades };
}

function cloneFace(face: HTMLElement): HTMLElement {
  const copy = face.cloneNode(true) as HTMLElement;
  copy.querySelectorAll("[aria-label]").forEach((el) => el.removeAttribute("aria-label"));
  copy.querySelectorAll("[id]").forEach((el) => el.removeAttribute("id"));

  // cloneNode(true) não preserva o .value dinâmico de inputs/textareas controlados pelo React.
  const origInputs = face.querySelectorAll<HTMLInputElement>("input");
  const copyInputs = copy.querySelectorAll<HTMLInputElement>("input");
  origInputs.forEach((orig, idx) => {
    const target = copyInputs[idx];
    if (!target) return;
    target.value = orig.value;
    target.setAttribute("value", orig.value);
  });

  const origTextareas = face.querySelectorAll<HTMLTextAreaElement>("textarea");
  const copyTextareas = copy.querySelectorAll<HTMLTextAreaElement>("textarea");
  origTextareas.forEach((orig, idx) => {
    const target = copyTextareas[idx];
    if (!target) return;
    target.value = orig.value;
    target.textContent = orig.value;
  });

  return copy;
}

function animateTurn(root: HTMLDivElement, from: number, page: number) {
  if (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
    return;
  }
  const leaves = Array.from(root.children).filter((el) => el.classList.contains(s.leaf)) as HTMLElement[];
  if (!leaves.length || !leaves[0].offsetWidth) return;
  const low = Math.min(from, page);
  const high = Math.max(from, page);
  if (low < 0 || high > leaves.length || low === high) return;

  const reverse = from > page;
  const front = leaves[low].firstElementChild as HTMLElement | null;
  const back = leaves[high - 1].lastElementChild as HTMLElement | null;
  if (!front || !back) return;

  const width = root.offsetWidth / 2;
  const rigid = low === 0 || high === leaves.length;
  const count = rigid ? 1 : 12;
  const duration = rigid ? 880 : 800;
  const layer = document.createElement("div");
  layer.className = s.turn;
  layer.setAttribute("aria-hidden", "true");
  layer.inert = true;

  const { transforms, shades } = trajetorias(width, count, reverse);
  const animations: Animation[] = [];
  const hidden = leaves.slice(low, high);
  hidden.forEach((item) => {
    item.style.visibility = "hidden";
  });

  for (let i = 0; i < count; i++) {
    const band = document.createElement("div");
    band.className = s.band;
    band.style.width = width / count + (i === count - 1 ? 0 : 0.65) + "px";

    for (const face of [front, back]) {
      const slot = document.createElement("div");
      const copy = cloneFace(face);
      copy.style.width = width + "px";
      copy.style.left = (-width * (face === front ? i : count - 1 - i)) / count + "px";
      copy.style.transform = "none";

      const shadeOverlay = document.createElement("span");
      shadeOverlay.className = s.shade;
      slot.append(copy, shadeOverlay);
      band.append(slot);
      if (typeof shadeOverlay.animate === "function") {
        animations.push(shadeOverlay.animate(shades[i], { duration, fill: "both" }));
      }
    }

    layer.append(band);
    if (typeof band.animate === "function") {
      animations.push(band.animate(transforms[i], { duration, fill: "both" }));
    }
  }

  if (!animations.length) {
    hidden.forEach((item) => item.style.removeProperty("visibility"));
    return;
  }

  root.append(layer);
  const cleanup = () => {
    layer.remove();
    hidden.forEach((item) => item.style.removeProperty("visibility"));
    animations.forEach((anim) => anim.cancel());
  };
  return { animations, duration, cleanup };
}

type Drag = {
  id: number;
  start: number;
  direction: number;
  progress: number;
  motion?: ReturnType<typeof animateTurn>;
};

export function useFolhas(page: number, turn: (target: number) => void, flap: boolean, backCover: number) {
  const book = useRef<HTMLDivElement>(null);
  const previous = useRef(page);
  const drag = useRef<Drag | null>(null);
  const suppressClick = useRef(false);
  const running = useRef<ReturnType<typeof animateTurn>>(undefined);

  useLayoutEffect(() => {
    const root = book.current;
    const from = previous.current;
    previous.current = page;
    if (!root) return;
    delete root.dataset.dragging;
    const motion = drag.current?.motion ?? (from !== page ? animateTurn(root, from, page) : undefined);
    drag.current = null;
    if (motion) {
      running.current = motion;
      motion.animations[0].onfinish = () => {
        motion.cleanup();
        running.current = undefined;
      };
      motion.animations.forEach((anim) => anim.play());
    }
    return () => {
      running.current?.cleanup();
      running.current = undefined;
      delete root.dataset.dragging;
    };
  }, [page]);

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    suppressClick.current = false;
    if (e.pointerType !== "mouse" || e.button !== 0 || flap || running.current) return;
    const root = e.currentTarget;
    const firstLeaf = root.querySelector<HTMLElement>("." + s.leaf);
    if (!firstLeaf?.offsetWidth) return;
    const target = e.target as Element;
    if (target.closest("textarea,input,select,button:not(." + s.cover + ")")) return;
    const face = target.closest("section");
    if (!face) return;
    const direction = face.classList.contains(s.back) ? -1 : 1;
    const nextPage = page + direction;
    if (nextPage < 0 || nextPage > backCover) return;
    drag.current = { id: e.pointerId, start: e.clientX, direction, progress: 0 };
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    if (!(e.buttons & 1)) return release(e, true);
    const root = e.currentTarget;
    const distance = (d.start - e.clientX) * d.direction;
    if (!suppressClick.current) {
      if (distance < 5) return;
      root.setPointerCapture(d.id);
      suppressClick.current = true;
      root.dataset.dragging = "true";
      d.motion = animateTurn(root, page, page + d.direction);
      d.motion?.animations.forEach((anim) => anim.pause());
    }
    d.progress = Math.max(0, Math.min(0.995, distance / (root.getBoundingClientRect().width * 0.57)));
    const motion = d.motion;
    if (motion) {
      motion.animations.forEach((anim) => {
        anim.currentTime = motion.duration * d.progress;
      });
    }
  }

  function release(e: PointerEvent<HTMLDivElement>, cancel = false) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    delete e.currentTarget.dataset.dragging;
    if (!cancel && d.progress >= 0.23) {
      turn(page + d.direction);
      return;
    }
    drag.current = null;
    const motion = d.motion;
    if (motion) {
      if (d.progress === 0) return motion.cleanup();
      running.current = motion;
      motion.animations[0].onfinish = () => {
        motion.cleanup();
        running.current = undefined;
      };
      motion.animations.forEach((anim) => {
        anim.playbackRate = -1.7;
        anim.play();
      });
    }
  }

  return {
    book,
    gestures: {
      onPointerDown,
      onPointerMove,
      onPointerUp: (e: PointerEvent<HTMLDivElement>) => release(e),
      onPointerCancel: (e: PointerEvent<HTMLDivElement>) => release(e, true),
      onLostPointerCapture: (e: PointerEvent<HTMLDivElement>) => {
        if (drag.current && drag.current.id === e.pointerId) release(e, true);
      },
      onClickCapture: (e: React.MouseEvent) => {
        if (suppressClick.current && e.detail) {
          e.preventDefault();
          e.stopPropagation();
          suppressClick.current = false;
        }
      },
    },
  };
}
