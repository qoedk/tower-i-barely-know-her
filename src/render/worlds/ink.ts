import * as THREE from 'three';
import '../bosses/inkstoneTortoise';
import '../bosses/mistElder';
import { DRAGON } from '../../data/bonus/ink';
import type { Palette } from '../../data/types';
import { mixHex } from '../color';
import { K, registerFx } from '../fx/effects';
import { lin } from '../fx/pool';
import { SOFT } from '../fx/shapes';
import { svgUrl } from '../fx/sky';
import { Geo } from '../geo';
import type { AnimateCtx, Animator, BridgeSpan, WorldArt } from './types';

/**
 * The Ink Mountains: a landscape scroll in ink wash (DECISIONS 38). An original composition; no one painting
 * is copied.
 *
 * The hand. Everything is ink at one of four dilutions on warm paper: black for trunks, roofs and the nearest
 * rock, a dark and a mid wash for stone, a pale wash for whatever is far away or at the foot of something
 * tall. A peak is darkest at its crown and thins to paper where it meets the mist, which is the old way of
 * saying "far away" without drawing it. A blue-grey wash is kept for distance and a green one for pine
 * needles and reeds. Water and mist are not painted at all: they are the paper.
 *
 * Red and gold are used five times and no more: the seal in the corner of the sheet, the roof of the pavilion
 * on the islet, the dragon's pearl (and its reflection, for the few seconds that there is one); the thread of
 * gold along the dragon's spine and the lantern at the top of Her pagoda.
 *
 * The dragon is in `animate`: one instanced chain following a closed curve, with real peaks and real sheets of
 * mist standing at different depths behind the island, so that it goes behind some and in front of others by
 * the depth buffer and nothing is faked.
 */

const PAPER = '#EFE7D6';
const WHITE = '#F8F3E6';
const INK = '#26262B';
const DARK = '#4A4B50';
const MID = '#84858A';
const PALE = '#BDBAB1';
const FOOT = '#DCD6C7';
const BLUE = '#93A3AD';
const GREEN = '#7E9383';
const GREEN_D = '#5C7065';
const SEAL = '#B8402E';
const GOLD = '#C9A24B';
const GLOW = '#F3DC9A';
/** The key-line: a brush's dark grey, softer than a printer's black. */
const KEY = '#5A5B60';
/** What the sky is in the middle of the sheet; distant things thin towards it. */
const AIR = '#E8E1D0';

/** Cheap repeatable variation from an integer, 0..1. */
const rnd = (n: number): number => {
  const s = Math.sin(n * 91.7 + 47.3) * 43758.5453;
  return s - Math.floor(s);
};
const smooth = (a: number, b: number, v: number): number => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// ───────────────────────────── rock, trees, water ─────────────────────────────

/**
 * A karst spire: four drums, each narrower than the one below and set a little off it, under a rounded cap.
 * `tone(f)` gives the wash at height fraction f, so the same builder draws a near peak (dark crown, pale foot)
 * and a far one (everything thinned towards the paper).
 */
function spire(g: Geo, x: number, y: number, z: number, h: number, r: number, n: number, tone: (f: number) => string): void {
  const share = [0.3, 0.24, 0.2, 0.15, 0.11];
  let yy = y, rr = r, ox = 0, oz = 0;
  for (let i = 0; i < 5; i++) {
    const hh = h * share[i]!, r1 = rr * (i === 4 ? 0.6 : 0.84);
    g.push().at(x + ox, yy, z + oz).rotY(rnd(n * 5 + i) * 1.2);
    g.cyl(0, 0, 0, rr, r1, hh, tone(i / 4.6), 6);
    g.pop();
    yy += hh;
    ox += (rnd(n * 7 + i) - 0.5) * r * 0.34;
    oz += (rnd(n * 11 + i) - 0.5) * r * 0.34;
    rr = r1 * 0.95;
    // A ledge with a tuft of pine on it, on the bigger ones.
    if (i === 2 && h > 2.4) g.box(x + ox + rr * 0.95, yy - 0.02, z + oz + rr * 0.3, rr * 0.9, 0.06, rr * 0.7, mixHex(GREEN_D, tone(0.6), 0.35));
  }
  g.push().at(x + ox, yy, z + oz).rotY(rnd(n * 3) * 1.2).dome(0, 0, 0, rr, tone(1), 6, 2, 0.8).pop();
}
const nearTone = (f: number): string => mixHex(FOOT, DARK, Math.pow(f, 1.25));

/** A twisted pine: three bent lengths of trunk in black ink and flat pads of needles in the green wash. */
function pine(g: Geo, x: number, y: number, z: number, k: number, n: number): void {
  const s = n % 2 ? 1 : -1;
  g.push().at(x, y, z).scale(k).rotY(n * 0.9);
  g.push().rotZ(s * 0.22).box(0, 0, 0, 0.09, 0.44, 0.09, INK).pop();
  g.push().at(-s * 0.09, 0.4, 0).rotZ(-s * 0.5).box(0, 0, 0, 0.075, 0.42, 0.075, INK).pop();
  g.push().at(s * 0.1, 0.74, 0).rotZ(s * 0.55).box(0, 0, 0, 0.06, 0.36, 0.06, INK).pop();
  g.box(s * 0.26, 0.52, 0.03, 0.52, 0.07, 0.34, GREEN_D);
  g.box(-s * 0.2, 0.8, 0, 0.56, 0.07, 0.38, GREEN);
  g.box(s * 0.05, 1.04, -0.02, 0.42, 0.06, 0.28, GREEN_D);
  g.box(s * 0.5, 0.7, 0.06, 0.3, 0.05, 0.22, GREEN);
  g.pop();
}

function rock(g: Geo, x: number, y: number, z: number, k: number, n: number): void {
  g.push().at(x, y, z).rotY(n * 1.1 + 0.3);
  g.cyl(0, 0, 0, 0.36 * k, 0.28 * k, 0.2 * k, mixHex(FOOT, MID, 0.45), 6);
  g.cyl(0.04 * k, 0.2 * k, -0.03 * k, 0.26 * k, 0.15 * k, 0.2 * k, mixHex(MID, DARK, 0.35), 5);
  g.cyl(-0.3 * k, 0, 0.16 * k, 0.16 * k, 0.09 * k, 0.14 * k, MID, 5);
  g.pop();
}

function reeds(g: Geo, x: number, y: number, z: number, k: number, n: number): void {
  for (let i = 0; i < 9; i++) {
    const a = rnd(n * 13 + i) * 6.3, r = 0.08 + rnd(n * 17 + i) * 0.26, h = (0.28 + rnd(n * 19 + i) * 0.3) * k;
    g.push().at(x + Math.cos(a) * r, y, z + Math.sin(a) * r).rotZ((rnd(n * 23 + i) - 0.5) * 0.5);
    g.box(0, 0, 0, 0.022, h, 0.022, i % 3 ? GREEN_D : GREEN);
    if (i % 4 === 0) g.box(0, h, 0, 0.04, 0.09, 0.04, DARK);
    g.pop();
  }
}

