import { afterEach, describe, expect, it } from "vitest";
import { decryptAtRest, encryptAtRest } from "./crypto";

describe("crypto (AES-256-GCM at rest)", () => {
  const originalKey = process.env.CADERNO_DATA_KEY;

  afterEach(() => {
    if (originalKey === undefined) {
      delete process.env.CADERNO_DATA_KEY;
    } else {
      process.env.CADERNO_DATA_KEY = originalKey;
    }
  });

  it("cifra e decifra payload com CADERNO_DATA_KEY", () => {
    process.env.CADERNO_DATA_KEY = "chave-secreta-de-teste-caderno";
    const plain = JSON.stringify({ tasks: ["Revisar"], user: "Micael" });

    const encrypted = encryptAtRest(plain);
    expect(encrypted.startsWith("enc:v1:")).toBe(true);
    expect(encrypted).not.toContain("Micael");

    expect(decryptAtRest(encrypted)).toBe(plain);
  });

  it("lê dados legados em texto plano mesmo quando CADERNO_DATA_KEY está ativa", () => {
    process.env.CADERNO_DATA_KEY = "chave-secreta-de-teste-caderno";
    const legacy = '{"tasks":[]}';
    expect(decryptAtRest(legacy)).toBe(legacy);
  });

  it("falha ao decifrar com chave incorreta", () => {
    process.env.CADERNO_DATA_KEY = "chave-a";
    const encrypted = encryptAtRest("segredo");

    process.env.CADERNO_DATA_KEY = "chave-b";
    expect(() => decryptAtRest(encrypted)).toThrow();
  });
});
