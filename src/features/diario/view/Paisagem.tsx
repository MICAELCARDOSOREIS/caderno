// Gravura da capa e do selo postal, nas cores do papel e da tinta.
export function Paisagem() {
  return (
    <svg aria-hidden="true" viewBox="0 0 320 172" fill="none" stroke="currentColor" strokeWidth="1.1">
      <path d="M20 141a140 140 0 0 1 280 0M27 141a133 133 0 0 1 266 0" strokeDasharray="1 4" />
      <circle cx="160" cy="72" r="28" fill="currentColor" />
      {Array.from({ length: 29 }, (_, i) => (
        <path key={i} transform={"rotate(" + (i * 9 - 126) + " 160 72)"} d={i % 2 ? "M160 38V29" : "M160 38V20"} />
      ))}
      <path d="M6 130 65 80 81 95 106 67 167 120 212 79 229 94 253 70 314 130M31 110 66 96 80 104 106 67 94 96 123 85 115 98 167 120M183 107 211 93 212 79 242 107 253 70 274 104 262 96 300 119" />
      {Array.from({ length: 9 }, (_, i) => (
        <path key={i} transform={"translate(0 " + i * 3 + ")"} d="M12 129Q64 91 128 123T304 122" opacity={1 - i * 0.065} />
      ))}
      {[13, 29, 40, 69, 237, 262, 283, 302].map((x, i) => (
        <path
          key={x}
          transform={"translate(" + x + " 149) scale(" + (0.55 + ((i * 7) % 5) * 0.16) + ")"}
          fill="currentColor"
          d="M0 0v-49l-7 17h4l-7 13h5l-10 14h30L5-19h5L3-32h4L0-49"
        />
      ))}
      <path d="M5 150H315M78 157H242M113 164H207M37 62h14m-7-7v14M265 39h12m-6-6v12M88 26h8m-4-4v8" />
    </svg>
  );
}
