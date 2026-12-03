/**
 * Original, lightweight SVG illustrations for empty states.
 * All shapes use currentColor-free explicit palettes that read well in light and dark mode
 * (soft tints on a translucent backdrop), so no images need to be downloaded.
 */
export type IllustrationKind =
  | "friends" | "feed" | "notifications" | "messages" | "search" | "photos"
  | "groups" | "events" | "market" | "locked" | "error" | "saved" | "video" | "done";

const B = "#1877F2"; // brand
const V = "#8B5CF6"; // violet
const P = "#EC4899"; // pink
const A = "#F59E0B"; // amber
const G = "#10B981"; // green

/** Shared backdrop: soft blob + sparkles. The foreground scene is passed as children. */
function Frame({ children, tint = B }: { children: React.ReactNode; tint?: string }) {
  return (
    <svg viewBox="0 0 200 160" className="h-full w-full" role="img" aria-hidden>
      <defs>
        <radialGradient id={`blob-${tint.slice(1)}`} cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor={tint} stopOpacity="0.22" />
          <stop offset="1" stopColor={tint} stopOpacity="0" />
        </radialGradient>
        <linearGradient id="card-g" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#EEF2FA" />
        </linearGradient>
      </defs>
      <ellipse cx="100" cy="82" rx="92" ry="70" fill={`url(#blob-${tint.slice(1)})`} />
      <ellipse cx="100" cy="146" rx="52" ry="5" fill="#0F172A" opacity="0.08" />
      {/* sparkles */}
      <g fill={A} opacity="0.9">
        <path d="M28 40l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" />
        <path d="M170 30l1.5 3.5 3.5 1.5-3.5 1.5-1.5 3.5-1.5-3.5-3.5-1.5 3.5-1.5z" />
      </g>
      <circle cx="176" cy="96" r="3" fill={P} opacity="0.7" />
      <circle cx="22" cy="104" r="2.5" fill={V} opacity="0.7" />
      <circle cx="152" cy="132" r="2" fill={B} opacity="0.6" />
      {children}
    </svg>
  );
}

function Person({ x, y, s = 1, color, skin = "#FBCFB0" }: { x: number; y: number; s?: number; color: string; skin?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M-24 40c0-16 10.7-26 24-26s24 10 24 26z" fill={color} />
      <circle cx="0" cy="0" r="14" fill={skin} />
      <path d="M-14-2c0-10 6-15 14-15s14 5 14 15c-3-5-8-7-14-7s-11 2-14 7z" fill="#334155" />
    </g>
  );
}

