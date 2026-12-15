import base from "../board.module.css";
import blocks from "../boardBlocks.module.css";
import maps from "../boardMap.module.css";

// Alguns seletores responsivos combinam classes de módulos diferentes.
const styles: Record<string, string> = {};
for (const moduleStyles of [base, blocks, maps]) {
  for (const [name, value] of Object.entries(moduleStyles)) {
    styles[name] = styles[name] ? `${styles[name]} ${value}` : value;
  }
}

const styleProxy = new Proxy(styles, {
  get(target, prop) {
    if (typeof prop !== "string") return undefined;
    if (prop in target) return target[prop];
    return typeof base[prop] === "string" ? base[prop] : prop;
  },
});

export default styleProxy;