/** A standing crane, about half a unit tall. `hex` is its body: grey wash, or bare paper for the one nobody painted. */
function crane(g: Geo, k: number, body: string, dark: string): void {
  for (const s of [-1, 1]) g.box(s * 0.03 * k, 0, 0, 0.014 * k, 0.26 * k, 0.014 * k, dark);
  g.push().at(0, 0.24 * k, 0).rotX(-0.25);
  g.box(0, 0, 0, 0.12 * k, 0.12 * k, 0.26 * k, body);
  g.box(0, 0.02 * k, -0.17 * k, 0.1 * k, 0.07 * k, 0.12 * k, dark);
  g.pop();
  g.push().at(0, 0.32 * k, 0.1 * k).rotX(0.35).box(0, 0, 0, 0.03 * k, 0.2 * k, 0.03 * k, body).pop();
  g.box(0, 0.5 * k, 0.17 * k, 0.05 * k, 0.05 * k, 0.07 * k, body);
  g.box(0, 0.51 * k, 0.25 * k, 0.016 * k, 0.016 * k, 0.1 * k, dark);
}

/** Her pagoda's proportions, shared with the lantern glow in `animate`. */
const HER = { tiers: 6, plinth: 0.3, wall: 0.34, roof: 0.13, shrink: 0.88 } as const;
const HER_LANTERN_Y = HER.plinth + HER.tiers * (HER.wall + HER.roof) + 0.11;

/** How far the crag's waterfall drops, from the lip of the crag to the stream. */
const FALL_HEIGHT = 1.62;

// ───────────────────────────── the bridge ─────────────────────────────

/** A plank deck with a row of low posts along each edge: thin, open underneath, nothing over a tenth of a unit. */
function bridge(g: Geo, span: BridgeSpan, pal: Palette): void {
  const ax = span.along === 'x';
  for (const t of span.tiles) {
    g.box(t.x, t.y - 0.1, t.z, 1, 0.1, 1, MID, true, pal.path);
    for (const side of [-0.46, 0.46])
      for (const o of [-0.3, 0.2]) g.box(ax ? t.x + o : t.x + side, t.y, ax ? t.z + side : t.z + o, 0.06, 0.09, 0.06, DARK);
  }
}

// ───────────────────────────── paper, sky ─────────────────────────────

let grainUrl: string | null = null;
/**
 * Rice paper, in a different hand from Kanagawa's sheet: long loose fibres lying every way and the tide marks a
 * wet wash leaves as it dries. No specks. Generated once, never downloaded.
 */
function ricePaper(): string {
  if (grainUrl !== null) return grainUrl;
  if (typeof document === 'undefined') return '';
  const S = 256, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  if (!g) return (grainUrl = '');
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, S, S);
  let seed = 41;
  const r = (): number => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  // Every mark is drawn at the nine wrapped positions so the sheet tiles without a seam.
  const wrapped = (draw: (ox: number, oy: number) => void): void => {
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) draw(ox, oy);
  };
  // Tide marks: a faint ring with a clear middle.
  for (let i = 0; i < 9; i++) {
    const x = r() * S, y = r() * S, rad = 30 + r() * 46;
    wrapped((ox, oy) => {
      const grad = g.createRadialGradient(x + ox, y + oy, rad * 0.55, x + ox, y + oy, rad);
      grad.addColorStop(0, 'rgba(90,84,70,0)');
      grad.addColorStop(0.82, 'rgba(90,84,70,0.07)');
      grad.addColorStop(1, 'rgba(90,84,70,0)');
      g.fillStyle = grad;
      g.fillRect(x + ox - rad, y + oy - rad, rad * 2, rad * 2);
    });
  }
  g.lineCap = 'round';
  for (let i = 0; i < 70; i++) {
    const x = r() * S, y = r() * S, a = r() * Math.PI, len = 24 + r() * 60, bend = (r() - 0.5) * 30, light = r() < 0.45;
    g.strokeStyle = light ? `rgba(255,255,255,${0.35 + r() * 0.4})` : `rgba(84,76,60,${0.04 + r() * 0.07})`;
    g.lineWidth = 0.4 + r() * 0.5;
    wrapped((ox, oy) => {
      g.beginPath();
      g.moveTo(x + ox, y + oy);
      g.quadraticCurveTo(x + ox + Math.cos(a) * len * 0.5 - Math.sin(a) * bend, y + oy + Math.sin(a) * len * 0.5 + Math.cos(a) * bend, x + ox + Math.cos(a) * len, y + oy + Math.sin(a) * len);
      g.stroke();
    });
  }
  return (grainUrl = c.toDataURL('image/png'));
}

/** One karst tooth as an SVG path: steep sides, a rounded crown leaning a little to the right. */
function tooth(x: number, top: number, w: number, H: number): string {
  const b = H - top;
  return (
    `M${x - w},${H} C${x - w * 0.86},${top + b * 0.55} ${x - w * 0.72},${top + b * 0.1} ${x - w * 0.18},${top} ` +
    `C${x + w * 0.34},${top - b * 0.02} ${x + w * 0.6},${top + b * 0.1} ${x + w * 0.68},${top + b * 0.32} C${x + w * 0.78},${top + b * 0.66} ${x + w * 0.94},${top + b * 0.86} ${x + w},${H} Z`
  );
}
/** A range of teeth washed in one colour, each fading from its crown to nothing at its foot (the mist). */
function range(colour: string, strength: number, teeth: [number, number, number][]): string {
  return svgUrl(
    `<defs><linearGradient id='w' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='${colour}' stop-opacity='${strength}'/><stop offset='.55' stop-color='${colour}' stop-opacity='${strength * 0.55}'/><stop offset='1' stop-color='${colour}' stop-opacity='0'/></linearGradient></defs>` +
      teeth.map(([x, top, w]) => `<path d='${tooth(x, top, w, 400)}' fill='url(#w)'/>`).join(''),
    1000,
    400,
  );
}
const FAR_RANGE = range(BLUE, 0.5, [[60, 150, 46], [150, 60, 60], [236, 170, 40], [330, 120, 50], [520, 200, 44], [640, 96, 58], [730, 180, 42], [842, 40, 66], [940, 150, 50]]);
const MID_RANGE = range('#6F7C84', 0.62, [[30, 120, 56], [118, 210, 40], [205, 36, 64], [286, 190, 38], [735, 150, 44], [820, 230, 36], [905, 70, 60], [985, 190, 44]]);
const mist = (a: number): string => `radial-gradient(ellipse at center,rgba(246,241,229,${a}) 0,rgba(246,241,229,${a * 0.7}) 40%,rgba(246,241,229,0) 70%)`;
/** A skein of cranes a long way off: five ticks of the brush. */
const SKEIN = svgUrl(
  [[8, 30], [26, 18], [44, 10], [62, 20], [82, 34]].map(([x, y]) => `<path d='M${x! - 7},${y! + 3} Q${x! - 3},${y! - 3} ${x},${y} Q${x! + 3},${y! - 3} ${x! + 7},${y! + 3}' fill='none' stroke='${DARK}' stroke-width='1.6' stroke-linecap='round'/>`).join(''),
  100,
  50,
);
/** The colophon: a column of invented marks (no real script) over the seal, which is a square spiral cut out of red. */
const COLOPHON = svgUrl(
  `<g fill='none' stroke='${DARK}' stroke-width='5' stroke-linecap='round' opacity='.62'>` +
    `<path d='M30,14 q16,6 34,-2 M48,6 v34 M30,44 q18,8 38,0'/><path d='M34,70 h30 M36,84 q14,10 28,0 M50,62 v36'/><path d='M32,122 l14,14 l16,-18 M40,146 h22'/><path d='M36,172 q12,-10 26,0 q-12,12 -26,0 M48,190 v14'/></g>` +
    `<rect x='22' y='232' width='56' height='56' rx='5' fill='${SEAL}'/><path d='M34,244 H66 V276 H44 V256 H56 V266' fill='none' stroke='${PAPER}' stroke-width='4.5' stroke-linecap='square'/>`,
  100,
  300,
);

