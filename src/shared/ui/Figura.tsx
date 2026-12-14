import { isImageArt, stickerImageUrl, type Art } from "@/shared/types/diary";

export const figures = ["Farol", "Polvo leitor", "Gato com café", "Montanhas"];
export const artName = (art: Art) => (typeof art === "number" ? figures[art] : art.label);

export function Figura({ art }: { art: Art }) {
  if (typeof art === "number") {
    return (
      <span
        role="img"
        aria-label={artName(art)}
        style={{
          display: "block",
          width: "100%",
          aspectRatio: 1,
          backgroundImage: "url(/diario/figuras.webp)",
          backgroundSize: "200% 200%",
          backgroundPosition: (art % 2) * 100 + "% " + Math.floor(art / 2) * 100 + "%",
        }}
      />
    );
  }
  if (isImageArt(art)) {
    return (
      /* eslint-disable-next-line @next/next/no-img-element */
      <img
        src={stickerImageUrl(art.id)}
        alt={art.label}
        draggable={false}
        decoding="async"
        style={{
          display: "block",
          width: "100%",
          aspectRatio: 1,
          objectFit: "contain",
          userSelect: "none",
        }}
      />
    );
  }
  return (
    <svg
      viewBox="-5 -5 110 110"
      role="img"
      aria-label={art.label}
      width="100%"
      strokeLinejoin="round"
      strokeLinecap="round"
      style={{ display: "block", aspectRatio: 1 }}
    >
      {art.paths.map(({ d }, i) => (
        <path key={`outline-${i}`} d={d} stroke="white" strokeWidth="7" fill="white" />
      ))}
      {art.paths.map(({ d, fill }, i) => (
        <path key={`fill-${i}`} d={d} fill={fill} />
      ))}
    </svg>
  );
}
