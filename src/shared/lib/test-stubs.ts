const originalGlobals = new Map<string, PropertyDescriptor | undefined>();
const originalEnvs = new Map<string, string | undefined>();

export function stubGlobal(name: string, value: unknown): void {
  if (!originalGlobals.has(name)) {
    originalGlobals.set(name, Object.getOwnPropertyDescriptor(globalThis, name));
  }
  Object.defineProperty(globalThis, name, {
    value,
    writable: true,
    configurable: true,
    enumerable: true,
  });
}

export function unstubAllGlobals(): void {
  for (const [name, descriptor] of originalGlobals.entries()) {
    if (descriptor === undefined) {
      delete (globalThis as Record<string, unknown>)[name];
    } else {
      Object.defineProperty(globalThis, name, descriptor);
    }
  }
  originalGlobals.clear();
}

export function stubEnv(name: string, value: string): void {
  if (!originalEnvs.has(name)) {
    originalEnvs.set(name, process.env[name]);
  }
  process.env[name] = value;
}

export function unstubAllEnvs(): void {
  for (const [name, value] of originalEnvs.entries()) {
    if (value === undefined) {
      delete process.env[name];
    } else {
      process.env[name] = value;
    }
  }
  originalEnvs.clear();
}