// ───────────────────────────── boss and ability pictures ─────────────────────────────

// The Inkstone Tortoise: the ink arcs over and lands as a blot that the zone then keeps dark until it dries.
registerFx('inkSpill', (fx, ctx, e, y) => {
  const oy = ctx.groundY(e.x2, e.z2);
  for (let i = 1; i <= 3; i++) {
    const u = i / 4, x = e.x + (e.x2 - e.x) * u, z = e.z + (e.z2 - e.z) * u;
    fx.burst(x, y + 0.7 + Math.sin(u * Math.PI) * 0.6, z, 3, INK, 0.8, 0.5, 0.7, K.drop, 0.4);
  }
  fx.ring(e.x2, oy + 0.04, e.z2, 0.2, 2.2, 0.7, INK, 0.6);
  fx.burst(e.x2, oy + 0.3, e.z2, 14, INK, 2.2, 0.7, 0.9, K.drop, 0.7);
  fx.stain(e.x2, oy, e.z2, 1.6);
});
/** A bank of mist standing at one spot: a handful of soft pale glows that swell and thin. */
function fog(x: number, z: number, seconds: number, spread: number): Parameters<typeof registerFx>[1] {
  return (fx, ctx, _e, y) => {
    fx.during(seconds, -1, x, z, (f, c, px, _gy, pz, u) => {
      const d = f.scratch, env = Math.min(1, u * 5, (1 - u) * 4);
      for (let i = 0; i < 6; i++) {
        const a = i * 1.05 + (c.settings.reducedMotion ? 0 : u * 1.2);
        d.position.set(px + Math.cos(a) * spread * (0.3 + (i % 3) * 0.3), y + 0.45 + (i % 2) * 0.5, pz + Math.sin(a) * spread * (0.3 + (i % 3) * 0.3));
        d.rotation.set(0, 0, 0);
        d.scale.setScalar((1.5 + (i % 3) * 0.5) * c.dyn);
        d.updateMatrix();
        c.soft.put(SOFT.glow, d.matrix, lin(WHITE), 0.75 * env);
      }
    });
  };
}
// The Mist Elder gathers the mist (the wind-up), stands in it, and steps out further on.
registerFx('telegraph:mistWalk', (fx, ctx, e, y) => {
  fx.ring(e.x, y + 0.04, e.z, 2.4, 0.5, Math.max(0.4, e.v), WHITE, 0.8, 0, SOFT.ringThin);
  fx.ring(e.x, y + 0.04, e.z, 1.8, 0.4, Math.max(0.4, e.v), MID, 0.5, 0.15, SOFT.ringThin);
  fog(e.x, e.z, e.v, 1)(fx, ctx, e, y);
});
registerFx('mistIn', (fx, ctx, e, y) => {
  fog(e.x, e.z, e.v + 0.3, 0.7)(fx, ctx, e, y);
  if (!ctx.settings.reducedMotion) fx.rise(e.x, y + 0.2, e.z, 10, WHITE, 0.7, 1.8, 1.2);
});
registerFx('mistOut', (fx, ctx, e) => {
  const oy = ctx.groundY(e.x2, e.z2);
  fog(e.x2, e.z2, 0.9, 0.8)(fx, ctx, e, oy);
  fx.ring(e.x2, oy + 0.04, e.z2, 0.3, 1.6, 0.6, MID, 0.6, 0, SOFT.ringThin);
  fx.ring(e.x, ctx.groundY(e.x, e.z) + 0.04, e.z, 1.2, 0.2, 0.5, WHITE, 0.6, 0, SOFT.ringThin);
});
registerFx('brushStrokes', (fx, _ctx, e, y) => {
  fx.ring(e.x, y + 0.04, e.z, 0.3, 1.8, 0.5, INK, 0.5, 0, SOFT.ringThin);
  fx.burst(e.x, y + 1.2, e.z, 10, INK, 1.8, 0.6, 0.9, K.ribbon, 0.5);
});

// ───────────────────────────── the dragon and its mountains ─────────────────────────────

/**
 * The dragon's road, as the painter sees it: [right, up, behind] in world units from the middle of the island,
 * where "behind" is distance away from the camera. It comes out of the mist on the far left, climbs behind the
 * left-hand peaks, crosses behind Her pagoda, swings out in front over the crag's east end (rock and pines, no
 * towers), rounds the island's right-hand corner and goes back into the mist; the rest of the loop is too far
 * away to see. Anything further behind than `FADE[0]` thins towards the paper and is gone by `FADE[1]`.
 */
const ROAD: [number, number, number][] = [
  [-21, 1, 31], [-16.5, 3.4, 19], [-12.2, 6.6, 11], [-8, 5.6, 3.5], [-4, 8.6, 9.5], [1, 7.4, 9],
  [5.2, 9.8, 3], [9.4, 7.2, -4], [13.6, 4.2, -5.5], [17.8, 3, 1], [20.2, 6.5, 10], [21.5, 10, 30],
  [14, 12, 20.5], [4, 10.2, 20], [-6, 11.8, 19.5], [-15, 9, 23],
];
/** The point of the road (an index into ROAD) that the head reaches `HEAD_AT` seconds into each circuit. */
const OVER = 8, HEAD_AT = 4;
const FADE: [number, number] = [13, 30];
/** Peaks standing off the island: [right, up (of the foot), behind, height, girth]. The dragon's road threads them. */
const PEAKS: [number, number, number, number, number][] = [
  [-11.6, -1, 6.5, 12, 1.5], [-8, 2.4, 8, 8.2, 1.1], [-15.8, -5, 12, 14.5, 1.8], [-19.5, 1, 20, 9, 1.3],
  [3.4, 4.6, 14, 8.8, 1.25], [-3.5, 4.5, 21, 9.5, 1.2],
  [15.2, -4.5, 6, 12.5, 1.6], [19.8, -6, 13, 15, 1.9], [11, 2.5, 17, 9.5, 1.4], [23.5, -1, 22, 11, 1.5],
];
/** Sheets of mist, each facing the painter: [right, up, behind, width, height, drift]. */
const MISTS: [number, number, number, number, number, number][] = [
  [-12.5, 0.2, 5.4, 12, 3.2, 0.7], [-8.4, 3.2, 9.5, 11, 2.6, -0.5], [-17, -3.4, 12, 13, 3.4, 0.6], [4.2, 5.2, 12, 10, 2.4, 0.5],
  [10.5, 2.4, 15, 12, 3, -0.6], [16.6, -3.6, 5.2, 11, 3.2, 0.5], [20, -4.6, 13, 12, 3.6, -0.4], [-3, 4.2, 18, 12, 2.8, 0.4], [14, 5.6, 9.6, 9, 2, -0.5],
];
const SEGMENTS = 52, GAP = 0.38;

