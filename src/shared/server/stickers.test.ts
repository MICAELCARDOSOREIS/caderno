/** @jest-environment node */
import { NextRequest } from "next/server";
import sharp from "sharp";
import { DELETE as deleteStickerRoute } from "@/app/api/diario/figuras/[id]/route";
import { stubEnv, stubGlobal, unstubAllEnvs, unstubAllGlobals } from "@/shared/lib/test-stubs";
import { COOKIE, getDb, digest } from "./session";
import {
  NVIDIA_FLUX_DEV_URL,
  NVIDIA_FLUX_SCHNELL_URL,
  buildStickerPrompt,
  detectImageProtocol,
  generateStickerImageBuffer,
  isValidImageMagic,
  parseStickerRequest,
  processStickerImage,
  stickerWebpToPng,
} from "./stickers";
import {
  deleteUserSticker,
  getUserSticker,
  listUserStickers,
  saveUserSticker,
} from "./stickers-store";

async function makeSyntheticStickerJpg(): Promise<Buffer> {
  // Simula um adesivo die-cut: fundo escuro #161616, borda creme #F5F0E1 e centro roxo #7B5EA7.
  const width = 200;
  const height = 200;
  const raw = Buffer.alloc(width * height * 3);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 3;
      const dist = Math.hypot(x - 100, y - 100);
      if (dist <= 50) {
        // Centro colorido (com olho escuro no meio para garantir que flood-fill não vaze para dentro!)
        const eye = Math.hypot(x - 90, y - 92) <= 7;
        raw[idx] = eye ? 18 : 123;
        raw[idx + 1] = eye ? 18 : 94;
        raw[idx + 2] = eye ? 18 : 167;
      } else if (dist <= 65) {
        // Borda creme die-cut
        raw[idx] = 245;
        raw[idx + 1] = 240;
        raw[idx + 2] = 225;
      } else {
        // Fundo escuro sólido
        raw[idx] = 22;
        raw[idx + 1] = 22;
        raw[idx + 2] = 22;
      }
    }
  }
  return sharp(raw, { raw: { width, height, channels: 3 } }).jpeg({ quality: 90 }).toBuffer();
}

