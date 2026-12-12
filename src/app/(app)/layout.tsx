"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useCaderno } from "@/shared/lib/caderno-store";

export default function AppGroupLayout({ children }: { children: React.ReactNode }) {
  const { hydrated, state } = useCaderno();
  const router = useRouter();
  useEffect(() => {
    if (hydrated && !state.user.authenticated) router.replace("/entrar");
  }, [hydrated, state.user.authenticated, router]);

  if (!hydrated || !state.user.authenticated) {
    return <p role="status" className="p-6 text-center">Carregando o Caderno…</p>;
  }
  return <>{children}</>;
}