/**
 * A material that can thin a mesh towards the paper (`aFade` 0..1, per instance or per vertex): the colour
 * goes to the sky's and the surface breaks up like a brush running dry, so there is never a hard end to
 * anything far away. It is a discard, not a blend, so the depth buffer stays honest and the dragon can still
 * pass behind or in front of whatever is fading.
 */
function washMaterial(): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const air = new THREE.Color(AIR);
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uAir = { value: air };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aFade;\nvarying float vFade;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFade = aFade;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vFade;\nuniform vec3 uAir;')
      .replace(
        '#include <opaque_fragment>',
        'if (vFade > fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))))) discard;\noutgoingLight = mix(outgoingLight, uAir, vFade * 0.9);\n#include <opaque_fragment>',
      );
  };
  return m;
}
function washed(g: Geo, mat: THREE.Material, count: number): { mesh: THREE.InstancedMesh; fade: THREE.InstancedBufferAttribute } {
  const geo = g.build();
  const fade = new THREE.InstancedBufferAttribute(new Float32Array(count), 1);
  fade.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('aFade', fade);
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.frustumCulled = false;
  return { mesh, fade };
}

/** One length of the dragon's body, along +z, radius 1: black along the back, washes down the flanks, pale beneath. */
function vertebra(): Geo {
  const g = new Geo();
  const wash = [DARK, INK, INK, DARK, MID, PALE, PALE, MID];
  for (let k = 0; k < 8; k++) {
    const a0 = (k / 8) * Math.PI * 2, a1 = ((k + 1) / 8) * Math.PI * 2;
    const p0 = [Math.cos(a0), Math.sin(a0) * 0.92], p1 = [Math.cos(a1), Math.sin(a1) * 0.92];
    g.quad([p0[0]!, p0[1]!, -0.5], [p1[0]!, p1[1]!, -0.5], [p1[0]!, p1[1]!, 0.5], [p0[0]!, p0[1]!, 0.5], wash[k]!, true);
  }
  // The back fin, one tooth to a length, and the thread of gold at its root.
  g.tri(0, 0.86, -0.5, 0, 1.62, -0.28, 0, 0.86, 0.36, INK, true);
  g.box(0, 0.86, 0, 0.13, 0.07, 1, GOLD, false, GOLD);
  // Belly plates.
  g.box(0, -0.98, 0, 0.9, 0.08, 0.7, WHITE);
  return g;
}

/** The head, facing +z from the neck joint at the origin, about two units long before scaling. */
function dragonHead(): Geo {
  const g = new Geo();
  // The skull, a long muzzle with a pale lip, and a square nose.
  g.box(0, -0.46, 0.45, 0.9, 0.74, 0.9, DARK, true);
  g.box(0, -0.42, 1.25, 0.6, 0.44, 1.0, DARK, true);
  g.box(0, -0.47, 1.26, 0.64, 0.08, 1.02, PALE, true);
  g.box(0, -0.02, 1.62, 0.72, 0.18, 0.34, INK);
  for (const s of [-1, 1]) {
    // Heavy brows over pale eyes.
    g.box(s * 0.36, 0.22, 0.72, 0.3, 0.16, 0.56, INK);
    g.box(s * 0.46, -0.06, 0.8, 0.02, 0.26, 0.3, WHITE).box(s * 0.475, -0.02, 0.86, 0.02, 0.14, 0.1, INK);
    // Antlers, swept back, each with two tines.
    g.push().at(s * 0.28, 0.3, 0.2).rotX(-1.0).rotZ(-s * 0.3);
    g.box(0, 0, 0, 0.1, 1.3, 0.1, PALE).box(0, 0.55, 0.2, 0.08, 0.08, 0.44, PALE).box(0, 0.95, -0.16, 0.07, 0.07, 0.34, PALE);
    g.pop();
    // Whiskers: long, out and back.
    g.push().at(s * 0.3, -0.2, 1.7).rotY(s * 0.5);
    g.box(s * 0.6, 0, 0, 1.2, 0.05, 0.05, INK);
    g.push().at(s * 1.2, 0, 0).rotY(s * 1.1).box(s * 0.7, 0, 0, 1.4, 0.04, 0.04, INK).pop();
    g.pop();
    // The mane: pale blades fanning back from the cheek and the crown.
    for (let i = 0; i < 4; i++) {
      const y = 0.22 - i * 0.26;
      g.tri(s * 0.46, y + 0.17, 0.25, s * (0.84 + i * 0.1), y + 0.05, -1.3 - i * 0.16, s * 0.46, y - 0.17, 0.1, i % 2 ? BLUE : WHITE, true);
    }
    g.tri(s * 0.1, 0.3, 0.1, s * 0.5, 0.62, -1.2, s * 0.4, 0.28, 0.0, PALE, true);
    g.box(s * 0.2, -0.56, 1.66, 0.07, 0.14, 0.07, WHITE);
  }
  // The jaw, a little open, with a long pale beard under it.
  g.box(0, -0.72, 0.95, 0.52, 0.12, 1.3, PALE, true);
  g.tri(0, -0.72, 1.0, 0, -1.55, 0.4, 0, -0.72, 0.2, WHITE, true);
  // A crest down the back of the skull, joining the fin.
  g.tri(0, 0.28, 0.7, 0, 0.95, 0.05, 0, 0.28, -0.4, INK, true);
  return g;
}

/** A short leg with three pale claws, hanging from the origin and trailing back (towards -z). */
function dragonLeg(): Geo {
  const g = new Geo();
  g.push().rotX(0.5).box(0, -0.9, 0, 0.36, 0.9, 0.36, DARK, true).pop();
  g.push().at(0, -0.8, -0.44).rotX(-0.6);
  g.box(0, -0.7, 0, 0.26, 0.7, 0.26, MID, true);
  for (const c of [-0.14, 0, 0.14]) g.box(c, -0.86, 0.12, 0.07, 0.2, 0.34, WHITE, true);
  g.pop();
  return g;
}

