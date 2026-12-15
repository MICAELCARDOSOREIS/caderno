"use client";

import { createContext, useContext, type ReactNode } from "react";
import {
  usePreviewItemsViewModel,
  type PreviewItemsViewModel,
} from "../viewmodel/useInteractivePreviewViewModel";

const PreviewContext = createContext<PreviewItemsViewModel | null>(null);

export function PreviewProvider({ children }: { children: ReactNode }) {
  const items = usePreviewItemsViewModel();
  return <PreviewContext.Provider value={items}>{children}</PreviewContext.Provider>;
}

export function useOptionalPreview() {
  return useContext(PreviewContext);
}

export function usePreview() {
  const items = useContext(PreviewContext);
  if (!items) throw new Error("A prévia precisa de PreviewProvider");
  return items;
}
