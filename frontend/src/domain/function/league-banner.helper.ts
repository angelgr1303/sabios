/**
 * Gradiente de banner de liga "premium": el color elegido por el usuario se
 * mezcla hacia el navy de marca en vez de pintarse a plena saturación. La
 * identidad de la liga se mantiene (un rojo sigue leyéndose rojo) pero el
 * resultado convive con la paleta navy+gold en lugar de gritar sobre ella.
 */

interface Rgb { r: number; g: number; b: number }

const NAVY: Rgb = { r: 11, g: 29, b: 58 };  // #0b1d3a
const DEEP: Rgb = { r: 4, g: 16, b: 42 };   // #04102a

const PRESETS: Record<string, string> = {
  primary: '#0b1d3a',
  accent: '#f4c95d',
  success: '#1f9d55',
  danger: '#dc2626',
};

function parseHex(hex: string): Rgb {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  return { r: (num >> 16) & 0xff, g: (num >> 8) & 0xff, b: num & 0xff };
}

function toHex(c: Rgb): string {
  return `#${[c.r, c.g, c.b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`;
}

/** Mezcla lineal: t=0 → a, t=1 → b. */
function mix(a: Rgb, b: Rgb, t: number): Rgb {
  return {
    r: a.r + (b.r - a.r) * t,
    g: a.g + (b.g - a.g) * t,
    b: a.b + (b.b - a.b) * t,
  };
}

/** Color plano de identidad (para acentos pequeños: strips, rings). */
export function leagueAccentColor(bannerColor?: string | null): string {
  const raw = bannerColor && bannerColor.startsWith('#')
    ? bannerColor
    : PRESETS[bannerColor ?? 'primary'] ?? PRESETS['primary'];
  return raw;
}

/** Gradiente navy-tintado para banners/heros de liga. */
export function leagueBannerGradient(bannerColor?: string | null): string {
  const c = parseHex(leagueAccentColor(bannerColor));
  const top = mix(c, NAVY, 0.52);
  const bottom = mix(c, DEEP, 0.8);
  return `linear-gradient(160deg, ${toHex(top)} 0%, ${toHex(bottom)} 100%)`;
}
