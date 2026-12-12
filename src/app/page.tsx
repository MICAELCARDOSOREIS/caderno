import Link from "next/link";

export default function HomePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#ffffff] p-8 text-[#111111]">
      <h1 className="text-4xl font-extrabold tracking-tight">CADERNO.</h1>
      <p className="mt-2 text-sm text-[#5c5c5a]">
        Organizador pessoal — fundação F0 pronta.
      </p>
      <Link
        href="/hoje"
        className="mt-6 rounded-full bg-[#111111] px-5 py-2.5 text-sm font-medium text-white"
      >
        Abrir meu Caderno
      </Link>
    </main>
  );
}
