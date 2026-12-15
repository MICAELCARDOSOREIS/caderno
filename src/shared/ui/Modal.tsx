"use client";

import React, { useEffect, useRef, useId } from "react";
import { X } from "lucide-react";

interface ModalProps {
  wide?: boolean;
  drawer?: boolean | "left" | "right";
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}

export function Modal({
  wide,
  drawer,
  open,
  onClose,
  title,
  subtitle,
  children,
}: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (!open || !dialog) return;
    const previous = document.activeElement;
    if (dialog.showModal) dialog.showModal();
    else dialog.setAttribute("open", "");
    dialog.querySelector<HTMLElement>("input, textarea, select")?.focus();
    return () => {
      dialog.close?.();
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const isDrawer = Boolean(drawer);
  const sizeClass = wide
    ? "max-w-6xl"
    : drawer === "left"
      ? "mr-auto h-full max-w-sm"
      : isDrawer
        ? "ml-auto h-full max-w-2xl"
        : "max-w-md";

  return (
    <dialog ref={ref}
      onKeyDown={event => {
        if (event.key !== "Tab") return;
        const items = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(
          'button, a[href], input, textarea, select, [tabindex]'
        )).filter(item => item.tabIndex >= 0 && !item.matches(":disabled") && item.getClientRects().length);
        const first = items[0];
        const last = items.at(-1);
        if (document.activeElement === (event.shiftKey ? first : last)) {
          event.preventDefault();
          (event.shiftKey ? last : first)?.focus();
        }
      }}
      className="fixed inset-0 m-auto w-full max-w-none max-h-none h-dvh bg-transparent text-inherit open:flex items-center justify-center p-4 backdrop:bg-black/70 backdrop:backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={onClose}
    >
      <div
        className={`${sizeClass} max-h-[calc(100dvh-2rem)] w-full ${isDrawer ? "flex flex-col overflow-hidden" : "overflow-y-auto overscroll-contain"} rounded-2xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] p-4 sm:p-6 text-[var(--text-dark-primary)] shadow-2xl`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-start justify-between gap-4">
          <div>
            <h2 id={titleId} className="text-xl font-semibold">
              {title}
            </h2>
            {subtitle ? (
              <p className="mt-1 text-sm text-[var(--text-dark-secondary)]">
                {subtitle}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modal"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--surface-dark-elevated)] text-[var(--text-dark-secondary)] hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className={isDrawer ? "mt-5 min-h-0 flex-1 overflow-y-auto overscroll-contain pr-1" : "mt-5"}>{children}</div>
      </div>
    </dialog>
  );
}
