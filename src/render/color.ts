/** Colour helpers. All tone shifts happen in OKLCH so that lightness steps look even across hues (§5.2). */
export type RGB = [number, number, number];

const toLinear = (c: number): number => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
const toSrgb = (c: number): number => (c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055);

/** '#RRGGBB' to linear RGB in 0..1. */
export function hexToLinear(hex: string): RGB {
  const n = parseInt(hex.slice(1), 16);
  return [toLinear(((n >> 16) & 255) / 255), toLinear(((n >> 8) & 255) / 255), toLinear((n & 255) / 255)];
}

export function linearToHex(c: RGB): string {
  const h = (v: number) =>
    Math.round(Math.min(1, Math.max(0, toSrgb(v))) * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${h(c[0])}${h(c[1])}${h(c[2])}`;
}

function toOklab(c: RGB): RGB {
  const l = Math.cbrt(0.4122214708 * c[0] + 0.5363325363 * c[1] + 0.0514459929 * c[2]);
  const m = Math.cbrt(0.2119034982 * c[0] + 0.6806995451 * c[1] + 0.1073969566 * c[2]);
  const s = Math.cbrt(0.0883024619 * c[0] + 0.2817188376 * c[1] + 0.6299787005 * c[2]);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

function fromOklab(c: RGB): RGB {
  const l = (c[0] + 0.3963377774 * c[1] + 0.2158037573 * c[2]) ** 3;
  const m = (c[0] - 0.1055613458 * c[1] - 0.0638541728 * c[2]) ** 3;
  const s = (c[0] - 0.0894841775 * c[1] - 1.291485548 * c[2]) ** 3;
  return [
    Math.max(0, 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    Math.max(0, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    Math.max(0, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ];
}

/** Shift OKLCH lightness by `dl` (−1..1) and scale chroma by `chroma`. Linear RGB in and out. */
export function shift(c: RGB, dl: number, chroma = 1): RGB {
  const lab = toOklab(c);
  return fromOklab([Math.min(0.99, Math.max(0.02, lab[0] + dl)), lab[1] * chroma, lab[2] * chroma]);
}

export function mix(a: RGB, b: RGB, t: number): RGB {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

/** Hex convenience wrappers for CSS. */
export const shiftHex = (hex: string, dl: number, chroma = 1): string =>
  linearToHex(shift(hexToLinear(hex), dl, chroma));
export const mixHex = (a: string, b: string, t: number): string =>
  linearToHex(mix(hexToLinear(a), hexToLinear(b), t));

/** Reserved signal colours (§5.2). Nothing in the world palettes may use these. */
export const SIGNAL = {
  gold: '#E9C46A',
  starlight: '#DFF8FF',
  vermilion: '#D7263D',
  ink: '#2B2B33',
  paper: '#FAF7F2',
};

export const TOP_LIGHTEN = 0.08;
export const SIDE_DARKEN = 0.12;
