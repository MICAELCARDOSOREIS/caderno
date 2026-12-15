import { useLayoutEffect, useRef, type PointerEvent } from "react";
import { sheets, type DiaryEntry } from "@/shared/types/diary";
import s from "./diario.module.css";

export const inactiveSticker = `button.${s.sticker}[aria-pressed="false"]`;

// Cada faixa acompanha a tangente da folha. A distância entre faixas
// permanece constante ao longo do arco, inclusive ao cruzar a lombada.
function trajetorias(width: number, count: number, reverse: boolean) {
  const transforms: Keyframe[][] = Array.from({ length: count }, () => []);
  const shades: Keyframe[] = [];
  for (let step = 0; step <= 48; step++) {
    const t = reverse ? 1 - step / 48 : step / 48;
    const progress = (1 - Math.cos(t * Math.PI)) / 2;
    const bend = count === 1 ? 0 : Math.sin(progress * Math.PI) * 0.86;
    // Uma luminosidade por instante evita degraus de cor entre faixas vizinhas.
    shades.push({ filter: `brightness(${1 - 0.15 * Math.sin(progress * Math.PI)})` });
    let x = 0;
    let z = 0;
    for (let i = 0; i < count; i++) {
      const u = (i + 0.5) / count;
      const angle = Math.PI * progress + bend * (0.5 - u);
      transforms[i].push({
        transform: `translate3d(${x}px,0,${z}px) rotateY(${-angle}rad)`,
      });
      x += (width / count) * Math.cos(angle);
      z += (width / count) * Math.sin(angle);
    }
  }
  return { transforms, shades };
}

// A posição salva no celular pode ultrapassar metade da figura na folha dupla.
export function pageLeft(
  x: number,
  size: number,
  side: "left" | "right" = x < 50 ? "left" : "right",
) {
  return side === "left" ? Math.max(-size / 2, x * 2) : Math.min(100 - size / 2, x * 2 - 100);
}

function cloneStickersInto(
  container: HTMLElement,
  stickerLayer: HTMLElement,
  side: "left" | "right",
) {
  stickerLayer.querySelectorAll<HTMLElement>("." + s.sticker).forEach((item) => {
    const leftPct = parseFloat(item.style.left);
    if (!Number.isFinite(leftPct)) return;
    const size = Number(item.style.getPropertyValue("--sticker-size"));
    const widthPct = Number.isFinite(size) ? size / 2 : 0;
    const rot = Number(item.style.getPropertyValue("--rotation-factor")) || 1;
    const extra = (widthPct * Math.max(0, rot - 1)) / 2;
    const touchesSide = side === "left" ? leftPct - extra < 50 : leftPct + widthPct + extra > 50;
    if (!touchesSide) return;
    const cloned = item.cloneNode(true) as HTMLElement;
    cloned.removeAttribute("aria-label");
    cloned.removeAttribute("aria-pressed");
    cloned.removeAttribute("aria-keyshortcuts");
    cloned.removeAttribute("title");
    cloned.style.left = pageLeft(leftPct, size, side) + "%";
    cloned.style.width = size + "%";
    container.append(cloned);
  });
}

function prepareFace(
  face: HTMLElement,
  root: HTMLDivElement,
  oppositeSide?: "left" | "right",
) {
  const copy = face.cloneNode(true) as HTMLElement;
  copy.dataset.visible = "true";
  copy.removeAttribute("aria-hidden");
  copy.removeAttribute("inert");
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

  // Inclui figurinhas da face ativa que ficam portaladas em .stickerLayer durante a edição.
  if (face.dataset.visible === "true") {
    const stickerLayer = root.querySelector<HTMLElement>(":scope > ." + s.stickerLayer);
    if (stickerLayer) {
      const editorCopy = copy.querySelector<HTMLElement>("." + s.editor);
      if (editorCopy && !editorCopy.querySelector("." + s.sticker)) {
        cloneStickersInto(editorCopy, stickerLayer, "right");
      }
      const dayCopy = copy.querySelector<HTMLElement>("." + s.day);
      if (dayCopy && !dayCopy.querySelector("." + s.sticker)) {
        cloneStickersInto(dayCopy, stickerLayer, "left");
      }
    }
  }

  if (oppositeSide) {
    copy.querySelector("." + s.overhangBack)?.remove();
    const layer = root.querySelector<HTMLElement>(":scope > ." + s.stickerLayer);
    if (layer) {
      const wrap = document.createElement("div");
      wrap.className = s.overhangBack;
      cloneStickersInto(wrap, layer, oppositeSide);
      copy.append(wrap);
    }
  }

  // Prepara a face uma vez. Cada faixa recebe apenas as figuras que podem tocá-la.
  const selector = `.${s.day}, .${s.editor}, .${s.overhangBack}`;
  const groups = Array.from(copy.querySelectorAll<HTMLElement>(selector));
  const stickers = groups.flatMap((group, index) =>
    Array.from(group.querySelectorAll<HTMLElement>(":scope > ." + s.sticker), (node) => {
      node.remove();
      const size = parseFloat(node.style.width);
      const center = parseFloat(node.style.left) + size / 2;
      const mirrored = group.classList.contains(s.overhangBack);
      return { node, index, center: mirrored ? 100 - center : center, size };
    }),
  );

  return (start: number, end: number, margin: number) => {
    const band = copy.cloneNode(true) as HTMLElement;
    if (!stickers.length) return band;
    const targets = band.querySelectorAll<HTMLElement>(selector);
    for (const { node, index, center, size } of stickers) {
      // A diagonal cobre qualquer rotação. A margem inclui sombra e sobreposição.
      const radius = size * Math.SQRT1_2 + margin;
      if (center + radius < start || center - radius > end) continue;
      targets[index].append(node.cloneNode(true));
    }
    return band;
  };
}