const scenes: Record<IllustrationKind, () => JSX.Element> = {
  friends: () => (
    <Frame>
      <Person x={78} y={74} color={V} />
      <Person x={124} y={70} s={1.1} color={B} skin="#E8B48F" />
      <g transform="translate(150 44)">
        <circle r="14" fill={G} />
        <path d="M0-6v12M-6 0h12" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
      </g>
      <path d="M96 40c-3-4-9-3-9 2 0 4 9 9 9 9s9-5 9-9c0-5-6-6-9-2z" fill={P} />
    </Frame>
  ),
  feed: () => (
    <Frame>
      <rect x="52" y="34" width="96" height="104" rx="12" fill={V} opacity="0.18" transform="rotate(-6 100 86)" />
      <rect x="52" y="30" width="96" height="104" rx="12" fill="url(#card-g)" stroke="#E2E8F0" />
      <circle cx="68" cy="46" r="7" fill={B} />
      <rect x="80" y="42" width="40" height="4" rx="2" fill="#CBD5E1" />
      <rect x="80" y="49" width="24" height="3" rx="1.5" fill="#E2E8F0" />
      <rect x="62" y="60" width="76" height="44" rx="8" fill={B} opacity="0.15" />
      <path d="M66 100l18-20 12 12 10-8 28 16z" fill={B} opacity="0.45" />
      <circle cx="124" cy="72" r="5" fill={A} />
      <rect x="62" y="112" width="60" height="4" rx="2" fill="#CBD5E1" />
      <rect x="62" y="120" width="40" height="4" rx="2" fill="#E2E8F0" />
    </Frame>
  ),
  notifications: () => (
    <Frame tint={A}>
      <g transform="translate(100 82)">
        <path d="M-30 18c6-6 6-14 6-26a24 24 0 0148 0c0 12 0 20 6 26z" fill={A} />
        <path d="M-30 18h60" stroke="#B45309" strokeWidth="4" strokeLinecap="round" />
        <circle cy="26" r="8" fill="#B45309" />
        <rect x="-4" y="-40" width="8" height="8" rx="4" fill="#B45309" />
      </g>
      <text x="138" y="52" fontFamily="system-ui" fontWeight="800" fontSize="16" fill={V}>z</text>
      <text x="150" y="38" fontFamily="system-ui" fontWeight="800" fontSize="12" fill={V} opacity="0.7">z</text>
      <text x="159" y="28" fontFamily="system-ui" fontWeight="800" fontSize="9" fill={V} opacity="0.5">z</text>
    </Frame>
  ),
  messages: () => (
    <Frame>
      <path d="M44 44h74a12 12 0 0112 12v30a12 12 0 01-12 12H70l-16 12v-12h-10a12 12 0 01-12-12V56a12 12 0 0112-12z" fill={B} />
      <circle cx="60" cy="71" r="4" fill="#fff" /><circle cx="76" cy="71" r="4" fill="#fff" /><circle cx="92" cy="71" r="4" fill="#fff" />
      <path d="M156 78H96a10 10 0 00-10 10v22a10 10 0 0010 10h40l14 10v-10h6a10 10 0 0010-10V88a10 10 0 00-10-10z" fill="url(#card-g)" stroke="#E2E8F0" />
      <path d="M118 96c-2-3-7-2-7 2 0 3 7 7 7 7s7-4 7-7c0-4-5-5-7-2z" fill={P} />
    </Frame>
  ),
  search: () => (
    <Frame tint={V}>
      <circle cx="92" cy="74" r="32" fill="url(#card-g)" stroke={V} strokeWidth="8" />
      <path d="M115 98l26 26" stroke={V} strokeWidth="12" strokeLinecap="round" />
      <path d="M78 62a18 18 0 0118-6" stroke={V} strokeOpacity="0.35" strokeWidth="5" strokeLinecap="round" fill="none" />
      <circle cx="146" cy="52" r="6" fill={A} opacity="0.85" />
    </Frame>
  ),
  photos: () => (
    <Frame tint={G}>
      <rect x="58" y="40" width="84" height="80" rx="12" fill={P} opacity="0.2" transform="rotate(8 100 80)" />
      <rect x="54" y="36" width="88" height="84" rx="12" fill="url(#card-g)" stroke="#E2E8F0" />
      <rect x="62" y="44" width="72" height="56" rx="8" fill={G} opacity="0.18" />
      <path d="M62 94l22-24 14 14 10-8 26 18v6a8 8 0 01-8 8H70a8 8 0 01-8-8z" fill={G} opacity="0.6" />
      <circle cx="118" cy="58" r="7" fill={A} />
    </Frame>
  ),
  groups: () => (
    <Frame tint={V}>
      <Person x={64} y={82} s={0.85} color={P} />
      <Person x={136} y={82} s={0.85} color={G} skin="#E8B48F" />
      <Person x={100} y={70} s={1.1} color={V} skin="#D9A17C" />
    </Frame>
  ),
  events: () => (
    <Frame tint={P}>
      <rect x="56" y="38" width="88" height="88" rx="14" fill="url(#card-g)" stroke="#E2E8F0" />
      <path d="M56 52a14 14 0 0114-14h60a14 14 0 0114 14v10H56z" fill={P} />
      <rect x="74" y="30" width="6" height="16" rx="3" fill="#9D174D" /><rect x="120" y="30" width="6" height="16" rx="3" fill="#9D174D" />
      {[0, 1, 2].map((r) => [0, 1, 2, 3].map((c) => (
        <rect key={`${r}${c}`} x={68 + c * 17} y={72 + r * 16} width="11" height="10" rx="3" fill={r === 1 && c === 2 ? B : "#E2E8F0"} />
      )))}
    </Frame>
  ),
  market: () => (
    <Frame tint={G}>
      <path d="M56 62l8-22h72l8 22z" fill={G} />
      <path d="M56 62h88v8a11 11 0 01-22 0 11 11 0 01-22 0 11 11 0 01-22 0 11 11 0 01-22 0z" fill="#059669" />
      <rect x="62" y="78" width="76" height="48" rx="6" fill="url(#card-g)" stroke="#E2E8F0" />
      <rect x="90" y="96" width="20" height="30" rx="3" fill={G} opacity="0.4" />
      <g transform="translate(146 104) rotate(20)">
        <path d="M-12-10h16l10 10-16 16-10-10z" fill={A} /><circle cx="-6" cy="-4" r="2.5" fill="#fff" />
      </g>
    </Frame>
  ),
  locked: () => (
    <Frame tint={V}>
      <path d="M80 70V56a20 20 0 0140 0v14" stroke="#94A3B8" strokeWidth="10" fill="none" strokeLinecap="round" />
      <rect x="66" y="66" width="68" height="58" rx="14" fill={V} />
      <circle cx="100" cy="90" r="7" fill="#fff" /><rect x="97" y="92" width="6" height="16" rx="3" fill="#fff" />
    </Frame>
  ),
  error: () => (
    <Frame tint={P}>
      <rect x="54" y="38" width="92" height="88" rx="14" fill="url(#card-g)" stroke="#E2E8F0" />
      <path d="M78 66l10 10m0-10L78 76M112 66l10 10m0-10l-10 10" stroke={P} strokeWidth="5" strokeLinecap="round" />
      <path d="M80 106c10-10 30-10 40 0" stroke="#94A3B8" strokeWidth="5" fill="none" strokeLinecap="round" />
    </Frame>
  ),
  saved: () => (
    <Frame tint={V}>
      <path d="M72 34h56a8 8 0 018 8v88l-36-22-36 22V42a8 8 0 018-8z" fill={V} />
      <path d="M100 58l5 10 11 2-8 8 2 11-10-5-10 5 2-11-8-8 11-2z" fill={A} />
    </Frame>
  ),
  video: () => (
    <Frame tint={P}>
      <rect x="46" y="44" width="108" height="72" rx="14" fill="#0F172A" />
      <circle cx="100" cy="80" r="20" fill={P} />
      <path d="M94 70l16 10-16 10z" fill="#fff" />
      <rect x="56" y="106" width="88" height="4" rx="2" fill="#334155" /><rect x="56" y="106" width="34" height="4" rx="2" fill={P} />
    </Frame>
  ),
  done: () => (
    <Frame tint={G}>
      <circle cx="100" cy="80" r="38" fill={G} />
      <path d="M82 80l12 12 24-26" stroke="#fff" strokeWidth="9" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </Frame>
  ),
};

export function Illustration({ kind, className }: { kind: IllustrationKind; className?: string }) {
  const Scene = scenes[kind];
  return <div className={className}><Scene /></div>;
}
