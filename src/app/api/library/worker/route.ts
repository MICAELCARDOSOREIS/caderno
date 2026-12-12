import { readFile } from "node:fs/promises";

export async function GET() {
  const code = await readFile(
    process.cwd() + "/node_modules/pdfjs-dist/build/pdf.worker.min.mjs",
    "utf8",
  );
  return new Response(code, { headers: { "Content-Type": "text/javascript" } });
}