function animate(ctx: AnimateCtx): Animator {
  const { group, map, reducedMotion: calm } = ctx;
  const d = new THREE.Object3D(), v = new THREE.Vector3(), w = new THREE.Vector3();
  // The painter's axes: right across the sheet, up it, and away into it.
  const R = new THREE.Vector3(1, 0, -1).normalize(), U = new THREE.Vector3(-1, 2, -1).normalize(), F = new THREE.Vector3(-1, -1, -1).normalize();
  const C0 = new THREE.Vector3((map.width - 1) / 2, 1.5, (map.depth - 1) / 2);
  const place = (r: number, u: number, f: number, out: THREE.Vector3): THREE.Vector3 => out.copy(C0).addScaledVector(R, r).addScaledVector(U, u).addScaledVector(F, f);
  const behind = (p: THREE.Vector3): number => (p.x - C0.x) * F.x + (p.y - C0.y) * F.y + (p.z - C0.z) * F.z;

  // ── The mountains the dragon goes among: real spires at real depths, thinner in wash the further off. ──
  const far = new Geo(), feet: [number, number, number][] = [];
  PEAKS.forEach(([r, u, f, h, girth], i) => {
    place(r, u, f, v);
    const thin = Math.min(0.8, 0.08 + f / 36), from = far.raw().pos.length / 3;
    spire(far, v.x, v.y, v.z, h, girth, i + 20, (t) => mixHex(mixHex(i % 3 ? '#9AA6AC' : '#A3A4A4', i % 3 ? '#414A52' : INK, Math.pow(t, 1.2)), AIR, thin));
    feet.push([from, v.y, h]);
  });
  const farGeo = far.build(), farPos = farGeo.getAttribute('position'), foot = new Float32Array(farPos.count);
  feet.forEach(([from, y0, h], i) => {
    const to = feet[i + 1]?.[0] ?? farPos.count;
    // Each spire is solid from 45% of its height up and has broken up into nothing at its foot.
    for (let k = from; k < to; k++) foot[k] = 1 - smooth(0.04, 0.46, (farPos.getY(k) - y0) / h);
  });
  farGeo.setAttribute('aFade', new THREE.BufferAttribute(foot, 1));
  const peaks = new THREE.Mesh(farGeo, washMaterial());
  peaks.name = 'ink-peaks';
  peaks.frustumCulled = false;
  group.add(peaks);

  // ── Mist: soft sheets facing the painter, between the peaks and lying in the ravine and on the lake. ──
  const tex = (() => {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 64;
    const g = c.getContext('2d');
    if (g) {
      const grad = g.createRadialGradient(64, 32, 2, 64, 32, 64);
      grad.addColorStop(0, 'rgba(255,255,255,1)');
      grad.addColorStop(0.45, 'rgba(255,255,255,0.72)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      g.setTransform(1, 0, 0, 0.5, 0, 16);
      g.fillStyle = grad;
      g.fillRect(0, -32, 128, 128);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const mistMat = new THREE.MeshBasicMaterial({ map: tex, color: WHITE, transparent: true, opacity: 0.92, depthWrite: false });
  mistMat.addEventListener('dispose', () => tex.dispose());
  // On the island itself: low in the ravine at both ends, over the lake, and round the foot of Her rock.
  const mon = map.monument;
  const LOW: [number, number, number, number, number, number][] = [
    [18.4, 1.16, 6.4, 5.5, 3, 0.35], [11.2, 1.16, 8.4, 3.4, 2.2, -0.25], [18, 0.2, 14.8, 5, 2.6, 0.3], [1, 1.9, 7.5, 4, 2.4, -0.3],
  ];
  const mists = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), mistMat, MISTS.length + LOW.length);
  mists.name = 'ink-mist';
  mists.frustumCulled = false;
  mists.renderOrder = -1;
  group.add(mists);
  const facing = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(R, U, F.clone().negate()));

  // ── The dragon. ──
  const road = new THREE.CatmullRomCurve3(ROAD.map(([r, u, f]) => place(r, u, f, new THREE.Vector3())), true, 'centripetal');
  road.arcLengthDivisions = 600;
  const length = road.getLength();
  // Where along the road (as a fraction of its length) the head is when a circuit begins.
  const lengths = road.getLengths();
  const start = lengths[Math.round((OVER / ROAD.length) * (lengths.length - 1))]! / length - HEAD_AT / DRAGON.circuit;
  const mat = washMaterial();
  const body = washed(vertebra(), mat, SEGMENTS);
  const head = washed(dragonHead(), mat, 1);
  const legs = washed(dragonLeg(), mat, 4);
  const pearlGeo = new Geo();
  pearlGeo.sphere(0, 0, 0, 0.3, SEAL, 8).sphere(0.09, 0.13, 0.11, 0.09, '#E7A592', 5);
  const pearl = washed(pearlGeo, mat, 1);
  const dragon = new THREE.Group();
  dragon.name = 'ink-dragon';
  dragon.add(body.mesh, head.mesh, legs.mesh, pearl.mesh);
  group.add(dragon);
  const pts: THREE.Vector3[] = Array.from({ length: SEGMENTS + 2 }, () => new THREE.Vector3());
  const girth = (i: number): number => {
    const t = i / (SEGMENTS - 1);
    return 0.5 * (0.7 + 0.3 * smooth(0, 0.14, t)) * (1 - Math.pow(smooth(0.5, 1, t), 1.6) * 0.9);
  };
  const LEG_AT = [8, 8, 28, 28];
  const fadeOf = (p: THREE.Vector3): number => smooth(FADE[0], FADE[1], behind(p));

  // ── Her lantern: a glow at the top of the pagoda that breathes. ──
  const lanternMat = new THREE.MeshBasicMaterial({ color: GLOW, transparent: true, opacity: 0.3, depthWrite: false });
  const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 8), lanternMat);
  lantern.position.set(mon.x, mon.y + HER_LANTERN_Y, mon.z);
  const coreMat = new THREE.MeshBasicMaterial({ color: '#FFF4CF', transparent: true, opacity: 0.9, depthWrite: false });
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), coreMat);
  core.position.copy(lantern.position);
  group.add(lantern, core);

  // ── The waterfall: grey strokes sliding down the unpainted one. ──
  const fall = map.def.scenery.find((s) => s.type === 'waterfall' && !s.n), edge = map.def.scenery.find((s) => s.type === 'waterfall' && s.n === 1);
  const fallFoot = fall ? ctx.groundY(Math.round(fall.x), Math.round(fall.z)) : 0;
  const water = new Geo();
  if (fall) {
    water.box(fall.x, fallFoot, fall.z + 0.03, 0.5, FALL_HEIGHT, 0.03, WHITE, true);
    water.box(fall.x + 0.34, fallFoot, fall.z + 0.03, 0.1, FALL_HEIGHT * 0.8, 0.03, WHITE, true);
  }
  if (edge) {
    // The stream leaving the island over its east edge: a long stroke that thins before it lands anywhere.
    const top = ctx.groundY(Math.round(edge.x), Math.round(edge.z));
    for (let i = 0; i < 5; i++) water.box(edge.x + 0.12, top - 0.9 * (i + 1), edge.z + (i % 2 ? 0.1 : -0.06), 0.03, 0.9, 1.3 - i * 0.24, mixHex(WHITE, AIR, i / 5), true);
  }
  const waterMesh = new THREE.Mesh(water.build(), new THREE.MeshBasicMaterial({ vertexColors: true }));
  group.add(waterMesh);
  const strokeGeo = new Geo();
  strokeGeo.quad([-0.02, 0, 0], [0.02, 0, 0], [0.02, 0.3, 0], [-0.02, 0.3, 0], PALE, true);
  const STROKES = 7;
  const strokes = new THREE.InstancedMesh(strokeGeo.build(), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), STROKES);
  strokes.frustumCulled = false;
  if (fall) group.add(strokes);

  // ── Cranes on the wing, far to the left: three, in no hurry. ──
  const birdGeo = new Geo();
  for (const s of [-1, 1]) {
    birdGeo.tri(0, 0, 0.16, s * 0.34, 0.05, -0.04, 0, 0, -0.12, WHITE, true);
    birdGeo.tri(s * 0.2, 0.03, 0.04, s * 0.34, 0.05, -0.04, s * 0.14, 0.02, -0.08, DARK, true);
  }
  birdGeo.box(0, -0.01, 0.2, 0.03, 0.03, 0.22, WHITE).box(0, -0.01, -0.22, 0.02, 0.02, 0.2, DARK);
  const BIRDS = 3;
  const flock = new THREE.InstancedMesh(birdGeo.build(), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), BIRDS);
  flock.frustumCulled = false;
  group.add(flock);

  return (time) => {
    // Under reduced motion everything holds one pose: the dragon half-way across, behind Her and coming forward.
    const t = calm ? HEAD_AT + 1 : time;

    MISTS.forEach(([r, u, f, wd, ht, drift], i) => {
      place(r + Math.sin(t * 0.021 * (1 + (i % 3) * 0.3) + i * 1.7) * 2.2 * drift, u + Math.sin(t * 0.05 + i) * 0.12, f, d.position);
      d.quaternion.copy(facing);
      d.scale.set(wd, ht, 1);
      d.updateMatrix();
      mists.setMatrixAt(i, d.matrix);
    });
    // These lie flat on the water, so nothing cuts across them.
    LOW.forEach(([x, y, z, wd, ht, drift], i) => {
      d.position.set(x + Math.sin(t * 0.06 + i * 2.1) * 0.9 * drift, y, z);
      d.rotation.set(-Math.PI / 2, 0, 0);
      d.scale.set(wd, ht * (0.9 + 0.1 * Math.sin(t * 0.11 + i)), 1);
      d.updateMatrix();
      mists.setMatrixAt(MISTS.length + i, d.matrix);
    });
    mists.instanceMatrix.needsUpdate = true;

    // The head's place on the road, and every length of the body where the head was a moment ago, each carried
    // up and down by a slow wave that travels from the neck to the tail.
    const at = start + t / DRAGON.circuit;
    for (let i = 0; i < SEGMENTS + 2; i++) {
      const s = at - ((i - 1) * GAP) / length;
      road.getPointAt(s - Math.floor(s), pts[i]!);
      const k = Math.max(0, i - 1) / SEGMENTS, swing = 0.12 + 0.5 * Math.sin(k * Math.PI) + 0.25 * k;
      pts[i]!.y += Math.sin(i * 0.27 - t * 0.8) * 1.05 * swing;
      pts[i]!.addScaledVector(R, Math.sin(i * 0.19 - t * 0.5 + 1.3) * 0.7 * swing);
    }
    for (let i = 0; i < SEGMENTS; i++) {
      const p = pts[i + 1]!, fade = fadeOf(p), r = girth(i) * (1 - smooth(0.6, 1, fade) * 0.7);
      d.position.copy(p);
      d.up.set(0, 1, 0);
      d.lookAt(w.copy(p).add(pts[i]!).sub(pts[i + 2]!));
      d.scale.set(r, r, GAP * 1.12);
      d.updateMatrix();
      body.mesh.setMatrixAt(i, d.matrix);
      body.fade.setX(i, fade);
      for (let j = 0; j < 4; j++) {
        if (LEG_AT[j] !== i) continue;
        const side = j % 2 ? 1 : -1;
        d.scale.set(side * r * 0.9, r * 0.9, r * 0.9);
        d.translateX(side * r * 0.86).translateY(-r * 0.3);
        d.rotateZ(side * 0.5).rotateX(Math.sin(t * 0.9 + j * 1.6) * 0.25);
        d.updateMatrix();
        legs.mesh.setMatrixAt(j, d.matrix);
        legs.fade.setX(j, fade);
      }
    }
    // The head leads, turned a little towards the pearl it follows.
    const neck = pts[1]!, hf = fadeOf(neck), hs = 1.05 * (1 - smooth(0.6, 1, hf) * 0.7);
    const ahead = at + 3 / length;
    road.getPointAt(ahead - Math.floor(ahead), v);
    v.y += 0.5 + Math.sin(t * 0.7) * 0.35;
    d.position.copy(neck);
    d.up.set(0, 1, 0);
    d.lookAt(w.copy(neck).multiplyScalar(2).sub(pts[2]!).lerp(v, 0.35));
    d.rotateZ(Math.sin(t * 0.45) * 0.12);
    d.scale.setScalar(hs);
    d.updateMatrix();
    head.mesh.setMatrixAt(0, d.matrix);
    head.fade.setX(0, hf);
    const pf = fadeOf(v);
    d.position.copy(v);
    d.rotation.set(0, t * 0.6, 0);
    d.scale.setScalar(1 - smooth(0.5, 0.95, pf));
    d.updateMatrix();
    pearl.mesh.setMatrixAt(0, d.matrix);
    pearl.fade.setX(0, pf);
    for (const m of [body, head, legs, pearl]) {
      m.mesh.instanceMatrix.needsUpdate = true;
      m.fade.needsUpdate = true;
    }
    // For the tests, and for anyone who wants to know where it is.
    dragon.userData.head = [neck.x, neck.y, neck.z];
    dragon.userData.fade = hf;

    lanternMat.opacity = 0.26 + 0.12 * Math.sin(t * 1.3) + 0.04 * Math.sin(t * 3.1);
    lantern.scale.setScalar(1 + 0.08 * Math.sin(t * 1.3));

    if (fall) {
      const top = fallFoot + FALL_HEIGHT;
      for (let i = 0; i < STROKES; i++) {
        const f = (((t * 0.5 + rnd(i + 30)) % 1) + 1) % 1;
        d.position.set(fall.x - 0.16 + (i % 4) * 0.1, top - 0.3 - f * (FALL_HEIGHT - 0.4), fall.z + 0.062);
        d.rotation.set(0, 0, 0);
        d.scale.set(1, 0.6 + f, 1);
        d.updateMatrix();
        strokes.setMatrixAt(i, d.matrix);
      }
      strokes.instanceMatrix.needsUpdate = true;
    }

    for (let i = 0; i < BIRDS; i++) {
      const a = t * 0.05 + i * 0.5;
      place(-15 + Math.cos(a) * 5 - i * 1.2, -1.5 + Math.sin(a * 2) * 1.2 + i * 0.8, -3 + Math.sin(a) * 6, d.position);
      d.rotation.set(0, -a + Math.PI * 0.75, 0);
      d.scale.set(1.5, 1.5 * (1 + (calm ? 0.4 : Math.sin(t * 3.2 + i * 2) * 1.6)), 1.5);
      d.updateMatrix();
      flock.setMatrixAt(i, d.matrix);
    }
    flock.instanceMatrix.needsUpdate = true;
  };
}