function animateTurn(root: HTMLDivElement, from: number, page: number) {
  if (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
    return;
  }
  // Remove qualquer camada de virada órfã antes de iniciar outra.
  root.querySelectorAll(":scope > ." + s.turn).forEach((el) => el.remove());

  const leaves = Array.from(root.children).filter((el) => el.classList.contains(s.leaf)) as HTMLElement[];
  if (!leaves.length || !leaves[0].offsetWidth) return;

  const low = Math.min(from, page);
  const high = Math.max(from, page);
  if (low < 0 || high > leaves.length || low === high) return;

  const reverse = from > page;
  const front = leaves[low].firstElementChild as HTMLElement | null;
  const back = leaves[high - 1].lastElementChild as HTMLElement | null;
  if (!front || !back) return;

  const width = parseFloat(getComputedStyle(leaves[0]).width) || leaves[0].offsetWidth;
  const rigid = low === 0 || high === leaves.length;
  const count = rigid ? 1 : 16;
  const duration = rigid ? 880 : 800;
  const layer = document.createElement("div");
  layer.className = s.turn;
  layer.setAttribute("aria-hidden", "true");
  layer.inert = true;

  const { transforms, shades } = trajetorias(width, count, reverse);
  const animations: Animation[] = [];
  const height = root.offsetHeight;
  const bookWidth = root.offsetWidth;
  const hidden = leaves.slice(low, high);
  hidden.forEach((item) => {
    item.dataset.turning = "true";
  });

  // As duas páginas sob a curva continuam visíveis mesmo após a troca do editor ativo.
  const revealed = [leaves[low - 1]?.lastElementChild, leaves[high]?.firstElementChild];
  revealed.forEach((face) => face?.setAttribute("data-revealing", "true"));

  // No arrasto, a camada editável pertence à origem. Após a troca, pertence ao destino.
  root.dataset.turnDir = reverse ? "prev" : "next";

  const adjacent = high === low + 1;
  const frontBand = prepareFace(front, root, adjacent && back.dataset.visible === "true" ? "left" : undefined);
  const backBand = prepareFace(back, root, adjacent && front.dataset.visible === "true" ? "right" : undefined);

  for (let i = 0; i < count; i++) {
    const band = document.createElement("div");
    band.className = s.band;
    const overlap = i === count - 1 ? 0 : 1.5;
    band.style.width = width / count + overlap + "px";

    for (const face of [front, back]) {
      const slot = document.createElement("div");
      const isFront = face === front;
      // A dobra da lombada nunca vaza para o lado oposto; só as bordas livres podem sobrar.
      const inner = "0px";
      const outer = i === count - 1 ? -width + "px" : "0px";
      slot.style.overflow = "visible";
      slot.style.clipPath = isFront
        ? `inset(-100% ${outer} -100% ${inner})`
        : `inset(-100% ${inner} -100% ${outer})`;

      const index = isFront ? i : count - 1 - i;
      const copy = (isFront ? frontBand : backBand)(
        index === 0 ? -Infinity : (100 * index) / count,
        index === count - 1 ? Infinity : (100 * (index + 1)) / count,
        600 / width,
      );
      copy.style.width = width + "px";
      copy.style.left =
        (isFront
          ? (-width * i) / count
          : (-width * (count - 1 - i)) / count + overlap) + "px";
      copy.style.transform = "none";

      // Escurece o próprio papel para não somar sombras nas emendas das faixas.
      slot.append(copy);
      band.append(slot);
      if (typeof copy.animate === "function") {
        animations.push(copy.animate(shades, { duration, fill: "both" }));
      }
    }

    layer.append(band);
    if (typeof band.animate === "function") {
      animations.push(band.animate(transforms[i], { duration, fill: "both" }));
    }
  }

  if (!animations.length) {
    hidden.forEach((item) => delete item.dataset.turning);
    revealed.forEach((face) => face?.removeAttribute("data-revealing"));
    delete root.dataset.turnDir;
    return;
  }

  root.append(layer);
  const cleanup = () => {
    animations[0].onfinish = null;
    layer.remove();
    hidden.forEach((item) => delete item.dataset.turning);
    revealed.forEach((face) => face?.removeAttribute("data-revealing"));
    animations.forEach((anim) => anim.cancel());
    delete root.dataset.turnDir;
  };
  return { animations, duration, cleanup, width: bookWidth, height };
}