describe("Motor de figurinhas retrô risograph", () => {
  beforeEach(() => {
    stubEnv("CADERNO_DB_PATH", ":memory:");
  });

  afterEach(() => {
    unstubAllGlobals();
    unstubAllEnvs();
  });

  it("identifica estilo die-cut, selo picotado e pôster com texto", () => {
    expect(parseStickerRequest("/figura Gengar retrô")).toEqual({
      subject: "Gengar retrô",
      label: "Gengar retrô",
      style: "die-cut",
    });

    expect(parseStickerRequest("/selo montanhas sob céu estrelado")).toEqual({
      subject: "montanhas sob céu estrelado",
      label: "Montanhas sob céu estrelado",
      style: "selo",
    });

    expect(parseStickerRequest('/poster farol ao entardecer com texto "MARÉ ALTA"')).toEqual({
      subject: "farol ao entardecer",
      label: "Farol ao entardecer",
      style: "poster",
      posterText: "MARÉ ALTA",
    });

    expect(parseStickerRequest("gere uma imagem de figurinha de gato com café")).toEqual({
      subject: "gato com café",
      label: "Gato com café",
      style: "die-cut",
    });
  });

  it("impõe textura risograph, paleta retrô, borda creme e fundo uniforme em todos os estilos", () => {
    const dieCut = buildStickerPrompt({ subject: "smiling purple ghost", style: "die-cut" });
    expect(dieCut).toContain("risograph");
    expect(dieCut).toContain("#F5F0E1");
    expect(dieCut).toContain("die-cut");
    expect(dieCut).toContain("#141414");

    const stamp = buildStickerPrompt({ subject: "starry mountains", style: "selo" });
    expect(stamp).toContain("risograph");
    expect(stamp).toContain("perforated warm cream (#F5F0E1) postage stamp border");

    const poster = buildStickerPrompt({
      subject: "coastal lighthouse",
      style: "poster",
      posterText: "MARÉ ALTA",
    });
    expect(poster).toContain("travel poster");
    expect(poster).toContain("MARÉ ALTA");
  });

  it("recorta fundo sólido para transparência preservando detalhes escuros internos e exporta PNG", async () => {
    const jpg = await makeSyntheticStickerJpg();
    expect(isValidImageMagic(jpg)).toBe(true);

    const webp = await processStickerImage(jpg);
    expect(isValidImageMagic(webp)).toBe(true);

    const { data, info } = await sharp(webp).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    expect(info.width).toBeGreaterThan(100);
    expect(info.height).toBeGreaterThan(100);
    // Canto externo deve ser transparente
    expect(data[3]).toBe(0);
    // Centro (e olho escuro interno) devem permanecer 100% opacos
    const centerIdx = (Math.floor(info.height / 2) * info.width + Math.floor(info.width / 2)) * 4;
    expect(data[centerIdx + 3]).toBe(255);

    const png = await stickerWebpToPng(webp);
    expect(png.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))).toBe(true);
  });

  it("rejeita bytes que não são imagem válida", async () => {
    await expect(processStickerImage(Buffer.from("<svg>alert(1)</svg>"))).rejects.toThrow(
      "INVALID_IMAGE_BYTES",
    );
  });

  it("detecta protocolo NVIDIA NIM vs OpenAI e usa fallback schnell", async () => {
    expect(detectImageProtocol(NVIDIA_FLUX_DEV_URL)).toBe("nvidia-nim");
    expect(detectImageProtocol("https://api.openai.com/v1/images/generations")).toBe("openai-images");

    const sampleJpg = await makeSyntheticStickerJpg();
    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(
        Response.json({
          artifacts: [{ base64: sampleJpg.toString("base64"), finishReason: "SUCCESS" }],
        }),
      );
    stubGlobal("fetch", fetchMock);

    const result = await generateStickerImageBuffer({
      target: {
        endpoint: NVIDIA_FLUX_DEV_URL,
        fallbackEndpoint: NVIDIA_FLUX_SCHNELL_URL,
        apiKey: "nvapi-test",
        protocol: "nvidia-nim",
      },
      prompt: "retro sticker",
      signal: AbortSignal.timeout(10_000),
    });

    expect(isValidImageMagic(result)).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0][0]).toBe(NVIDIA_FLUX_DEV_URL);
    expect(fetchMock.mock.calls[1][0]).toBe(NVIDIA_FLUX_SCHNELL_URL);
  });

  it("armazena, lista, isola por conta e remove figurinhas no SQLite", async () => {
    const conn = await getDb();
    await conn.run(
      "INSERT INTO users (id, email, name, salt, hash, data, revision) VALUES ('u1', 'u1@example.com', 'U1', 's', ?, '{}', 0) ON CONFLICT(id) DO NOTHING",
      [Buffer.from([0])],
    );
    await conn.run(
      "INSERT INTO users (id, email, name, salt, hash, data, revision) VALUES ('u2', 'u2@example.com', 'U2', 's', ?, '{}', 0) ON CONFLICT(id) DO NOTHING",
      [Buffer.from([0])],
    );

    const webp = await processStickerImage(await makeSyntheticStickerJpg());
    const saved = await saveUserSticker("u1", { data: webp, label: "Gengar retrô", style: "die-cut" });
    expect(saved.kind).toBe("image");
    expect(saved.id).toMatch(/^[0-9a-f]{64}$/);

    // Conta u1 vê e lê; conta u2 não acessa
    expect((await getUserSticker("u1", saved.id))?.label).toBe("Gengar retrô");
    expect(await getUserSticker("u2", saved.id)).toBeNull();
    expect(await listUserStickers("u1")).toHaveLength(1);
    expect(await listUserStickers("u2")).toHaveLength(0);

    expect(await deleteUserSticker("u2", saved.id)).toBe(false);
    expect(await deleteUserSticker("u1", saved.id)).toBe(true);
    expect(await getUserSticker("u1", saved.id)).toBeNull();
  });

  it("cifra binário da figurinha em repouso com CADERNO_DATA_KEY mantendo leitura de BLOB legado", async () => {
    const conn = await getDb();
    await conn.run(
      "INSERT INTO users (id, email, name, salt, hash, data, revision) VALUES ('u-enc', 'u-enc@example.com', 'Enc', 's', ?, '{}', 0) ON CONFLICT(id) DO NOTHING",
      [Buffer.from([0])],
    );

    const webpA = await processStickerImage(await makeSyntheticStickerJpg());
    const legacy = await saveUserSticker("u-enc", { data: webpA, label: "Legado", style: "die-cut" });

    stubEnv("CADERNO_DATA_KEY", "segredo-figuras-teste");
    const webpB = Buffer.concat([webpA, Buffer.from([0x00, 0x01])]);
    const encrypted = await saveUserSticker("u-enc", { data: webpB, label: "Cifrado", style: "selo" });

    const rawRow = (await conn.get<{ data: Uint8Array }>(
      "SELECT data FROM diary_stickers WHERE owner = ? AND id = ?",
      ["u-enc", encrypted.id],
    ))!;
    expect(Buffer.from(rawRow.data).subarray(0, 8).toString("ascii")).toBe("CADENC1\0");

    // Lê tanto o BLOB cifrado quanto o legado em claro sem perda de bytes.
    expect((await getUserSticker("u-enc", encrypted.id))?.data.equals(webpB)).toBe(true);
    expect((await getUserSticker("u-enc", legacy.id))?.data.equals(webpA)).toBe(true);
  });

  it("bloqueia DELETE de figurinha com Origin cruzado e aceita mesma origem", async () => {
    const conn = await getDb();
    const token = "tok-origin-check";
    await conn.run(
      "INSERT INTO users (id, email, name, salt, hash, data, revision) VALUES ('u-csrf', 'u-csrf@example.com', 'CSRF', 's', ?, '{}', 0) ON CONFLICT(id) DO NOTHING",
      [Buffer.from([0])],
    );
    await conn.run(
      "INSERT INTO sessions (digest, user_id, expires) VALUES (?, 'u-csrf', ?) ON CONFLICT(digest) DO UPDATE SET user_id = excluded.user_id, expires = excluded.expires",
      [digest(token), Date.now() + 60_000],
    );

    const webp = await processStickerImage(await makeSyntheticStickerJpg());
    const saved = await saveUserSticker("u-csrf", { data: webp, label: "Teste CSRF", style: "die-cut" });

    const crossOrigin = new NextRequest(`http://localhost/api/diario/figuras/${saved.id}`, {
      method: "DELETE",
      headers: {
        cookie: `${COOKIE}=${token}`,
        origin: "https://evil.example",
      },
    });
    expect((await deleteStickerRoute(crossOrigin, { params: Promise.resolve({ id: saved.id }) })).status).toBe(403);
    expect(await getUserSticker("u-csrf", saved.id)).not.toBeNull();

    const sameOrigin = new NextRequest(`http://localhost/api/diario/figuras/${saved.id}`, {
      method: "DELETE",
      headers: {
        cookie: `${COOKIE}=${token}`,
        origin: "http://localhost",
      },
    });
    expect((await deleteStickerRoute(sameOrigin, { params: Promise.resolve({ id: saved.id }) })).status).toBe(204);
    expect(await getUserSticker("u-csrf", saved.id)).toBeNull();
  });

  it("aceita data URI base64 válida em data[0].url e rejeita data URI SVG sem base64", async () => {
    const sampleJpg = await makeSyntheticStickerJpg();
    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce(
        Response.json({
          data: [{ url: `data:image/jpeg;base64,${sampleJpg.toString("base64")}` }],
        }),
      )
      .mockResolvedValueOnce(
        Response.json({
          data: [{ url: "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg'/>" }],
        }),
      );
    stubGlobal("fetch", fetchMock);

    const ok = await generateStickerImageBuffer({
      target: {
        endpoint: "http://127.0.0.1:20128/v1/images/generations",
        apiKey: "sk-test",
        protocol: "openai-images",
      },
      prompt: "retro cat",
      signal: AbortSignal.timeout(10_000),
    });
    expect(isValidImageMagic(ok)).toBe(true);

    await expect(
      generateStickerImageBuffer({
        target: {
          endpoint: "http://127.0.0.1:20128/v1/images/generations",
          apiKey: "sk-test",
          protocol: "openai-images",
        },
        prompt: "svg injection",
        signal: AbortSignal.timeout(10_000),
      }),
    ).rejects.toThrow();
  });
});