// ───────────────────────────── the world ─────────────────────────────

export const ink: WorldArt = {
  scenery: {
    peak(g, it, y) {
      const k = it.scale ?? 1;
      spire(g, it.x, y, it.z, 2.6 * k, 0.4 + 0.12 * k, it.n ?? 0, nearTone);
    },
    pine(g, it, y) {
      pine(g, it.x, y, it.z, it.scale ?? 1, it.n ?? 0);
    },
    rock(g, it, y) {
      rock(g, it.x, y, it.z, it.scale ?? 1, it.n ?? 0);
    },
    reeds(g, it, y) {
      reeds(g, it.x, y, it.z, it.scale ?? 1, it.n ?? 0);
    },
    crane(g, it, y) {
      g.push().at(it.x, y, it.z).rotY(0.6 + (it.n ?? 0) * 2.1);
      crane(g, 1, mixHex(WHITE, PALE, 0.35), DARK);
      g.pop();
    },
    // A stone lantern, knee high.
    lantern(g, it, y) {
      const x = it.x, z = it.z;
      g.box(x, y, z, 0.22, 0.05, 0.22, MID).box(x, y + 0.05, z, 0.08, 0.2, 0.08, MID);
      g.box(x, y + 0.25, z, 0.2, 0.03, 0.2, DARK).box(x, y + 0.28, z, 0.15, 0.13, 0.15, PALE);
      g.box(x, y + 0.31, z + 0.076, 0.07, 0.07, 0.01, DARK).box(x + 0.076, y + 0.31, z, 0.01, 0.07, 0.07, DARK);
      g.pyramid(x, y + 0.41, z, 0.3, 0.12, 0.3, DARK);
    },
    // The pavilion on the islet: four posts, a floor, and the one red roof on the island.
    pavilion(g, it, y) {
      const x = it.x, z = it.z;
      rock(g, x - 0.05, y, z + 0.1, 1.15, 3);
      const b = y + 0.36;
      g.box(x, b, z, 0.62, 0.05, 0.62, PALE);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.box(x + sx * 0.25, b + 0.05, z + sz * 0.25, 0.045, 0.4, 0.045, INK);
      g.box(x, b + 0.45, z, 0.82, 0.035, 0.82, INK);
      g.pyramid(x, b + 0.485, z, 0.74, 0.3, 0.74, SEAL);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.pyramid(x + sx * 0.4, b + 0.47, z + sz * 0.4, 0.09, 0.1, 0.09, INK);
      g.box(x, b + 0.78, z, 0.03, 0.12, 0.03, INK);
    },
    // The scholar's hut: pale walls, a heavy roof of thatch, a doorway and a round window.
    hut(g, it, y) {
      const x = it.x, z = it.z;
      g.box(x, y, z, 0.86, 0.06, 0.7, MID);
      g.box(x, y + 0.06, z, 0.7, 0.36, 0.54, PAPER);
      g.box(x - 0.14, y + 0.06, z + 0.272, 0.16, 0.26, 0.01, DARK);
      g.box(x + 0.16, y + 0.2, z + 0.272, 0.12, 0.12, 0.01, MID);
      g.box(x + 0.352, y + 0.18, z, 0.01, 0.14, 0.18, MID);
      g.roof(x, y + 0.42, z, 0.96, 0.32, 0.78, DARK);
      g.box(x, y + 0.72, z, 0.98, 0.04, 0.08, INK);
    },
    // The fisherman, who has not caught anything and does not mind.
    boat(g, it, y) {
      g.push().at(it.x, y + 0.02, it.z).rotY(-0.5);
      g.box(0, 0, 0, 0.9, 0.09, 0.26, DARK, true);
      g.tri(0.45, 0, 0.13, 0.75, 0.1, 0, 0.45, 0, -0.13, DARK, true).tri(0.45, 0.09, 0.13, 0.75, 0.1, 0, 0.45, 0.09, -0.13, DARK, true);
      g.tri(-0.45, 0, -0.13, -0.7, 0.1, 0, -0.45, 0, 0.13, DARK, true).tri(-0.45, 0.09, -0.13, -0.7, 0.1, 0, -0.45, 0.09, 0.13, DARK, true);
      g.box(-0.16, 0.09, 0, 0.3, 0.14, 0.24, MID);
      g.box(0.2, 0.09, 0, 0.1, 0.16, 0.1, PALE).cone(0.2, 0.25, 0, 0.13, 0.08, MID, 7);
      g.push().at(0.24, 0.2, 0.02).rotZ(-0.9).box(0, 0, 0, 0.014, 0.6, 0.014, INK).pop();
      g.box(0.71, 0.02, 0.02, 0.008, 0.36, 0.008, MID);
      g.pop();
      // A ripple or two, which is all the water there is.
      g.disc(it.x + 0.5, y + 0.012, it.z - 0.2, 0.34, PALE, 14, 0.31).disc(it.x - 0.5, y + 0.012, it.z + 0.3, 0.22, PALE, 12, 0.2);
    },
    jetty(g, it, y) {
      const top = y + 0.5;
      for (let i = 0; i < 3; i++) g.box(it.x, top, it.z - 0.3 + i * 0.3, 0.5, 0.04, 0.26, MID, true, PALE);
      for (const sx of [-0.2, 0.2]) for (const sz of [-0.3, 0.3]) g.box(it.x + sx, y - 0.2, it.z + sz, 0.05, 0.74, 0.05, DARK);
    },
    // A stroke of bare paper down a rock face. `n` 0 is the fall on the crag (seen on its near face); 1 is the
    // stream leaving the island over its east edge, a long stroke that the mist takes before it lands anywhere.
    waterfall(g, it, y) {
      // The stroke itself is drawn in `animate`, where nothing puts a key-line round it. Here, only the foam.
      if (!it.n) g.disc(it.x, y + 0.012, it.z + 0.4, 0.42, WHITE, 12).disc(it.x + 0.2, y + 0.014, it.z + 0.75, 0.5, PALE, 14, 0.46);
    },
  },

  /** A slender mountain pagoda: six pale storeys under black roofs, narrowing, with a lantern room and a gold finial. */
  monument(g) {
    g.cyl(0, 0, 0, 0.66, 0.5, HER.plinth, MID, 6);
    let y: number = HER.plinth, w = 0.74;
    for (let i = 0; i < HER.tiers; i++) {
      const s = w * 0.62;
      g.box(0, y, 0, s, HER.wall, s, i % 2 ? WHITE : PAPER);
      g.box(0, y + 0.08, s / 2 + 0.004, s * 0.26, 0.17, 0.01, DARK).box(s / 2 + 0.004, y + 0.08, 0, 0.01, 0.17, s * 0.26, DARK);
      g.box(0, y + HER.wall - 0.05, 0, s + 0.05, 0.03, s + 0.05, MID);
      y += HER.wall;
      g.box(0, y, 0, w * 1.2, 0.035, w * 1.2, INK);
      g.pyramid(0, y + 0.035, 0, w * 1.02, 0.17, w * 1.02, DARK);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.pyramid(sx * w * 0.59, y + 0.02, sz * w * 0.59, 0.09, 0.11, 0.09, INK);
      y += HER.roof;
      w *= HER.shrink;
    }
    // The lantern room, open on all sides, and the last roof.
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.box(sx * w * 0.2, y, sz * w * 0.2, 0.03, 0.22, 0.03, INK);
    g.box(0, y + 0.04, 0, w * 0.24, 0.14, w * 0.24, GLOW);
    y += 0.22;
    g.box(0, y, 0, w * 1.1, 0.03, w * 1.1, INK).pyramid(0, y + 0.03, 0, w * 0.96, 0.34, w * 0.96, INK);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.pyramid(sx * w * 0.54, y + 0.02, sz * w * 0.54, 0.08, 0.1, 0.08, INK);
    // The finial: a needle with three rings on it and a bead of gold at the tip.
    g.cyl(0, y + 0.34, 0, 0.022, 0.01, 0.62, INK, 5);
    for (let i = 0; i < 3; i++) g.cyl(0, y + 0.44 + i * 0.12, 0, 0.06 - i * 0.012, 0.06 - i * 0.012, 0.025, i === 1 ? GOLD : DARK, 6);
    g.sphere(0, y + 0.98, 0, 0.04, GOLD, 6);
  },

  skins: {
    // Ink Imp: a blot with horns, two pale eyes and a tail it has not finished drying.
    runner: { body: '#2E2F35', trim: PALE, prop: DARK, head: -1, features: ['horns', 'eyes', 'tail'], pale: WHITE },
    // Brush-stroke Guard: a spirit soldier put down in a few strokes, with a topknot and a scarf of pale wash.
    soldier: { body: '#5B5D63', trim: '#C9C6BC', prop: INK, head: -1, features: ['topknot', 'scarf', 'glow'], pale: WHITE },
    // Stone Tortoise: its shield is its shell.
    shieldbearer: { body: '#8C8E8F', trim: DARK, prop: '#6F7F76', head: -1, features: ['shell', 'snout', 'eyes'], pale: WHITE },
    // Paper Crane: folded, pale, dark at the wing tips.
    flyer: { body: WHITE, trim: MID, prop: DARK, head: -1, features: ['beak', 'fold'] },
    // Boulder Ogre: rock with one eye and tusks, moss on its shoulders.
    brute: { body: '#75777A', trim: INK, prop: '#62726A', head: -1, features: ['eye', 'tusks', 'horns', 'bands'], pale: WHITE },
  },

  eggs: {
    // The pearl's reflection: a red bead on the water with one ring round it.
    'ink.pearl'(g) {
      g.disc(0, 0.03, 0, 0.1, SEAL, 12).disc(0.03, 0.032, -0.03, 0.03, '#E7A592', 8);
      g.disc(0, 0.028, 0, 0.19, PALE, 16, 0.165);
    },
    // A brush left lying, and the drop that has run off it.
    'ink.brush'(g) {
      g.push().rotY(0.7).at(0, 0.03, 0);
      g.box(0, 0, -0.08, 0.035, 0.035, 0.26, PALE).box(0, 0, 0.06, 0.045, 0.045, 0.04, WHITE);
      g.push().at(0, 0.02, 0.08).rotX(Math.PI / 2).cone(0, 0, 0, 0.032, 0.12, INK, 6).pop();
      g.pop();
      g.disc(0.1, 0.012, 0.12, 0.05, INK, 8);
    },
    // The crane nobody painted: bare paper, edge to edge.
    'ink.crane'(g) {
      g.push().rotY(-0.5);
      crane(g, 0.72, WHITE, WHITE);
      g.pop();
    },
  },

  skyShapes: [
    // Far: the unpainted disc of the sun through the haze, and the furthest range, hardly more than the paper.
    { depth: 0, css: 'left:13%;top:10%;width:15vmin;height:15vmin;border-radius:50%;background:#F8F4E8;box-shadow:0 0 5vmin 2vmin rgba(248,244,232,.75);opacity:.85' },
    { depth: 0, css: `left:-9%;top:6%;width:118%;height:52%;background:${FAR_RANGE} center/100% 100% no-repeat;opacity:.55`, motion: { kind: 'sway', period: 110, x: 0.8 } },
    // The sheet's own margin: a hairline all round, and in the lower left corner the colophon and the seal.
    { depth: 0, css: 'left:1.6vmin;top:1.6vmin;right:1.6vmin;bottom:1.6vmin;border:1px solid rgba(38,38,43,.22);box-shadow:inset 0 0 0 .7vmin rgba(239,231,214,.0),inset 0 0 0 calc(.7vmin + 1px) rgba(38,38,43,.1)' },
    { depth: 0, css: `left:4.2vmin;bottom:31vh;width:7vmin;height:21vmin;background:${COLOPHON} center/contain no-repeat;opacity:.92` },
    // Mid: a nearer range in a bluer, stronger wash, standing to either side so that the middle stays empty.
    { depth: 1, css: `left:-9%;top:22%;width:118%;height:60%;background:${MID_RANGE} center/100% 100% no-repeat;opacity:.5`, motion: { kind: 'sway', period: 80, x: 1.2 } },
    { depth: 1, css: `left:62%;top:15%;width:13vmin;height:6.5vmin;background:${SKEIN} center/contain no-repeat;opacity:.55`, motion: { kind: 'cross', period: 420, x: -1 } },
    // Near: bands of mist between the ranges, which is to say bands of nothing.
    { depth: 2, css: `left:4%;top:38%;width:78vmin;height:13vmin;background:${mist(0.95)};opacity:.9`, motion: [{ kind: 'cross', period: 460 }, { kind: 'breathe', period: 19, amount: 0.25 }] },
    { depth: 2, css: `left:52%;top:55%;width:90vmin;height:15vmin;background:${mist(0.9)};opacity:.85`, motion: [{ kind: 'cross', period: 540, x: -1 }, { kind: 'breathe', period: 23, amount: 0.3 }] },
    { depth: 2, css: `left:30%;top:20%;width:60vmin;height:9vmin;background:${mist(0.85)};opacity:.7`, motion: { kind: 'cross', period: 380 } },
    // Front: the mist the island stands in, along the foot of the sheet.
    { depth: 3, css: `left:-12%;bottom:6%;width:124%;height:24%;background:linear-gradient(rgba(246,241,229,0),rgba(246,241,229,.72) 55%,rgba(246,241,229,0));opacity:.9`, motion: [{ kind: 'sway', period: 46, x: 2 }, { kind: 'breathe', period: 17, amount: 0.3 }] },
  ],

  bridge,
  outlined: KEY,
  get grain(): string {
    return ricePaper();
  },

  /** The Champion as a mountain hermit: a grey robe, a wide hat and a staff cut from a pine. */
  champion(g) {
    g.cyl(0, 0, 0, 0.3, 0.2, 0.86, MID, 7);
    g.box(0, 0.5, 0.2, 0.1, 0.36, 0.03, DARK);
    g.box(-0.3, 0.5, 0, 0.14, 0.4, 0.2, PALE).box(0.3, 0.5, 0, 0.14, 0.4, 0.2, PALE);
    g.sphere(0, 1.04, 0, 0.15, WHITE, 6).cone(0, 1.1, 0, 0.42, 0.2, DARK, 9);
    g.box(0, 0.82, 0.14, 0.12, 0.2, 0.04, WHITE);
    g.box(0.38, 0, 0.1, 0.045, 1.5, 0.045, INK).box(0.46, 1.36, 0.1, 0.22, 0.05, 0.16, GREEN_D);
  },

  animate,
};
