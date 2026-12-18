import React from "react";

export type GarmentKind = "dress" | "skirt" | "trousers" | "shirt" | "jacket" | "home";

/** Тип изделия по слагу или названию категории. Для неизвестной категории — null, а не случайный рисунок. */
export function resolveGarmentKind(...hints: Array<string | null | undefined>): GarmentKind | null {
  const text = hints.filter(Boolean).join(" ").toLowerCase();
  if (/plat|dress|плать|сарафан/.test(text)) return "dress";
  if (/yubk|юбк/.test(text)) return "skirt";
  if (/bryuk|short|брюк|шорт/.test(text)) return "trousers";
  if (/zhaket|palto|verkhn|verhn|жакет|пальто|жилет|тренч|куртк/.test(text)) return "jacket";
  if (/domash|pizh|pizam|trikotazh|домаш|пижам/.test(text)) return "home";
  if (/bluz|rubash|top|блуз|рубаш|топ/.test(text)) return "shirt";
  return null;
}

const SHAPES: Record<GarmentKind, { body: string; detail: string }> = {
  dress: {
    body: "M44 14 C48 22 72 22 76 14 L84 18 L80 40 L78 62 L98 142 C76 149 44 149 22 142 L42 62 L40 40 L36 18 Z",
    detail: "M42 62 C52 66 68 66 78 62 M60 66 V146 M48 70 L42 144 M72 70 L78 144",
  },
  skirt: {
    body: "M38 24 H82 L84 34 L100 138 C78 146 42 146 20 138 L36 34 Z",
    detail: "M36 34 H84 M50 34 L49 56 M70 34 L71 56 M60 34 V142",
  },
  trousers: {
    body: "M38 16 H82 L85 28 L92 146 H68 L60 62 L52 146 H28 L35 28 Z",
    detail: "M35 28 H85 M60 28 V62 M60 30 C70 38 69 50 62 56 M40 146 L46 40 M80 146 L74 40",
  },
  shirt: {
    body: "M46 24 L60 32 L74 24 L90 32 L108 84 L96 90 L86 62 V136 H34 V62 L24 90 L12 84 L30 32 Z",
    detail: "M60 32 V136 M46 24 L52 40 L60 32 L68 40 L74 24 M66 52 H78 V66 H66 Z M96 90 L94 83 M24 90 L26 83",
  },
  jacket: {
    body: "M44 18 L60 26 L76 18 L94 28 L108 104 L94 107 L86 68 L90 142 H30 L34 68 L26 107 L12 104 L26 28 Z",
    detail: "M44 18 L40 46 L58 76 L60 142 M76 18 L80 46 L58 76 M38 96 H52 V101 H38 Z M68 96 H82 V101 H68 Z M65 84 h.1 M65 108 h.1",
  },
  home: {
    body: "M44 14 C50 20 70 20 76 14 L92 22 L102 48 L90 54 L84 44 V82 H36 V44 L30 54 L18 48 L28 22 Z M38 92 H82 L88 148 H64 L60 112 L56 148 H32 Z",
    detail: "M60 18 V82 M38 98 H82 M42 56 H54 V68 H42 Z",
  },
};

/** Контурный рисунок изделия. Это обозначение категории, а не изображение конкретной модели. */
export function GarmentArt({ kind, className = "" }: { kind: GarmentKind | null; className?: string }) {
  if (!kind) {
    return (
      <svg viewBox="0 0 120 160" fill="none" className={className} aria-hidden="true">
        <path d="M34 22 H86 V96 C86 118 74 138 60 138 C46 138 34 118 34 96 Z" stroke="currentColor" strokeWidth="2" />
        <path d="M60 40 V118 M54 48 L60 40 L66 48 M54 110 L60 118 L66 110" stroke="currentColor" strokeWidth="1.5" />
      </svg>
    );
  }
  const shape = SHAPES[kind];
  return (
    <svg
      viewBox="0 0 120 160"
      fill="none"
      className={className}
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={shape.body} strokeWidth="2" />
      <path d={shape.detail} strokeWidth="1.2" strokeDasharray="4 3" />
    </svg>
  );
}

const SIZES = [40, 42, 44, 46, 48, 50, 52];
const DASHES = ["", "9 5", "2 4", "12 4 2 4", "", "9 5", "2 4"];

/** Деталь переда с линиями градации: каждый размер — своя линия, как на настоящем листе выкройки. */
function gradedFront(step: number): string {
  const g = step * 9;
  const x = (v: number, k = 1) => v + g * k;
  const top = 70 - g * 0.55;
  return [
    `M 90 ${top + 46}`,
    `C ${x(112, 0.2)} ${top + 44} ${x(134, 0.35)} ${top + 26} ${x(142, 0.35)} ${top}`,
    `L ${x(228, 0.7)} ${top + 26}`,
    `C ${x(206, 0.75)} ${top + 66} ${x(214, 0.9)} ${top + 104} ${x(252)} ${top + 122}`,
    `C ${x(246)} 250 ${x(232)} 278 ${x(230)} 306`,
    `C ${x(232)} 346 ${x(262)} 372 ${x(268)} 420`,
    `L ${x(282, 1.1)} ${566 + g * 0.5}`,
    `C ${x(220, 0.6)} ${578 + g * 0.5} 150 ${582 + g * 0.5} 90 ${582 + g * 0.5}`,
    "Z",
  ].join(" ");
}

export function GradedPatternSheet({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="60 20 400 625" className={className} role="img" aria-label="Лист выкройки: деталь переда с линиями размеров с 40 по 52">
      <g fill="none" stroke="#ffffff" strokeLinejoin="round">
        {SIZES.map((size, i) => (
          <path
            key={size}
            d={gradedFront(i)}
            strokeWidth={i === 2 ? 4 : 1.6}
            stroke={i === 2 ? "#FFD54A" : "#ffffff"}
            strokeOpacity={i === 2 ? 1 : 0.75}
            strokeDasharray={i === 2 ? "" : DASHES[i]}
          />
        ))}
        {/* Долевая нить и вытачка */}
        <path d="M150 250 V500 M143 262 L150 248 L157 262 M143 488 L150 502 L157 488" strokeWidth="2" />
        <path d="M196 306 L204 236 L212 306 L204 372 Z" strokeWidth="1.6" strokeDasharray="6 4" />
        {/* Контрольный квадрат */}
        <rect x="352" y="60" width="72" height="72" strokeWidth="2" stroke="#FFD54A" />
      </g>
      <g fill="#ffffff" fontSize="15" fontWeight="600">
        {SIZES.map((size, i) => (
          <text key={size} x={96 + i * 33} y={628} fill={i === 2 ? "#FFD54A" : "#ffffff"}>
            {size}
          </text>
        ))}
        <text x="166" y="478" transform="rotate(-90 166 478)" fontSize="14" fontWeight="500">
          долевая нить
        </text>
        <text x="106" y="200" fontSize="14" fontWeight="500" transform="rotate(90 106 200)">
          сгиб
        </text>
        <text x="352" y="154" fontSize="14" fill="#FFD54A">
          10 × 10 см
        </text>
      </g>
    </svg>
  );
}
