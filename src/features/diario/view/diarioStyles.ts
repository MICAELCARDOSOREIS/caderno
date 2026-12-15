import base from "../diario.module.css";
import folhas from "../diarioFolhas.module.css";
import estante from "../diarioEstante.module.css";

const styles: Record<string, string> = {};
for (const moduleStyles of [base, folhas, estante]) {
  for (const [name, value] of Object.entries(moduleStyles)) {
    styles[name] = styles[name] ? `${styles[name]} ${value}` : value;
  }
}

export function cssSelector(token: string): string {
  return token
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((cls) => `.${cls}`)
    .join("");
}

export function hasCssClass(el: Element | null | undefined, token: string): boolean {
  if (!el) return false;
  return token
    .trim()
    .split(/\s+/)
    .some((cls) => Boolean(cls) && el.classList.contains(cls));
}

const styleProxy = new Proxy(styles, {
  get(target, prop) {
    if (typeof prop !== "string") return undefined;
    if (prop in target) return target[prop];
    return typeof base[prop] === "string" ? base[prop] : prop;
  },
});

export default styleProxy;