type Drag = {
  id: number;
  start: number;
  direction: number;
  progress: number;
  motion?: ReturnType<typeof animateTurn>;
};

type Handoff = {
  from: number;
  to: number;
  motion: NonNullable<ReturnType<typeof animateTurn>>;
};

export function rotationFactor(degrees: number) {
  const angle = degrees * Math.PI / 180;
  return Math.abs(Math.cos(angle)) + Math.abs(Math.sin(angle));
}

// Uma figura girada pode ocupar até a diagonal do quadrado. Reserva espaço na
// mesa sem alterar a posição salva e sem depender da folha que está por cima.
function fitStickers(root: HTMLElement, entry?: DiaryEntry) {
  const cols = Number(getComputedStyle(root).getPropertyValue("--spread-cols")) || 2;
  const width = root.offsetWidth;
  const height = root.offsetHeight;
  let horizontal = 0;
  let vertical = 0;
  for (const sheet of sheets(entry)) {
    for (const item of sheet.stickers ?? []) {
      const half = item.size / (200 * cols);
      const radius = half * rotationFactor(item.angle);
      const x = item.x / 100 + half;
      const y = item.y / 100 * height + half * width;
      horizontal = Math.max(horizontal, radius - Math.max(0, Math.min(x, 1 - x)));
      vertical = Math.max(vertical, radius * width - Math.max(0, Math.min(y, height - y)));
    }
  }
  root.style.setProperty("--book-width", width + "px");
  root.style.setProperty("--edge-limit", 100 / (1 + 2 * horizontal) + "%");
  root.style.setProperty("--edge-height", Math.ceil(vertical) + "px");
}

export function useFolhas(
  page: number,
  turn: (target: number) => void,
  flap: boolean,
  backCover: number,
  entry?: DiaryEntry,
) {
  const book = useRef<HTMLDivElement>(null);
  const previous = useRef(page);
  const drag = useRef<Drag | null>(null);
  const handoff = useRef<Handoff | null>(null);
  const suppressClick = useRef(false);
  const running = useRef<ReturnType<typeof animateTurn>>(undefined);

  useLayoutEffect(() => {
    const root = book.current;
    const from = previous.current;
    previous.current = page;
    if (!root) return;
    delete root.dataset.dragging;

    // Limpa qualquer arraste pendente caso a página mude por botão/teclado durante o arraste.
    if (drag.current?.motion) {
      drag.current.motion.cleanup();
      drag.current = null;
    }

    const pending = handoff.current;
    handoff.current = null;
    let motion: ReturnType<typeof animateTurn>;
    if (pending && pending.from === from && pending.to === page) {
      motion = pending.motion;
    } else {
      pending?.motion.cleanup();
      motion = from !== page ? animateTurn(root, from, page) : undefined;
    }

    if (motion) {
      root.dataset.turnDir = from > page ? "next" : "prev";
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
      drag.current?.motion?.cleanup();
      drag.current = null;
      delete root.dataset.dragging;
      if (!handoff.current) delete root.dataset.turnDir;
    };
  }, [page]);

  // As faixas usam coordenadas em pixels. Ao mudar a escala, volta ao papel real.
  useLayoutEffect(() => {
    const root = book.current;
    if (!root || typeof ResizeObserver === "undefined") return;
    const update = () => {
      const width = root.offsetWidth;
      const height = root.offsetHeight;
      fitStickers(root, entry);
      const motion = running.current ?? drag.current?.motion;
      if (!motion || (width === motion.width && height === motion.height)) return;
      running.current?.cleanup();
      running.current = undefined;
      drag.current?.motion?.cleanup();
      drag.current = null;
      delete root.dataset.dragging;
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(root);
    return () => observer.disconnect();
  }, [entry]);

  // Garante limpeza de eventual handoff pendente ao desmontar o volume.
  useLayoutEffect(() => {
    return () => {
      handoff.current?.motion.cleanup();
      handoff.current = null;
    };
  }, []);

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    suppressClick.current = false;
    if (e.pointerType !== "mouse" || e.button !== 0 || flap || running.current || drag.current) return;
    const root = e.currentTarget;
    const firstLeaf = root.querySelector<HTMLElement>("." + s.leaf);
    if (!firstLeaf?.offsetWidth) return;
    const target = e.target as Element;
    const sticker = target.closest<HTMLElement>(inactiveSticker);
    if (!sticker && target.closest("textarea,input,select,button:not(." + s.cover + ")")) return;
    const face = target.closest("section");
    if (!sticker && !face) return;
    const left = sticker ? sticker.dataset.side === "left" : face?.classList.contains(s.back);
    const direction = left ? -1 : 1;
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
    drag.current = null;
    delete e.currentTarget.dataset.dragging;
    if (!cancel && d.progress >= 0.23) {
      if (d.motion) {
        handoff.current = { from: page, to: page + d.direction, motion: d.motion };
      }
      turn(page + d.direction);
      return;
    }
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
