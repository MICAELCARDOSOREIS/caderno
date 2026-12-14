/* eslint-disable @typescript-eslint/no-require-imports */
const JSDOMEnvironment = require("jest-environment-jsdom").default;

class CadernoJsdomEnvironment extends JSDOMEnvironment {
  async setup() {
    await super.setup();
    const webGlobals = [
      "fetch",
      "Headers",
      "Request",
      "Response",
      "ReadableStream",
      "TransformStream",
      "WritableStream",
      "TextEncoder",
      "TextDecoder",
      "structuredClone",
    ];
    for (const key of webGlobals) {
      if (typeof this.global[key] === "undefined" && typeof globalThis[key] !== "undefined") {
        this.global[key] = globalThis[key];
      }
    }
    if (globalThis.crypto && (!this.global.crypto || typeof this.global.crypto.randomUUID !== "function")) {
      Object.defineProperty(this.global, "crypto", {
        value: globalThis.crypto,
        configurable: true,
        writable: true,
      });
    }
  }
}

module.exports = CadernoJsdomEnvironment;
