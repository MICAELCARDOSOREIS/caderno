"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import styles from "./landingStyles";

const MOBILE_LINKS = [
  { href: "#previa", label: "Prévia", isRoute: false },
  { href: "#recursos", label: "Recursos", isRoute: false },
  { href: "#como-funciona", label: "Como funciona", isRoute: false },
  { href: "#sistema-de-cores", label: "Cores", isRoute: false },
  { href: "/ajuda", label: "Ajuda", isRoute: true },
] as const;

/**
 * Menu de navegação responsivo exibido apenas em telas menores que 900px.
 */
export function MobileNav() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open]);

  return (
    <div className={styles.mobileMenuWrap}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls="landing-mobile-menu"
        aria-label={open ? "Fechar menu" : "Abrir menu"}
        onClick={() => setOpen((prev) => !prev)}
        className={styles.mobileMenuBtn}
      >
        {open ? <X size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />}
      </button>

      {open && (
        <nav
          id="landing-mobile-menu"
          aria-label="Menu mobile"
          className={styles.mobileMenuPanel}
        >
          {MOBILE_LINKS.map((item) =>
            item.isRoute ? (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className={styles.mobileMenuLink}
              >
                {item.label}
              </Link>
            ) : (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className={styles.mobileMenuLink}
              >
                {item.label}
              </a>
            ),
          )}
        </nav>
      )}
    </div>
  );
}
