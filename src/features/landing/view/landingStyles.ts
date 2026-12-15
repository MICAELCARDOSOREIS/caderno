import base from "../components/landing.module.css";
import showcase from "../components/landingShowcase.module.css";

const styles: Record<string, string> = {};
for (const moduleStyles of [base, showcase]) {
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
