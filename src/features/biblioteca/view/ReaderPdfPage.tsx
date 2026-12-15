"use client";

import { useEffect, useRef, useState } from "react";
import type { LoadedPdfDocument } from "../viewmodel/useLibraryReaderViewModel";

export function ReaderPdfPage({
  pdf,
  page,
  zoom,
}: {
  pdf: LoadedPdfDocument;
  page: number;
  zoom: number;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let alive = true;
    let cancel: (() => void) | undefined;
    setError(false);
    pdf
      .getPage(page)
      .then(async (current) => {
        const target = canvas.current;
        if (!alive || !target) return;
        const size = current.getViewport({ scale: 1 });
        const scale = Math.min(2400 / size.width, 3400 / size.height);
        const view = current.getViewport({ scale });
        target.width = view.width;
        target.height = view.height;
        const task = current.render({ canvas: target, viewport: view });
        cancel = () => task.cancel();
        await task.promise;
      })
      .catch(() => {
        if (alive) setError(true);
      });
    return () => {
      alive = false;
      cancel?.();
    };
  }, [pdf, page]);

  return (
    <div className="mx-auto max-w-[56rem]">
      {error && (
        <p role="alert">
          Página indisponível. Tente outra página ou baixe o original.
        </p>
      )}
      <canvas
        ref={canvas}
        hidden={error}
        className="mx-auto block max-w-none bg-white"
        aria-label={`PDF, página ${page}`}
        style={{ width: zoom + "%" }}
      />
    </div>
  );
}
