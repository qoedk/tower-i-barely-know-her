import type { JSX } from 'preact';
import { playWorld } from '../data/bonus';
import type { MapDef, Palette, PlayId } from '../data/types';

/**
 * A small floating-island vignette for the world map, the briefing and the codex. It is drawn from the
 * world's real map: every tile is a little column in the stage's own three-tone shading (light top, base
 * left, dark right), so each card shows that island's true outline, its path, its water and its terraces,
 * with Her standing where she really stands. Locked or unbuilt worlds are the same shape in one quiet tone.
 */

const SILHOUETTE = '#2b2b33';

function mix(hex: string, with_: string, amount: number): string {
  const parse = (h: string): [number, number, number] => {
    const n = parseInt(h.replace('#', '').padEnd(6, '0').slice(0, 6), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  const a = parse(hex), b = parse(with_);
  const c = a.map((v, i) => Math.round(v + ((b[i] ?? 0) - v) * amount));
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}
const light = (hex: string): string => mix(hex, '#ffffff', 0.35);
const dark = (hex: string): string => mix(hex, '#2b2b33', 0.3);

type Draw = { flat: boolean; out: JSX.Element[]; n: number };
const pts = (list: number[][]): string => list.map((p) => `${p[0]!.toFixed(1)},${p[1]!.toFixed(1)}`).join(' ');
function poly(d: Draw, points: number[][], fill: string): void {
  const c = d.flat ? SILHOUETTE : fill;
  // A hairline stroke in the fill's own colour closes the seams between neighbouring faces.
  d.out.push(<polygon key={d.n++} points={pts(points)} fill={c} stroke={c} stroke-width="0.35" stroke-linejoin="round" />);
}

/** An isometric box standing on (cx, cy), half-width r, height h. */
function box(d: Draw, cx: number, cy: number, r: number, h: number, colour: string): void {
  const k = r / 2;
  poly(d, [[cx - r, cy], [cx, cy + k], [cx, cy + k - h], [cx - r, cy - h]], colour);
  poly(d, [[cx, cy + k], [cx + r, cy], [cx + r, cy - h], [cx, cy + k - h]], dark(colour));
  poly(d, [[cx - r, cy - h], [cx, cy + k - h], [cx + r, cy - h], [cx, cy - k - h]], light(colour));
}

/** A four-sided roof or spire with its base on (cx, cy). */
function roof(d: Draw, cx: number, cy: number, r: number, h: number, colour: string): void {
  const k = r / 2;
  poly(d, [[cx - r, cy], [cx, cy + k], [cx, cy - h]], colour);
  poly(d, [[cx, cy + k], [cx + r, cy], [cx, cy - h]], dark(colour));
}

/** A soft round crown of leaves or blossom on a short trunk. */
function blob(d: Draw, cx: number, cy: number, r: number, colour: string, trunk: string): void {
  poly(d, [[cx - r * 0.2, cy], [cx + r * 0.2, cy], [cx + r * 0.2, cy - r], [cx - r * 0.2, cy - r]], trunk);
  const y = cy - r * 1.7;
  poly(d, [[cx - r, y], [cx - r * 0.5, y - r * 0.8], [cx + r * 0.5, y - r * 0.8], [cx + r, y], [cx + r * 0.5, y + r * 0.7], [cx - r * 0.5, y + r * 0.7]], colour);
  poly(d, [[cx, y + r * 0.7], [cx + r * 0.5, y + r * 0.7], [cx + r, y], [cx + r * 0.4, y - r * 0.1]], dark(colour));
}

/**
 * Her, in each world's dress, drawn in a 60-unit-tall box with her foot at (x, y); `s` scales it. The pale
 * crown at the top of each is the lamp, capstone or lantern that glows on the real stage. One whose drawing
 * reaches over tiles nearer the camera than her own (Cape Town's mountain) hands back the part that stands on
 * them, and it is drawn once every tile is down.
 */
const MONUMENT: Partial<Record<PlayId, (d: Draw, x: number, y: number, s: number, p: Palette) => void | (() => void)>> = {
  // A round marble lighthouse on a colonnaded drum, cobalt dome, lit lantern room.
  greece(d, x, y, s, p) {
    const cobalt = p.colors.cobalt ?? p.accent;
    box(d, x, y, 13 * s, 5 * s, p.cliff);
    box(d, x, y - 5 * s, 10 * s, 8 * s, p.high);
    box(d, x, y - 13 * s, 12 * s, 2 * s, p.accent);
    box(d, x, y - 15 * s, 6.5 * s, 24 * s, p.high);
    box(d, x, y - 27 * s, 6.8 * s, 2 * s, cobalt);
    box(d, x, y - 39 * s, 9 * s, 2 * s, p.accent);
    box(d, x, y - 41 * s, 5 * s, 6 * s, '#FFF7E2');
    roof(d, x, y - 47 * s, 7 * s, 9 * s, cobalt);
  },
  // An obelisk-tower in stages with a bright floating capstone.
  egypt(d, x, y, s, p) {
    box(d, x, y, 12 * s, 6 * s, p.cliff);
    box(d, x, y - 6 * s, 8.5 * s, 12 * s, p.high);
    box(d, x, y - 18 * s, 10 * s, 2 * s, p.water);
    box(d, x, y - 20 * s, 6 * s, 14 * s, p.high);
    box(d, x, y - 34 * s, 7 * s, 1.6 * s, p.accent);
    box(d, x, y - 35.6 * s, 4.4 * s, 13 * s, p.high);
    roof(d, x, y - 51 * s, 4.6 * s, 8 * s, '#FFF4D6');
  },
  // A stepped temple-tower with a twin stair and a sun-stone on top.
  aztec(d, x, y, s, p) {
    const stone = p.path, red = p.colors.cochineal ?? p.accent;
    for (let i = 0; i < 5; i++) box(d, x, y - i * 7 * s, (17 - i * 2.8) * s, 7 * s, i % 2 ? mix(stone, p.cliff, 0.25) : stone);
    box(d, x, y - 35 * s, 5.5 * s, 9 * s, red);
    box(d, x, y - 44 * s, 7 * s, 2 * s, p.colors.jade ?? p.cliff);
    box(d, x, y - 48 * s, 2.5 * s, 8 * s, p.accent);
  },
  // A dark timber stave tower: three snow-laden roofs, aurora finials, a cold lantern.
  norse(d, x, y, s, p) {
    const timber = p.cliff, snow = p.high, violet = p.colors.auroraViolet ?? p.enemy;
    box(d, x, y, 12 * s, 9 * s, timber);
    roof(d, x, y - 9 * s, 15 * s, 8 * s, snow);
    box(d, x, y - 14 * s, 8.5 * s, 9 * s, timber);
    roof(d, x, y - 23 * s, 11.5 * s, 7 * s, snow);
    box(d, x, y - 28 * s, 5.5 * s, 8 * s, timber);
    box(d, x, y - 36 * s, 3 * s, 3 * s, p.accent);
    roof(d, x, y - 37 * s, 8 * s, 14 * s, snow);
    box(d, x, y - 51 * s, 1.4 * s, 5 * s, violet);
  },
  // A slender pagoda of many roofs.
  china(d, x, y, s, p) {
    const lacquer = p.colors.lacquer ?? p.accent, roofC = p.colors.pine ?? p.cliff;
    box(d, x, y, 11 * s, 3 * s, p.cliff);
    for (let i = 0; i < 6; i++) {
      const r = (8 - i * 0.9) * s, base = y - (3 + i * 8) * s;
      box(d, x, base, r, 5 * s, i % 2 ? p.colors.paper ?? p.path : lacquer);
      box(d, x, base - 5 * s, r + 3.4 * s, 1.2 * s, roofC);
      roof(d, x, base - 6.2 * s, r + 1.4 * s, 2.4 * s, roofC);
    }
    box(d, x, y - 51 * s, 1.2 * s, 6 * s, lacquer);
    box(d, x, y - 57 * s, 2 * s, 2 * s, '#FFF4D6');
  },
  // The keep: white walls on a battered stone base under charcoal roofs, a red gallery, a lit top room.
  japan(d, x, y, s, p) {
    const roofC = p.colors.roofCharcoal ?? p.colors.charcoal ?? '#353535', wall = p.colors.plaster ?? p.high, red = p.colors.bridgeRed ?? p.accent;
    box(d, x, y, 18 * s, 9 * s, p.cliff);
    box(d, x, y - 9 * s, 13 * s, 8 * s, wall);
    box(d, x, y - 17 * s, 17 * s, 1.6 * s, roofC);
    roof(d, x, y - 18.6 * s, 13 * s, 4 * s, roofC);
    box(d, x, y - 21 * s, 9.5 * s, 8 * s, wall);
    box(d, x, y - 29 * s, 13 * s, 1.6 * s, roofC);
    roof(d, x, y - 30.6 * s, 10 * s, 4 * s, roofC);
    box(d, x, y - 33 * s, 7.5 * s, 1.5 * s, red);
    box(d, x, y - 34.5 * s, 5.5 * s, 7 * s, '#FFE9D2');
    box(d, x, y - 41.5 * s, 9.5 * s, 1.5 * s, roofC);
    roof(d, x, y - 43 * s, 8.5 * s, 9 * s, roofC);
  },
  // A lighthouse-shrine: three Prussian roofs over red posts and a paper lantern room.
  kanagawa(d, x, y, s, p) {
    const blue = p.colors.prussian ?? p.waterDeep, red = p.colors.sealRed ?? p.accent, paper = p.high;
    box(d, x, y, 12 * s, 7 * s, p.cliff);
    box(d, x, y - 7 * s, 7.5 * s, 9 * s, paper);
    box(d, x, y - 16 * s, 12.5 * s, 1.5 * s, blue);
    roof(d, x, y - 17.5 * s, 9 * s, 3 * s, blue);
    box(d, x, y - 19.5 * s, 5.5 * s, 8 * s, red);
    box(d, x, y - 27.5 * s, 9.5 * s, 1.5 * s, blue);
    roof(d, x, y - 29 * s, 7 * s, 3 * s, blue);
    box(d, x, y - 31 * s, 3.6 * s, 8 * s, '#FFF1CF');
    box(d, x, y - 39 * s, 7 * s, 1.4 * s, blue);
    roof(d, x, y - 40.4 * s, 6 * s, 9 * s, blue);
    box(d, x, y - 50 * s, 0.9 * s, 6 * s, red);
  },
  // The abbey spire: a buttressed crossing tower, a belfry with a gilt band, four pinnacles and one long slate
  // spire with a gilt point.
  saintmichel(d, x, y, s, p) {
    const slate = p.colors.slate ?? p.waterDeep, stone = mix(p.colors.granite ?? p.cliff, p.colors.sand ?? p.ground, 0.42), gilt = p.accent;
    box(d, x, y, 12 * s, 3 * s, p.cliff);
    box(d, x - 7.5 * s, y - 1.5 * s, 2 * s, 10 * s, mix(stone, '#2b2b33', 0.1));
    box(d, x + 7.5 * s, y - 1.5 * s, 2 * s, 10 * s, mix(stone, '#2b2b33', 0.1));
    box(d, x, y - 3 * s, 8 * s, 15 * s, stone);
    box(d, x, y - 18 * s, 9 * s, 1.2 * s, p.high);
    box(d, x, y - 19.2 * s, 6.5 * s, 9 * s, stone);
    box(d, x, y - 27 * s, 6.7 * s, 0.9 * s, gilt);
    box(d, x, y - 28.2 * s, 7.6 * s, 1.2 * s, p.high);
    roof(d, x - 5.6 * s, y - 29 * s, 1.6 * s, 7 * s, slate);
    roof(d, x + 5.6 * s, y - 29 * s, 1.6 * s, 7 * s, slate);
    roof(d, x, y - 29.4 * s, 5.4 * s, 23 * s, slate);
    roof(d, x, y - 26.6 * s, 1.6 * s, 7 * s, slate);
    box(d, x, y - 52 * s, 0.9 * s, 1.6 * s, gilt);
    box(d, x, y - 53.6 * s, 0.4 * s, 4.5 * s, '#FFF1C7');
  },
  // The lighthouse on the headland: a tarred foot, a white tower with one orange band, a black gallery, the
  // lantern, and a roof of turf.
  faroe(d, x, y, s, p) {
    const tar = p.colors.tar ?? p.enemyTrim, white = p.colors.wool ?? p.high, turf = p.colors.turf ?? p.ground;
    box(d, x, y, 11 * s, 2.5 * s, p.cliff);
    box(d, x, y - 2.5 * s, 7.6 * s, 4.5 * s, tar);
    box(d, x, y - 7 * s, 7 * s, 12 * s, white);
    box(d, x, y - 19 * s, 6.4 * s, 6 * s, p.accent);
    box(d, x, y - 25 * s, 5.8 * s, 13 * s, white);
    box(d, x, y - 38 * s, 8.6 * s, 1.4 * s, tar);
    box(d, x, y - 39.4 * s, 3.8 * s, 6.5 * s, '#FFF3C4');
    box(d, x, y - 45.9 * s, 6 * s, 1 * s, white);
    roof(d, x, y - 46.9 * s, 6.4 * s, 7.5 * s, turf);
    box(d, x, y - 53.4 * s, 0.5 * s, 4.5 * s, tar);
  },
  // A belvedere: an open lower storey, an upper one set askew on it, a cupola and an ochre finial.
  paradox(d, x, y, s, p) {
    const stone = p.high, ink = p.colors.ink ?? p.enemy;
    box(d, x, y, 12 * s, 5 * s, p.cliff);
    box(d, x - 7 * s, y - 5 * s, 1.6 * s, 13 * s, stone);
    box(d, x + 7 * s, y - 5 * s, 1.6 * s, 13 * s, stone);
    box(d, x, y - 3 * s, 1.6 * s, 13 * s, stone);
    box(d, x, y - 18 * s, 11 * s, 2 * s, stone);
    box(d, x + 1.5 * s, y - 21 * s, 7.5 * s, 11 * s, p.path);
    box(d, x + 1.5 * s, y - 32 * s, 10 * s, 1.6 * s, stone);
    box(d, x + 1.5 * s, y - 33.6 * s, 5 * s, 6 * s, p.path);
    roof(d, x + 1.5 * s, y - 39.6 * s, 6.5 * s, 9 * s, ink);
    box(d, x + 1.5 * s, y - 49 * s, 1.1 * s, 5 * s, p.accent);
  },
  // A slender mountain pagoda in ink: five dark roofs narrowing over pale walls, and one gold lantern.
  ink(d, x, y, s, p) {
    const inkC = p.colors.ink ?? p.enemy, wall = p.path, gold = p.colors.gold ?? p.accent;
    box(d, x, y, 9 * s, 6 * s, p.cliff);
    for (let i = 0; i < 5; i++) {
      const r = (6 - i * 0.8) * s, at = y - (6 + i * 8.6) * s;
      box(d, x, at, r * 0.72, 5.6 * s, wall);
      box(d, x, at - 5.6 * s, r * 1.35, 1 * s, inkC);
      roof(d, x, at - 6.6 * s, r * 1.05, 2.6 * s, inkC);
    }
    box(d, x, y - 49 * s, 1.6 * s, 3 * s, gold);
    roof(d, x, y - 52 * s, 1.2 * s, 6 * s, inkC);
  },
  // The Colossus: a bronze figure astride the harbour mouth with a foot on either plinth (the far one is four half-tiles to the left), a crown of rays, a spear, and one arm up with a bowl of fire.
  rhodes(d, x, y, s, p) {
    const bronze = p.colors.bronze ?? p.accent, gilt = mix(bronze, '#F7D56E', 0.6), deep = dark(bronze);
    const q = (c: string, ...pts: [number, number][]): void => poly(d, pts.map(([a, b]) => [x + a * s, y - b * s]), c);
    q(deep, [-23, 0], [-17, 0], [-17, 1.6], [-23, 1.6]); q(deep, [-3, 0], [3, 0], [3, 1.6], [-3, 1.6]);
    q(deep, [-20.4, 1.6], [-19.8, 1.6], [-17.1, 50], [-17.7, 50]); q(gilt, [-18.6, 50], [-16.2, 50], [-17.2, 54.5]);
    q(bronze, [-22, 1.6], [-18, 1.6], [-9.6, 24], [-13.6, 24]); q(dark(bronze), [-2, 1.6], [2, 1.6], [-6.4, 24], [-10.4, 24]);
    q(gilt, [-20.6, 11], [-16.4, 11], [-15.9, 12.6], [-20.1, 12.6]); q(gilt, [-3.9, 11], [0.3, 11], [-0.2, 12.6], [-4.4, 12.6]);
    q(deep, [-14.8, 21.5], [-5.2, 21.5], [-6, 27], [-14, 27]); q(gilt, [-14, 27], [-6, 27], [-6, 28.4], [-14, 28.4]);
    q(bronze, [-13, 28.4], [-7, 28.4], [-5, 39], [-15, 39]); q(dark(bronze), [-9.6, 28.4], [-7, 28.4], [-5, 39], [-9.6, 39]);
    q(bronze, [-15, 39], [-13.4, 37], [-17, 30], [-18.6, 31.2]); q(dark(bronze), [-5.4, 38.6], [-4, 36.6], [0, 42.4], [-1.6, 43.8]); q(dark(bronze), [-1.8, 43.4], [0, 43], [0, 49], [-1.8, 49]);
    q(bronze, [-11, 39], [-9, 39], [-9, 40.4], [-11, 40.4]); q(bronze, [-12.2, 40.4], [-7.8, 40.4], [-7.8, 45.2], [-12.2, 45.2]); q(deep, [-12.4, 43.6], [-7.6, 43.6], [-7.6, 45.4], [-12.4, 45.4]);
    for (let i = 0; i < 7; i++) {
      const a = (0.12 + (i / 6) * 0.76) * Math.PI, cx = -10 + Math.cos(a) * 2.6, cy = 45 + Math.sin(a) * 2.6;
      q(gilt, [cx - Math.sin(a) * 0.9, cy + Math.cos(a) * 0.9], [cx + Math.sin(a) * 0.9, cy - Math.cos(a) * 0.9], [-10 + Math.cos(a) * 8.6, 45 + Math.sin(a) * 8.6]);
    }
    q(gilt, [-3.4, 49], [1.6, 49], [2.6, 51.2], [-4.4, 51.2]); q('#FFF4D6', [-2.8, 51.2], [1, 51.2], [-0.9, 56.5]);
  },
  // The temple: three steps, the dark cella with the gilt goddess before it, a forest of slender columns round both, one broad pediment.
  ephesus(d, x, y, s, p) {
    const marble = p.colors.marble ?? p.high, gold = p.colors.honey ?? p.accent, shade = mix(marble, p.colors.dusk ?? p.enemy, 0.45);
    box(d, x, y, 15 * s, 2 * s, p.cliff);
    box(d, x, y - 2 * s, 13.5 * s, 2 * s, marble);
    box(d, x, y - 4 * s, 12 * s, 2 * s, marble);
    box(d, x, y - 7.5 * s, 7.5 * s, 29 * s, shade);
    box(d, x, y - 3.4 * s, 1.5 * s, 17 * s, gold);
    box(d, x, y - 20.4 * s, 1.9 * s, 2.6 * s, '#FFF1C7');
    for (let i = 0; i < 5; i++) {
      const u = i / 4.6;
      box(d, x - 11 * s * (1 - u), y - 6 * s + 5.5 * s * u, 0.8 * s, 30 * s, marble);
      box(d, x + 11 * s * (1 - u), y - 6 * s + 5.5 * s * u, 0.8 * s, 30 * s, marble);
    }
    box(d, x, y - 0.5 * s, 0.8 * s, 30 * s, marble);
    box(d, x, y - 36 * s, 12.6 * s, 2.6 * s, marble);
    roof(d, x, y - 38.6 * s, 12.6 * s, 9 * s, marble);
    box(d, x, y - 47.4 * s, 0.9 * s, 2.4 * s, gold);
  },
  // A temple front on three steps: four columns under a painted gable, and between the middle two the seated god in gold and ivory.
  olympia(d, x, y, s, p) {
    const ivory = p.colors.ivory ?? p.high, gold = p.colors.gold ?? p.accent, clay = p.colors.clay ?? p.cliff, deep = mix(p.colors.river ?? p.water, '#2c3a4c', 0.62);
    const rect = (x0: number, y0: number, x1: number, y1: number, c: string): void => poly(d, [[x + x0 * s, y - y0 * s], [x + x1 * s, y - y0 * s], [x + x1 * s, y - y1 * s], [x + x0 * s, y - y1 * s]], c);
    for (let i = 0; i < 3; i++) rect(-15 + i, i * 1.6, 15 - i, (i + 1) * 1.6, i % 2 ? ivory : mix(ivory, p.cliff, 0.45));
    rect(-12, 4.8, 12, 34, deep);
    // The god: the throne's back, the robe over his knees, the bare chest with the robe over one shoulder, the head, the sceptre and the small figure on his hand.
    rect(-4.8, 4.8, 4.8, 23, mix(gold, clay, 0.55));
    rect(-3.8, 4.8, 3.8, 12.5, gold);
    rect(-3, 12.5, 3, 21, ivory);
    rect(0.6, 12.5, 3, 21, gold);
    rect(-1.8, 21.6, 1.8, 25.4, ivory);
    rect(-2, 24.6, 2, 26.6, gold);
    rect(4.7, 4.8, 5.5, 30, gold);
    rect(-6.4, 15.5, -4.6, 19.5, gold);
    for (const c of [-12, -8, 8, 12]) rect(c - 1.3, 4.8, c + 1.3, 34, ivory);
    rect(-14, 34, 14, 38, ivory);
    rect(-14, 36, 14, 36.8, deep);
    poly(d, [[x - 15.5 * s, y - 38 * s], [x + 15.5 * s, y - 38 * s], [x, y - 48.5 * s]], clay);
    poly(d, [[x - 11 * s, y - 39.2 * s], [x + 11 * s, y - 39.2 * s], [x, y - 46.2 * s]], ivory);
    rect(-1.3, 40.4, 1.3, 43, gold);
    rect(-0.8, 48.5, 0.8, 51, gold);
  },
  // The gardens: five brick terraces, each smaller than the last, green on every ledge, water falling down the front and a pavilion on top.
  babylon(d, x, y, s, p) {
    const brick = p.colors.brick ?? p.cliff, leaf = p.colors.leaf ?? p.high, lime = p.colors.lime ?? p.path, water = mix(p.water, '#ffffff', 0.55);
    for (let i = 0; i < 5; i++) {
      const r = (14 - i * 2.4) * s, at = y - i * 9 * s;
      box(d, x, at, r, 7.4 * s, i % 2 ? mix(brick, lime, 0.22) : brick);
      box(d, x, at - 7.4 * s, r + 0.5 * s, 1.6 * s, leaf);
      const x0 = x - r * 0.62, x1 = x - r * 0.5;
      poly(d, [[x0, at + r * 0.19], [x1, at + r * 0.25], [x1, at + r * 0.25 - 7.4 * s], [x0, at + r * 0.19 - 7.4 * s]], water);
    }
    box(d, x, y - 45 * s, 2.6 * s, 4 * s, lime);
    box(d, x, y - 49 * s, 3.4 * s, 1 * s, p.accent);
    blob(d, x + 2.6 * s, y - 45 * s, 2.6 * s, leaf, dark(brick));
    box(d, x, y - 50 * s, 0.9 * s, 2.4 * s, '#FFF4D6');
  },
  // The Pharos: a tall square tier, an eight-sided one and a round one, the lit lamp, and a bronze roof with its figure.
  alexandria(d, x, y, s, p) {
    const stone = p.colors.limestone ?? p.high, bronze = p.colors.bronze ?? p.enemyTrim, gold = p.colors.lampGold ?? p.accent;
    box(d, x, y, 10 * s, 3 * s, p.cliff);
    box(d, x, y - 3 * s, 7 * s, 22 * s, stone);
    box(d, x, y - 25 * s, 7.8 * s, 1.2 * s, p.high);
    box(d, x, y - 26.2 * s, 4.6 * s, 12 * s, stone);
    box(d, x, y - 38.2 * s, 5.2 * s, 1 * s, p.high);
    box(d, x, y - 39.2 * s, 2.8 * s, 6 * s, stone);
    box(d, x, y - 45.2 * s, 3.4 * s, 0.9 * s, bronze);
    box(d, x, y - 46.1 * s, 2 * s, 3.4 * s, gold);
    box(d, x, y - 49.5 * s, 3.4 * s, 0.8 * s, bronze);
    roof(d, x, y - 50.3 * s, 3 * s, 4 * s, bronze);
    box(d, x, y - 54.3 * s, 0.5 * s, 3 * s, bronze);
  },
  // The Mausoleum: a tall plain podium, a ring of columns round a dark cella, a stepped pyramid and a gilt chariot.
  halicarnassus(d, x, y, s, p) {
    const marble = p.colors.marble ?? p.high, gilt = p.colors.gilt ?? p.accent, shade = mix(marble, p.colors.wine ?? p.enemy, 0.45);
    box(d, x, y, 13 * s, 2 * s, p.cliff);
    box(d, x, y - 2 * s, 10.5 * s, 16 * s, marble);
    box(d, x, y - 18 * s, 10.9 * s, 1.6 * s, p.colors.bay ?? p.water);
    box(d, x, y - 19.6 * s, 11.2 * s, 1 * s, marble);
    box(d, x, y - 20.6 * s, 7.4 * s, 10.5 * s, shade);
    for (const t of [0, 1 / 3, 2 / 3, 1]) for (const side of [-1, 1]) box(d, x + side * (1 - t) * 9.8 * s, y - 20.6 * s + t * 4.9 * s, 1.15 * s, 10.5 * s, marble);
    box(d, x, y - 31.1 * s, 11.4 * s, 2 * s, marble);
    for (let i = 0; i < 5; i++) box(d, x, y - (33.1 + i * 2.3) * s, (10.4 - i * 1.8) * s, 2.3 * s, marble);
    box(d, x, y - 44.6 * s, 2.6 * s, 1.6 * s, marble);
    box(d, x, y - 46.2 * s, 3.4 * s, 2.8 * s, marble);
    box(d, x, y - 49 * s, 1 * s, 3 * s, gilt);
  },
  // A bell tower: a tall brick shaft on white steps, a gilt clock, an open white bell chamber and a green copper spire.
  venice(d, x, y, s, p) {
    const white = p.high, brass = p.colors.brass ?? p.accent, copper = mix(p.colors.lagoon ?? p.water, white, 0.4);
    box(d, x, y, 9 * s, 3 * s, white);
    box(d, x, y - 3 * s, 6.2 * s, 27 * s, p.cliff);
    box(d, x, y - 23 * s, 6.6 * s, 0.9 * s, white);
    box(d, x, y - 25 * s, 2.2 * s, 3.4 * s, brass);
    box(d, x, y - 30 * s, 7.6 * s, 1.3 * s, white);
    box(d, x - 4.6 * s, y - 31.3 * s, 1.5 * s, 7 * s, white);
    box(d, x + 4.6 * s, y - 31.3 * s, 1.5 * s, 7 * s, white);
    box(d, x, y - 29 * s, 1.5 * s, 7 * s, white);
    box(d, x, y - 32.5 * s, 2.6 * s, 3.4 * s, '#FFF4D6');
    box(d, x, y - 38.3 * s, 7.8 * s, 1.3 * s, white);
    box(d, x, y - 39.6 * s, 5 * s, 3 * s, p.cliff);
    roof(d, x, y - 42.6 * s, 5.4 * s, 13 * s, copper);
    box(d, x, y - 55.6 * s, 0.9 * s, 3 * s, brass);
  },
  // The Lantern Tower: a rose shaft on a marble foot, a deep eave, a marble storey, the lit lantern and a marigold dome.
  india(d, x, y, s, p) {
    const marble = p.path, rose = p.colors.sandstone ?? p.ground, gold = p.accent, blue = p.colors.peacock ?? p.water;
    box(d, x, y, 10 * s, 3 * s, marble);
    box(d, x, y - 3 * s, 6.6 * s, 17 * s, rose);
    box(d, x, y - 12 * s, 6.8 * s, 0.9 * s, marble);
    box(d, x, y - 20 * s, 9.4 * s, 1.3 * s, marble);
    box(d, x - 6.6 * s, y - 20.4 * s, 1.5 * s, 3 * s, marble);
    roof(d, x - 6.6 * s, y - 23.4 * s, 1.9 * s, 3 * s, gold);
    box(d, x + 6.6 * s, y - 20.4 * s, 1.5 * s, 3 * s, marble);
    roof(d, x + 6.6 * s, y - 23.4 * s, 1.9 * s, 3 * s, gold);
    box(d, x, y - 21.3 * s, 4.6 * s, 10 * s, marble);
    box(d, x, y - 29.6 * s, 4.8 * s, 0.8 * s, blue);
    box(d, x, y - 31.3 * s, 7 * s, 1.2 * s, marble);
    box(d, x, y - 32.5 * s, 2.6 * s, 6.5 * s, '#FFE9B0');
    box(d, x, y - 39 * s, 5.4 * s, 1.1 * s, marble);
    box(d, x, y - 40.1 * s, 4.4 * s, 3.4 * s, gold);
    roof(d, x, y - 43.5 * s, 4.4 * s, 7 * s, gold);
    box(d, x, y - 50 * s, 0.7 * s, 4.5 * s, gold);
  },
  // The last lit tower: a stepped base, a ring of columns, a bronze band, a drum of lit windows, a green dome and a lantern.
  atlantis(d, x, y, s, p) {
    const marble = p.colors.marble ?? p.high, bronze = p.accent, green = mix(mix(p.colors.kelp ?? p.water, marble, 0.45), p.colors.abyss ?? p.waterDeep, 0.12);
    box(d, x, y, 12 * s, 2 * s, mix(marble, p.cliff, 0.3));
    box(d, x, y - 2 * s, 10 * s, 2 * s, marble);
    box(d, x, y - 4 * s, 5 * s, 15 * s, mix(marble, p.cliff, 0.2));
    for (const dx of [-7.4, -3.7, 3.7, 7.4]) box(d, x + dx * s, y - (4 - Math.abs(dx) * 0.25) * s, 1.1 * s, 15 * s, marble);
    box(d, x, y - 3.6 * s, 1.1 * s, 15 * s, marble);
    box(d, x, y - 19 * s, 9.6 * s, 1.6 * s, marble);
    box(d, x, y - 20.6 * s, 9.8 * s, 1 * s, bronze);
    box(d, x, y - 21.6 * s, 10.6 * s, 1 * s, marble);
    box(d, x, y - 22.6 * s, 6.4 * s, 9 * s, marble);
    box(d, x - 2.6 * s, y - 23.4 * s, 1 * s, 5.5 * s, '#FFF1C7');
    box(d, x + 2.6 * s, y - 23.4 * s, 1 * s, 5.5 * s, '#FFF1C7');
    box(d, x, y - 31.6 * s, 7.4 * s, 1 * s, bronze);
    box(d, x, y - 32.6 * s, 6 * s, 3 * s, green);
    roof(d, x, y - 35.6 * s, 6 * s, 5 * s, green);
    box(d, x, y - 39.6 * s, 1.8 * s, 3.4 * s, '#FFF1C7');
    box(d, x, y - 43 * s, 2.8 * s, 0.8 * s, marble);
    roof(d, x, y - 43.8 * s, 2.6 * s, 4 * s, bronze);
    box(d, x, y - 47.6 * s, 0.4 * s, 4 * s, bronze);
  },
  // Amalienborg: a tall middle pavilion between two lower wings, pale stone with dark windows, green copper roofs,
  // a rail of urns, and a staff with a long red pennant.
  copenhagen(d, x, y, s0, p) {
    // A palace is broad where the other shores' towers are tall: drawn a quarter larger so that it holds its card.
    const s = s0 * 1.25;
    const stone = p.colors.sandstone ?? p.high, green = p.colors.verdigris ?? p.accent, pane = mix(p.colors.tar ?? '#2B323B', p.colors.harbour ?? p.water, 0.35), red = p.colors.brick ?? p.enemyTrim;
    box(d, x, y, 17 * s, 1.6 * s, mix(stone, '#ffffff', 0.3));
    for (const dx of [-10.5, 10.5]) {
      box(d, x + dx * s, y - 3.4 * s, 4.6 * s, 4.5 * s, mix(stone, p.cliff, 0.45));
      box(d, x + dx * s, y - 7.9 * s, 4.6 * s, 12 * s, stone);
      box(d, x + dx * s, y - 11 * s, 4.7 * s, 4.4 * s, pane);
      box(d, x + dx * s, y - 12 * s, 4.8 * s, 0.9 * s, stone);
      box(d, x + dx * s, y - 19.9 * s, 5.2 * s, 1 * s, mix(stone, '#ffffff', 0.4));
      box(d, x + dx * s, y - 20.9 * s, 4.2 * s, 2.6 * s, green);
      roof(d, x + dx * s, y - 23.5 * s, 4.2 * s, 2.4 * s, green);
    }
    box(d, x, y - 1.6 * s, 6.6 * s, 7 * s, mix(stone, p.cliff, 0.45));
    box(d, x, y - 8.6 * s, 6.6 * s, 22 * s, stone);
    box(d, x, y - 12 * s, 6.7 * s, 8 * s, pane);
    for (const dx of [-4.4, -1.5, 1.5, 4.4]) box(d, x + dx * s, y - (10.4 - Math.abs(dx) * 0.5) * s, 0.75 * s, 12.6 * s, mix(stone, '#ffffff', 0.4));
    box(d, x, y - 21.4 * s, 6.8 * s, 0.9 * s, stone);
    box(d, x, y - 23.4 * s, 6.7 * s, 3.4 * s, pane);
    box(d, x, y - 27.4 * s, 6.8 * s, 0.9 * s, stone);
    box(d, x, y - 30.6 * s, 7.6 * s, 1.3 * s, mix(stone, '#ffffff', 0.4));
    box(d, x, y - 31.9 * s, 6.2 * s, 3.2 * s, green);
    roof(d, x, y - 35.1 * s, 6.2 * s, 3.4 * s, green);
    box(d, x, y - 36.4 * s, 2 * s, 2.4 * s, mix(green, '#ffffff', 0.3));
    box(d, x, y - 38.8 * s, 0.35 * s, 13 * s, '#FFF4D6');
    poly(d, [[x + 0.4 * s, y - 51.8 * s], [x + 8.5 * s, y - 50.2 * s], [x + 0.4 * s, y - 48.6 * s]], red);
  },
  // The unfinished spires: a row of four weathered ones behind, four pale ones in front, the tall one between them
  // stopping short in its scaffolding, and a crane over the lot.
  barcelona(d, x, y, s, p) {
    const stone = p.colors.sand ?? p.high, old = mix(stone, p.colors.terracotta ?? p.cliff, 0.3), crane = p.accent, iron = p.colors.ink ?? p.enemy;
    const spire = (cx: number, cy: number, r: number, h: number, colour: string, tip: string): void => {
      box(d, cx, cy, r, h * 0.3, colour);
      roof(d, cx, cy - h * 0.3, r, h * 0.7, colour);
      box(d, cx, cy - h - 0.6 * s, 0.9 * s, 1.5 * s, tip);
    };
    box(d, x, y, 13 * s, 2 * s, p.high);
    // The crane's mast stands behind everything.
    box(d, x + 9 * s, y - 4 * s, 0.7 * s, 51 * s, crane);
    for (const [i, dx] of [-7.5, -2.5, 2.5, 7.5].entries()) spire(x + dx * s - 2 * s, y - 3.5 * s, 2.6 * s, (i === 1 || i === 2 ? 33 : 27) * s, old, i % 2 ? crane : (p.colors.terracotta ?? p.cliff));
    box(d, x, y - 2 * s, 8 * s, 13 * s, stone);
    // The tall one, and where it stops.
    box(d, x, y - 15 * s, 3.4 * s, 14 * s, stone);
    roof(d, x, y - 29 * s, 3.4 * s, 15 * s, stone);
    box(d, x, y - 41 * s, 2.2 * s, 5 * s, iron);
    box(d, x, y - 46 * s, 2.6 * s, 0.7 * s, mix(stone, iron, 0.3));
    for (const [i, dx] of [-7.5, -2.5, 2.5, 7.5].entries()) spire(x + dx * s + 2 * s, y + 1.5 * s, 2.7 * s, (i === 1 || i === 2 ? 37 : 30) * s, stone, i % 2 ? (p.colors.sea ?? p.water) : crane);
    // The jib, over the top of it all, and the hook.
    poly(d, [[x - 6 * s, y - 55.5 * s], [x + 14 * s, y - 51.5 * s], [x + 14 * s, y - 50.3 * s], [x - 6 * s, y - 54.3 * s]], crane);
    poly(d, [[x + 9 * s, y - 58.5 * s], [x + 9.6 * s, y - 58.5 * s], [x - 2 * s, y - 54.2 * s], [x - 2.6 * s, y - 54.4 * s]], crane);
    poly(d, [[x - 3 * s, y - 54.8 * s], [x - 2.6 * s, y - 54.8 * s], [x - 2.6 * s, y - 48 * s], [x - 3 * s, y - 48 * s]], iron);
    box(d, x - 2.8 * s, y - 46 * s, 1 * s, 1.6 * s, stone);
  },
  // The iron tower: four splayed legs with the round arch between them, two platforms, and the long taper to the mast.
  paris(d, x, y, s, p) {
    const iron = p.colors.iron ?? p.cliff, pale = mix(iron, '#ffffff', 0.2), at = (px: number, py: number): number[] => [x + px * s, y - py * s];
    for (const sgn of [-1, 1]) poly(d, [at(sgn * 13.5, 0), at(sgn * 9, 0), at(sgn * 4.6, 14), at(sgn * 7.4, 14)], sgn < 0 ? iron : dark(iron));
    poly(d, [at(-7.4, 14), at(7.4, 14), at(6.3, 9.4), at(4.2, 11.8), at(0, 12.9), at(-4.2, 11.8), at(-6.3, 9.4)], pale);
    box(d, x, y - 14 * s, 9.4 * s, 2 * s, pale);
    for (const sgn of [-1, 1]) poly(d, [at(sgn * 7.6, 16), at(sgn * 4.6, 16), at(sgn * 2.1, 28), at(sgn * 3.9, 28)], sgn < 0 ? iron : dark(iron));
    poly(d, [at(-4.6, 16), at(4.6, 16), at(2.1, 28), at(-2.1, 28)], mix(iron, '#2b2b33', 0.45));
    box(d, x, y - 28 * s, 5.2 * s, 1.6 * s, pale);
    poly(d, [at(-3.5, 29.6), at(0, 29.6), at(0, 50), at(-1, 50)], iron);
    poly(d, [at(0, 29.6), at(3.5, 29.6), at(1, 50), at(0, 50)], dark(iron));
    box(d, x, y - 50 * s, 1.9 * s, 1.1 * s, pale);
    box(d, x, y - 51.1 * s, 1.2 * s, 2.3 * s, iron);
    box(d, x, y - 53.4 * s, 0.4 * s, 6 * s, iron);
  },
  // The cathedral: a steep roof tiled in zigzags of yellow, green, white and black, and one tall spire beside it.
  vienna(d, x, y, s, p) {
    const stone = mix(p.colors.limestone ?? p.high, p.colors.soot ?? '#2E3138', 0.2), pane = mix(p.colors.soot ?? '#2E3138', p.water, 0.3);
    const glaze = [p.colors.kaiser ?? p.accent, mix(p.colors.copper ?? p.water, '#1d3a2c', 0.3), '#F5F0E2', p.colors.soot ?? '#2E3138'];
    box(d, x + 1 * s, y, 16 * s, 1.6 * s, mix(stone, '#ffffff', 0.3));
    // The nave, with tall windows down its side.
    const nx = x + 4 * s, ny = y - 1.6 * s, r = 9 * s, wall = 11 * s, rise = 17 * s, k = r / 2;
    box(d, nx, ny, r, wall, stone);
    for (const u of [0.2, 0.45, 0.7]) poly(d, [[nx - r + r * u, ny + k * u - 2 * s], [nx - r + r * (u + 0.1), ny + k * (u + 0.1) - 2 * s], [nx - r + r * (u + 0.1), ny + k * (u + 0.1) - 8 * s], [nx - r + r * u, ny + k * u - 8 * s]], pane);
    // The roof: each face is cut into bands whose edges zigzag, and the bands take the four glazes in turn.
    const face = (ax: number, ay: number, bx: number, by: number, shade: (c: string) => string): void => {
      const tx = nx, ty = ny - wall - rise, n = 12, zig = (u: number): number => Math.abs(((u * 3) % 1) - 0.5) * 0.3;
      const at = (u: number, v: number): number[] => {
        const fx = ax + (bx - ax) * u, fy = ay + (by - ay) * u, c = Math.max(0, Math.min(1, v));
        return [fx + (tx - fx) * c, fy + (ty - fy) * c];
      };
      for (let j = -1; j < 6; j++) {
        const lo: number[][] = [], hi: number[][] = [];
        for (let i = 0; i <= n; i++) {
          const u = i / n;
          lo.push(at(u, j * 0.2 + zig(u)));
          hi.push(at(u, (j + 1) * 0.2 + zig(u)));
        }
        poly(d, [...lo, ...hi.reverse()], shade(glaze[(j + 4) % 4]!));
      }
    };
    face(nx - r, ny - wall, nx, ny + k - wall, (c) => c);
    face(nx, ny + k - wall, nx + r, ny - wall, (c) => mix(c, '#1b1b22', 0.22));
    // The south tower: three stages that draw in, and the spire.
    const sx = x - 7.5 * s, sy = y + 1.5 * s;
    box(d, sx, sy, 3.6 * s, 17 * s, stone);
    box(d, sx, sy - 17 * s, 3.9 * s, 0.9 * s, mix(stone, '#ffffff', 0.4));
    box(d, sx, sy - 17.9 * s, 3 * s, 10 * s, stone);
    box(d, sx - 1.5 * s, sy - 20 * s + 0.75 * s, 0.7 * s, 5 * s, pane);
    box(d, sx, sy - 27.9 * s, 3.3 * s, 0.9 * s, mix(stone, '#ffffff', 0.4));
    box(d, sx, sy - 28.8 * s, 2.3 * s, 6 * s, stone);
    roof(d, sx, sy - 34.8 * s, 2.6 * s, 20 * s, mix(stone, p.colors.soot ?? '#2E3138', 0.12));
    box(d, sx, sy - 54.6 * s, 0.4 * s, 1.6 * s, p.colors.kaiser ?? p.accent);
  },
  // The Parliament: a long pale front with a spired pavilion at each end, two slim towers, and between them the
  // drum of tall windows under the red-brown dome and its spire.
  budapest(d, x, y, s0, p) {
    // Broad, like any parliament, on the widest board of the campaign: drawn half as large again so that the dome holds its card.
    const s = s0 * 1.5;
    const stone = p.colors.limestone ?? p.high, red = p.colors.garnet ?? p.accent, iron = p.colors.iron ?? '#39424A';
    const slate = mix(red, iron, 0.3), pane = mix(iron, p.colors.danube ?? p.water, 0.3), pale = mix(stone, '#ffffff', 0.4);
    box(d, x, y, 18 * s, 1.4 * s, pale);
    for (const dx of [-11, 11]) {
      box(d, x + dx * s, y - 3 * s, 5.6 * s, 9 * s, stone);
      box(d, x + dx * s, y - 6.4 * s, 5.7 * s, 3.4 * s, pane);
      for (const m of [-2.8, 0, 2.8]) box(d, x + (dx + m) * s, y - (6.2 - Math.abs(m) * 0.5 + 1.4) * s, 0.5 * s, 3.8 * s, stone);
      box(d, x + dx * s, y - 12 * s, 6 * s, 0.9 * s, pale);
      roof(d, x + dx * s, y - 12.9 * s, 5 * s, 5.5 * s, slate);
      for (const m of [-4.6, 4.6]) {
        box(d, x + (dx + m) * s, y - 10.6 * s, 0.7 * s, 5 * s, pale);
        roof(d, x + (dx + m) * s, y - 15.6 * s, 0.8 * s, 4.6 * s, pale);
      }
    }
    for (const dx of [-6.2, 6.2]) {
      box(d, x + dx * s, y - 4.6 * s, 1.5 * s, 24 * s, stone);
      box(d, x + dx * s, y - 21 * s, 1.55 * s, 3.6 * s, pane);
      box(d, x + dx * s, y - 28.6 * s, 1.8 * s, 0.8 * s, pale);
      roof(d, x + dx * s, y - 29.4 * s, 1.6 * s, 10 * s, slate);
    }
    box(d, x, y - 1.4 * s, 6.6 * s, 14 * s, stone);
    box(d, x, y - 5.4 * s, 6.7 * s, 6.4 * s, pane);
    for (const m of [-4.4, -1.5, 1.5, 4.4]) box(d, x + m * s, y - (5.6 - Math.abs(m) * 0.5) * s, 0.7 * s, 7.2 * s, stone);
    box(d, x, y - 15.4 * s, 7.2 * s, 1 * s, pale);
    box(d, x, y - 16.4 * s, 5 * s, 8.4 * s, stone);
    box(d, x, y - 18 * s, 5.1 * s, 5 * s, pane);
    for (const m of [-3.3, -1.1, 1.1, 3.3]) box(d, x + m * s, y - (18.2 - Math.abs(m) * 0.5) * s, 0.5 * s, 5.4 * s, stone);
    for (const m of [-5, 5]) roof(d, x + m * s, y - 24 * s, 0.7 * s, 5 * s, pale);
    box(d, x, y - 24.8 * s, 5.6 * s, 0.9 * s, pale);
    box(d, x, y - 25.7 * s, 4.7 * s, 3.2 * s, red);
    roof(d, x, y - 28.9 * s, 4.7 * s, 8.6 * s, red);
    box(d, x, y - 36 * s, 1.3 * s, 2.6 * s, '#FFF4D6');
    box(d, x, y - 38.6 * s, 1.7 * s, 0.6 * s, pale);
    roof(d, x, y - 39.2 * s, 1.3 * s, 9 * s, red);
    box(d, x, y - 47.6 * s, 0.3 * s, 2.6 * s, p.colors.ochre ?? '#EBBE48');
  },
  // The cathedral of Milan: a wide white front under a low gable, six buttresses running up through it into spires,
  // five dark doors, and behind it the octagon with the tallest spire of all and a gilt point.
  milan(d, x, y, s0, p) {
    // A front that is broader than it is tall: drawn a little larger so that it holds its card.
    const s = s0 * 1.35;
    const marble = p.colors.marble ?? p.high, shade = mix(marble, p.colors.iron ?? '#2E3138', 0.14), pane = mix(p.colors.iron ?? '#2E3138', p.colors.canal ?? p.water, 0.3);
    const slope = (dx: number): number => 12.5 + (1 - Math.abs(dx) / 14) * 12;
    box(d, x, y, 16 * s, 1.4 * s, mix(marble, '#ffffff', 0.4));
    // The octagon and the great spire, behind the front.
    box(d, x, y - 22 * s, 3.4 * s, 8 * s, shade);
    for (const dx of [-3.2, 3.2]) roof(d, x + dx * s, y - 30 * s, 0.7 * s, 6 * s, marble);
    roof(d, x, y - 30 * s, 2.6 * s, 19 * s, marble);
    box(d, x, y - 48.6 * s, 0.4 * s, 3.4 * s, '#F1C75A');
    // The forest behind the gable's edge.
    for (const dx of [-11, -5.4, 5.4, 11]) roof(d, x + dx * s, y - (slope(dx) - 1) * s, 0.7 * s, 8 * s, shade);
    // The front.
    poly(d, [[x - 14 * s, y - 1.4 * s], [x + 14 * s, y - 1.4 * s], [x + 14 * s, y - 12.5 * s], [x, y - 24.5 * s], [x - 14 * s, y - 12.5 * s]], marble);
    for (const [i, dx] of [-10.7, -5.35, 0, 5.35, 10.7].entries()) {
      box(d, x + dx * s, y - 1.4 * s, (i === 2 ? 1.5 : 1.15) * s, (i === 2 ? 5.4 : 4) * s, mix(p.colors.brick ?? p.enemyTrim, '#2E3138', 0.5));
      box(d, x + dx * s, y - (i === 2 ? 9 : 7.4) * s, 0.7 * s, (i === 2 ? 3.6 : 2.6) * s, pane);
    }
    box(d, x, y - 15.5 * s, 0.9 * s, 4.4 * s, pane);
    for (const dx of [-13.4, -8, -2.7, 2.7, 8, 13.4]) {
      box(d, x + dx * s, y - 1.4 * s, 0.75 * s, slope(dx) * s, mix(marble, '#ffffff', 0.5));
      roof(d, x + dx * s, y - (slope(dx) + 1.4) * s, 0.9 * s, (6 + (14 - Math.abs(dx)) * 0.25) * s, marble);
    }
  },
  // The Opera on the fjord: a low white marble roof rising in slopes from the water to a tall plain fly tower, with
  // the glass of the foyer under it, and the lantern of a winter evening on top.
  oslo(d, x, y, s0, p) {
    const s = s0 * 1.3;
    const snow = p.colors.snow ?? p.high, shade = mix(snow, p.colors.fjord ?? p.water, 0.18), glass = mix(p.colors.fjord ?? p.water, '#1E2A3A', 0.35);
    box(d, x, y, 16 * s, 3 * s, shade);
    // The foyer's glass, set back under the roof.
    box(d, x - 2 * s, y - 3 * s, 9 * s, 7 * s, glass);
    // The roof: one broad white slope from the water's edge up to the top of the glass, and a flat top.
    poly(d, [[x - 16 * s, y - 3 * s], [x, y + 5 * s], [x + 6 * s, y - 13 * s], [x - 8 * s, y - 20 * s]], snow);
    poly(d, [[x, y + 5 * s], [x + 16 * s, y - 3 * s], [x + 16 * s, y - 6 * s], [x + 6 * s, y - 13 * s]], mix(snow, '#2b2b33', 0.2));
    // The fly tower, standing up out of the back of the roof.
    box(d, x + 3 * s, y - 12 * s, 6 * s, 20 * s, mix(snow, p.colors.fjord ?? p.water, 0.08));
    box(d, x + 3 * s, y - 32 * s, 1.6 * s, 3 * s, '#FFF1C4');
  },
  // The Elbphilharmonie: a dark brick warehouse on the river's point, a dark band of plaza, a taller body of pale glass
  // on top, and the white roof rising and falling in crests along her length, highest at the east end.
  hamburg(d, x, y, s0, p) {
    const s = s0 * 1.3;
    const brick = mix(p.colors.brick ?? p.accent, p.colors.slate ?? SILHOUETTE, 0.25), sail = p.colors.sail ?? '#F3F1EA';
    const glass = mix(p.colors.alster ?? p.water, sail, 0.55), band = mix(p.colors.slate ?? SILHOUETTE, glass, 0.3);
    const r = 12 * s, k = r / 2;
    box(d, x, y, r, 13 * s, brick);
    // Rows of small dark windows in the brick.
    for (let row = 0; row < 3; row++)
      for (const f of [0.25, 0.5, 0.75]) {
        const wx = x - r + f * r, wy = y + f * k - (3 + row * 3.5) * s;
        poly(d, [[wx - 0.7 * s, wy], [wx + 0.7 * s, wy + 0.35 * s], [wx + 0.7 * s, wy - 1.6 * s], [wx - 0.7 * s, wy - 1.95 * s]], mix(brick, SILHOUETTE, 0.5));
      }
    box(d, x, y - 13 * s, r - 0.4 * s, 2 * s, band);
    const t = y - 15 * s;
    box(d, x, t, r + 0.4 * s, 14 * s, glass);
    // The roof: crests and troughs along both seen faces, the highest at the east (screen-right) corner.
    const top = t - 14 * s;
    const R = r + 0.4 * s, K = R / 2;
    const left = [3.5, 0.6, 4.5, 1.6].map((h, i) => [x - R + (i / 3) * R, top + (i / 3) * K - h * s]);
    const right = [1.6, 6, 2.4, 9.5].map((h, i) => [x + (i / 3) * R, top + K - (i / 3) * K - h * s]);
    const crest = [...left, ...right.slice(1)];
    // Glass up to the roof's line, then the roof's white top and its front edge.
    poly(d, [[x - R, top], [x, top + K], ...crest.slice(0, 4).reverse()], glass);
    poly(d, [[x, top + K], [x + R, top], ...crest.slice(3).reverse()], mix(glass, SILHOUETTE, 0.12));
    poly(d, [...crest, [x, top - K - 6 * s]], light(sail));
    poly(d, [...crest, ...crest.map(([a, b]) => [a!, b! + 1.2 * s]).reverse()], sail);
    // A few lit rooms behind the glass.
    for (const f of [0.3, 0.6]) box(d, x + f * R, t + (1 - f) * K - 6 * s, 0.9 * s, 1.4 * s, '#FFF4D6');
  },
  // The Arctic Cathedral: white triangular panels standing one behind another, each taller than the one behind,
  // rising to one tall sharp triangle at the front with its great wall of lit glass. Architecture only, no cross.
  tromso(d, x, y, s, p) {
    const snow = p.colors.snow ?? p.high, shade = mix(snow, p.colors.night ?? p.enemy, 0.14), lamp = p.colors.lamp ?? '#FFD98A';
    box(d, x - 2 * s, y, 9 * s, 2 * s, p.cliff);
    for (let k = 0; k < 7; k++) {
      const u = (6 - k) * 1.6 * s, px = x + u, py = y - 2 * s - u * 0.5, w = (6 + k * 0.9) * s, h = (22 + k * 3.7) * s;
      // The panel's edge, seen past its own face, then its face.
      poly(d, [[px + w, py + w / 2], [px + w + 1.2 * s, py + w / 2 - 0.6 * s], [px + 1.2 * s, py - h - 0.6 * s], [px, py - h]], dark(snow));
      poly(d, [[px - w, py - w / 2], [px + w, py + w / 2], [px, py - h]], k % 2 ? snow : shade);
      if (k < 6) poly(d, [[px - 0.3 * s, py - h + 2 * s], [px + 0.3 * s, py - h + 2 * s], [px + 0.3 * s, py - h + 8 * s], [px - 0.3 * s, py - h + 8 * s]], mix(lamp, snow, 0.4));
      if (k === 6) {
        // The glass wall, lit, between plain upright mullions.
        const g = 0.78, top = py - h * 0.86;
        poly(d, [[px - w * g, py - (w * g) / 2 - s], [px + w * g, py + (w * g) / 2 - s], [px, top]], mix(lamp, '#2b2b33', 0.12));
        for (const m of [-0.5, 0, 0.5]) {
          const mx = px + m * w * g, my = py + (m * w * g) / 2 - s, mt = top + Math.abs(m) * (py - top) * 0.9;
          poly(d, [[mx - 0.3 * s, my], [mx + 0.3 * s, my], [mx + 0.3 * s, mt], [mx - 0.3 * s, mt]], snow);
        }
        box(d, px, py + 2 * s, 3.2 * s, 4 * s, snow);
      }
    }
  },
  // Table Mountain as it stands over the city, drawn over its own tiles in the map's own projection (a tile is 10
  // across and 5 deep; heights are a little taller than life so that she reads on a card): Devil's Peak and the
  // saddle at the east end, the long level table with sheer cliffs over green slopes, the gorge, the cable and the
  // tablecloth. Lion's Head and Signal Hill stand across the Nek on tiles that are drawn after her, so they are
  // handed back to be drawn last.
  capetown(d, x, y, s, p) {
    const k = s / 0.95, U = 5 * k, V = 5.6 * 1.4 * k;
    const stone = p.colors.sandstone ?? p.cliff, scrub = p.colors.fynbos ?? '#6E8B4E', cloud = p.colors.cloud ?? p.high;
    const band = mix(stone, '#2b2b33', 0.25), upper = mix(scrub, '#2b2b33', 0.12);
    // A point `dx` tiles east-west, `dy` up and `dz` front-back of her tile's centre.
    const P = (dx: number, dy: number, dz: number): number[] => [x + (dx - dz) * U, y - 1.5 * k + (dx + dz) * U * 0.5 - dy * V];
    // A hill seen from the map's corner: a lit face and a shaded one, `low` up to `split` of its height and `cap`
    // above, coming to a point or (with `flat`, the share of its width left at the top) to a level crown.
    const hill = (cx: number, cy: number, cz: number, rx: number, rz: number, h: number, split: number, low: string, cap: string, flat = 0): void => {
      const q = Math.SQRT1_2, a = rx * q, b = rz * q;
      const up = (ex: number, ez: number, t: number): number[] => P(cx + ex * (1 - t * (1 - flat)), cy + h * t, cz + ez * (1 - t * (1 - flat)));
      poly(d, [up(-a, b, 0), up(a, b, 0), up(a, b, split), up(-a, b, split)], low);
      poly(d, [up(a, b, 0), up(a, -b, 0), up(a, -b, split), up(a, b, split)], dark(low));
      if (split < 1) {
        poly(d, [up(-a, b, split), up(a, b, split), up(a, b, 1), up(-a, b, 1)], cap);
        poly(d, [up(a, b, split), up(a, -b, split), up(a, -b, 1), up(a, b, 1)], dark(cap));
      }
      if (flat > 0) poly(d, [up(-a, b, 1), up(a, b, 1), up(a, -b, 1), up(-a, -b, 1)], light(split < 1 ? cap : low));
    };
    const XL = -6.5, XR = 3.5, XE = -6.05, XW = 2.45, ZF = 0.5, ZM = -0.1, ZC = -0.55, ZB = -2.1, BENCH = 0.75, SHELF = 1.5, TOP = 3;
    // Devil's Peak: its far shoulder, the summit, and the ridge down to the saddle and up to the table's end.
    hill(-12.2, -0.5, -0.5, 1, 1, 1.1, 1, scrub, scrub);
    hill(-10.65, -0.5, -0.85, 1.85, 1.55, 2.5, 0.42, scrub, stone);
    poly(d, [P(-9.9, 1.2, -1.5), P(-8.5, 1.1, -1.5), P(-7.8, 1, -1.5), P(-6.4, 1.5, -1.5), P(-6.4, 0, -0.5), P(-8.5, 0, -0.5), P(-9.9, -0.5, -0.5)], upper);
    // The table: its level top, the cliffs with their layers and gullies, and the sheer west end.
    poly(d, [P(XE, TOP, ZB), P(XW, TOP, ZB), P(XW, TOP, ZC), P(XE, TOP, ZC)], light(mix(stone, scrub, 0.3)));
    poly(d, [P(XE, SHELF, ZC), P(XW, SHELF, ZC), P(XW, TOP, ZC), P(XE, TOP, ZC)], stone);
    poly(d, [P(XW, SHELF, ZC), P(XW, SHELF, ZB), P(XW, TOP, ZB), P(XW, TOP, ZC)], dark(stone));
    for (const by of [2, 2.45]) poly(d, [P(XE, by, ZC), P(XW, by, ZC), P(XW, by + 0.07, ZC), P(XE, by + 0.07, ZC)], band);
    for (const gx of [-4.5, -2.55, 1.1]) poly(d, [P(gx, SHELF, ZC), P(gx + 0.22, SHELF, ZC), P(gx + 0.22, TOP, ZC), P(gx, TOP, ZC)], band);
    // The slopes under the cliffs, steeper above the break, turning the corner at the west end; the gorge and the
    // cut at its foot where the path arrives.
    poly(d, [P(XL, 0, ZF), P(XR, 0, ZF), P(XR - 0.6, BENCH, ZM), P(XL, BENCH, ZM)], scrub);
    poly(d, [P(XL, BENCH, ZM), P(XR - 0.6, BENCH, ZM), P(XW, SHELF, ZC), P(XL, SHELF, ZC)], upper);
    poly(d, [P(XR, 0, ZF), P(XR, 0, ZB), P(XW, SHELF, ZB), P(XW, SHELF, ZC)], dark(scrub));
    poly(d, [P(-0.2, SHELF, ZC), P(0.2, SHELF, ZC), P(0.2, TOP, ZC), P(-0.2, TOP, ZC)], mix(stone, '#2b2b33', 0.45));
    poly(d, [P(-0.5, 0, ZF), P(0.5, 0, ZF), P(0.2, SHELF, ZC), P(-0.2, SHELF, ZC)], mix(stone, '#2b2b33', 0.2));
    // The cloth: a level sheet on the eastern half of the top, and lobes of it over the edge.
    poly(d, [P(XE + 0.2, TOP + 0.06, ZC - 1), P(-0.75, TOP + 0.06, ZC - 1), P(-0.75, TOP + 0.06, ZC + 0.15), P(XE + 0.2, TOP + 0.06, ZC + 0.15)], cloud);
    for (const [cx, len] of [[-5.2, 0.45], [-3.9, 0.3], [-2.7, 0.5], [-1.5, 0.3]] as const)
      poly(d, [P(cx - 0.4, TOP + 0.06, ZC + 0.15), P(cx + 0.4, TOP + 0.06, ZC + 0.15), P(cx + 0.28, TOP - len, ZC + 0.15), P(cx - 0.28, TOP - len, ZC + 0.15)], cloud);
    // The upper cable station on the western edge, and the cable down to the station on the road.
    box(d, P(1.35, TOP, -0.8)[0]!, P(1.35, TOP, -0.8)[1]!, 1.5 * k, 1.6 * k, p.accent);
    poly(d, [P(1.2, TOP + 0.3, -0.38), P(1.32, TOP + 0.3, -0.38), P(3.42, 0, 1.2), P(3.3, 0, 1.2)], '#2E3138');
    return () => {
      // Signal Hill, low and round-backed, then Lion's Head in front of it: a cone with the rock of its summit.
      hill(9.05, -1, -0.75, 1.4, 0.8, 0.9, 1, scrub, scrub, 0.45);
      hill(6.7, -0.5, -0.5, 1.45, 1.45, 1.5, 1, scrub, scrub, 0.24);
      hill(6.7, 1, -0.5, 0.36, 0.36, 0.5, 0, stone, stone, 0.7);
    };
  },
  // Kronborg on its point: the square of pale sandstone wings under green copper, a stepped gable on each front,
  // the gate, a round tower and a square one at the near corners, and at the far corner the Trumpeters' Tower,
  // much the tallest, with its spire of three copper lanterns stacked one on another.
  helsingor(d, x, y, s0, p) {
    const s = s0 * 1.15;
    const stone = p.colors.sandstone ?? p.high, copper = p.colors.copper ?? p.accent, white = p.colors.sail ?? '#F5F2EA', glass = mix(p.colors.sound ?? p.water, '#1E2A3A', 0.45);
    // The Trumpeters' Tower, behind.
    const tx = x, ty = y - 7.5 * s;
    box(d, tx, ty, 3.4 * s, 27 * s, stone);
    box(d, tx, ty - 27 * s, 3.8 * s, 0.9 * s, white);
    box(d, tx, ty - 27.9 * s, 3 * s, 2.6 * s, copper);
    box(d, tx, ty - 30.5 * s, 2.3 * s, 2.4 * s, mix(copper, '#2b2b33', 0.1));
    box(d, tx, ty - 32.9 * s, 1.6 * s, 2.2 * s, copper);
    roof(d, tx, ty - 35.1 * s, 1.2 * s, 7 * s, copper);
    box(d, tx, ty - 42.1 * s, 0.5 * s, 1.6 * s, '#FFF4D6');
    // The four wings round the courtyard, under one copper roof.
    box(d, x, y, 15 * s, 10 * s, stone);
    box(d, x, y - 9.4 * s, 15.3 * s, 0.8 * s, mix(white, stone, 0.3));
    roof(d, x, y - 10.2 * s, 15.3 * s, 7 * s, copper);
    // Stepped gables on both fronts, and rows of windows.
    for (const [gx, gy] of [[x - 7.5 * s, y - 6.3 * s], [x + 7.5 * s, y - 6.3 * s]] as const) {
      box(d, gx, gy, 2.4 * s, 2.4 * s, stone);
      box(d, gx, gy - 2.4 * s, 1.5 * s, 1.6 * s, stone);
      box(d, gx, gy - 4 * s, 0.7 * s, 1.2 * s, stone);
    }
    for (const u of [0.2, 0.4, 0.6, 0.8]) {
      for (const h of [3, 6.5]) {
        poly(d, [[x - 15 * s * (1 - u) - 0.5 * s, y + 7.5 * s * u - h * s], [x - 15 * s * (1 - u) + 0.5 * s, y + 7.5 * s * u + 0.25 * s - h * s], [x - 15 * s * (1 - u) + 0.5 * s, y + 7.5 * s * u - (h + 1.6) * s], [x - 15 * s * (1 - u) - 0.5 * s, y + 7.5 * s * u - (h + 1.85) * s]], glass);
        poly(d, [[x + 15 * s * u - 0.5 * s, y + 7.5 * s * (1 - u) - h * s], [x + 15 * s * u + 0.5 * s, y + 7.5 * s * (1 - u) - 0.25 * s - h * s], [x + 15 * s * u + 0.5 * s, y + 7.5 * s * (1 - u) - (h + 1.85) * s], [x + 15 * s * u - 0.5 * s, y + 7.5 * s * (1 - u) - (h + 1.6) * s]], glass);
      }
    }
    // The round tower at the right-hand corner and the square one at the left, each with its copper cap.
    box(d, x + 13.5 * s, y + 0.5 * s, 2.4 * s, 15 * s, stone);
    box(d, x + 13.5 * s, y - 14.5 * s, 2.7 * s, 0.7 * s, white);
    box(d, x + 13.5 * s, y - 15.2 * s, 1.7 * s, 1.8 * s, copper);
    roof(d, x + 13.5 * s, y - 17 * s, 1.4 * s, 7 * s, copper);
    box(d, x - 13.5 * s, y + 0.5 * s, 2.8 * s, 13.5 * s, stone);
    box(d, x - 13.5 * s, y - 13 * s, 3.1 * s, 0.7 * s, white);
    roof(d, x - 13.5 * s, y - 13.7 * s, 3 * s, 4.5 * s, copper);
  },
  // The cathedral of Strasbourg: a tall red sandstone front strung with pale tracery, three doors under gables, the
  // round rose in the middle, and on the left-hand tower only the open octagon and the single spire.
  strasbourg(d, x, y, s0, p) {
    const s = s0 * 1.1;
    const sand = p.colors.sandstone ?? p.accent, cream = p.colors.cream ?? p.high;
    const pale = mix(sand, cream, 0.5), shade = mix(sand, '#2B1E1E', 0.2), deep = mix(sand, '#1E1A1A', 0.6), glass = mix('#33407A', sand, 0.18);
    const rect = (x0: number, y0: number, x1: number, y1: number, c: string): void => poly(d, [[x + x0 * s, y - y0 * s], [x + x1 * s, y - y0 * s], [x + x1 * s, y - y1 * s], [x + x0 * s, y - y1 * s]], c);
    const ring = (cx: number, cy: number, r: number, c: string): void =>
      poly(d, Array.from({ length: 12 }, (_, i) => [x + (cx + Math.cos((i / 12) * Math.PI * 2) * r) * s, y - (cy + Math.sin((i / 12) * Math.PI * 2) * r) * s]), c);
    box(d, x, y, 14 * s, 1.4 * s, pale);
    // The front's side, in shade, then the front itself up to the platform.
    poly(d, [[x + 12 * s, y - 1.4 * s], [x + 14 * s, y - 2.4 * s], [x + 14 * s, y - 23 * s], [x + 12 * s, y - 22 * s]], shade);
    rect(-12, 1.4, 12, 22, sand);
    // The harp strings over both towers.
    for (const c of [-8, 8]) for (let i = 0; i < 7; i++) rect(c - 3.3 + i * 1.1, 8.5, c - 3 + i * 1.1, 21.5, pale);
    rect(-12, 8, 12, 8.8, pale);
    rect(-12, 18.4, 12, 19.2, pale);
    // The doors under their gables.
    for (const [c, w, h] of [[0, 3.2, 5.4], [-8, 2.2, 4.2], [8, 2.2, 4.2]] as const) {
      poly(d, [[x + (c - w / 2 - 0.8) * s, y - (h + 0.6) * s], [x + (c + w / 2 + 0.8) * s, y - (h + 0.6) * s], [x + c * s, y - (h + 4.4) * s]], pale);
      poly(d, [[x + (c - w / 2) * s, y - 1.4 * s], [x + (c + w / 2) * s, y - 1.4 * s], [x + (c + w / 2) * s, y - h * s], [x + c * s, y - (h + 1.6) * s], [x + (c - w / 2) * s, y - h * s]], deep);
    }
    // The rose.
    ring(0, 13.4, 4.1, pale);
    ring(0, 13.4, 3.4, glass);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI;
      poly(d, [[x + Math.cos(a) * 3.3 * s, y - (13.4 + Math.sin(a) * 3.3) * s], [x - Math.cos(a) * 3.3 * s, y - (13.4 - Math.sin(a) * 3.3) * s], [x - Math.cos(a) * 3.3 * s + 0.3 * s, y - (13.4 - Math.sin(a) * 3.3) * s], [x + Math.cos(a) * 3.3 * s + 0.3 * s, y - (13.4 + Math.sin(a) * 3.3) * s]], pale);
    }
    ring(0, 13.4, 0.9, pale);
    // The south tower stops at the platform, under a small cap.
    box(d, x + 8 * s, y - 22 * s, 2 * s, 1.6 * s, sand);
    roof(d, x + 8 * s, y - 23.6 * s, 2.2 * s, 1.6 * s, mix(p.colors.slate ?? '#4E5866', sand, 0.2));
    // The north tower: the open octagon, its stair turrets, and the spire to a point.
    rect(-10.6, 22, -5.4, 31, sand);
    for (const c of [-9.3, -6.7]) rect(c - 0.5, 23.2, c + 0.5, 30, deep);
    for (const c of [-11.2, -4.8]) {
      rect(c - 0.5, 22, c + 0.5, 31.5, pale);
      poly(d, [[x + (c - 0.6) * s, y - 31.5 * s], [x + (c + 0.6) * s, y - 31.5 * s], [x + c * s, y - 34 * s]], pale);
    }
    rect(-10.9, 31, -5.1, 31.8, pale);
    poly(d, [[x - 10.4 * s, y - 31.8 * s], [x - 5.6 * s, y - 31.8 * s], [x - 8 * s, y - 52 * s]], sand);
    for (let i = 1; i < 6; i++) {
      const v = i / 6.5, half = 2.4 * (1 - v) + 0.2;
      rect(-8 - half, 31.8 + v * 20.2, -8 + half, 32.4 + v * 20.2, pale);
    }
    rect(-8.3, 51, -7.7, 54, pale);
  },
};

/**
 * The further shores (decision 44) before each has its own drawing: a plain tower with a lit top, so the map and
 * the briefing have something true to the palette to show. Each world's builder replaces its entry.
 */
const plainTower = (d: Draw, x: number, y: number, s: number, p: Palette): void => {
  box(d, x, y, 11 * s, 5 * s, p.cliff);
  box(d, x, y - 5 * s, 7 * s, 30 * s, p.high);
  box(d, x, y - 35 * s, 10 * s, 1.6 * s, p.accent);
  roof(d, x, y - 36.6 * s, 8 * s, 10 * s, p.accent);
  box(d, x, y - 47 * s, 2 * s, 3 * s, '#FFF4D6');
};

/** What grows on each island's scenery ground: [kind, crown colour]. */
const GROWTH: Record<PlayId, ['cone' | 'blob', string]> = {
  greece: ['blob', '#9DB59A'],
  egypt: ['blob', '#5FA892'],
  aztec: ['blob', '#3E8F5A'],
  norse: ['cone', '#2F6B5E'],
  china: ['cone', '#2F5D50'],
  japan: ['blob', '#F7CAD0'],
  kanagawa: ['blob', '#457B9D'],
  // Nothing grows on paper: small stone finials stand where the trees would.
  paradox: ['cone', '#B9B3A6'],
  // Pines in dilute ink.
  ink: ['cone', '#6F7A74'],
  // Cypresses, dark and narrow, in every court of the town and round the acropolis.
  rhodes: ['cone', '#4F6F52'],
  // Cypresses, dark and narrow, behind the temple.
  ephesus: ['cone', '#3E5A4B'],
  // Olives, low and silvery.
  olympia: ['blob', '#9AA878'],
  // Date palms and garden trees: the one green on a board of brick.
  babylon: ['blob', '#4F8F4A'],
  // Date palms, round-headed at this size, in the city's squares and along the island's rim.
  alexandria: ['blob', '#6F9A62'],
  // Olives, grey-green and round, on every terrace nobody has built on yet.
  halicarnassus: ['blob', '#93A27C'],
  // The further shores (decision 44); each world's builder may change its own.
  // Little grows on the mount but what the gardens keep: round clipped shrubs in the grey-green of the salt meadow.
  saintmichel: ['blob', '#7F9A6C'],
  // One tree to a square, the dusty green of the lagoon.
  venice: ['blob', '#8FA277'],
  // No trees stand up to this wind: cairns of grey stone mark the scenery ground instead.
  faroe: ['cone', '#8C9196'],
  // Mango trees, round and dark, the garden's own green.
  india: ['blob', '#4F8F5E'],
  // Kelp, not trees: tall dark fronds on the sea bed.
  atlantis: ['cone', '#3E8C6C'],
  // The cities (.claude/rules/worlds-and-maps.md); each world's builder sets its own and draws Her in `MONUMENT`.
  // Limes, clipped round, in rows along the Lakes and the King's Garden.
  copenhagen: ['blob', '#8FA382'],
  // Plane trees down the promenade and pines on the hill: one clear green.
  barcelona: ['blob', '#6E9F58'],
  // Plane trees along the quays and in the garden.
  paris: ['blob', '#7FA06A'],
  // Chestnuts, round and heavy, down every avenue and all over the Prater.
  vienna: ['blob', '#8FA070'],
  // Planes along both quays and the boulevard, broad and loose.
  budapest: ['blob', '#7A9A68'],
  // Plane trees: along the canal, round the castle and in the park behind it.
  milan: ['blob', '#6F9272'],
  // Spruce, dark and snowy, in the park and on every hill round the city.
  oslo: ['cone', '#3D6650'],
  // Limes and planes, round and heavy, in the parks and along the Alster.
  hamburg: ['blob', '#6F9A72'],
  // Plane trees along the quays and limes on the squares, beginning to turn.
  strasbourg: ['blob', '#8C9F62'],
  // Beeches on the cliff and limes along the lanes: a fresh green under the copper.
  helsingor: ['blob', '#7A9A62'],
  // Spruce under snow, dark against the white.
  tromso: ['cone', '#2F4F44'],
  // Stone pines and silver trees on the lower slopes, fynbos above them.
  capetown: ['blob', '#6F9A5A'],
};

const FALLBACK: Palette = {
  colors: {}, sky: ['#9CC9D6', '#F4EFE6'], ground: '#EDE6D8', path: '#E0D2B8', high: '#F7F2E8', cliff: '#CFC3AC', water: '#7FB0C0', waterDeep: '#4F8496',
  accent: '#B9795F', enemy: '#56658A', enemyTrim: '#B9795F',
};
/** A plain slab for a world whose map is not built yet. */
const BLANK: MapDef['terrain'] = ['ssssssss', 'ssssssss', 'ssssssss', 'ssssssss', 'sssssMss', 'ssssssss'];

interface Cell { type: string; y: number }

function cells(world: PlayId): { grid: (Cell | null)[][]; w: number; h: number } {
  const map = playWorld(world)?.map;
  const terrain = map?.terrain ?? BLANK;
  const h = terrain.length, w = Math.max(...terrain.map((r) => r.length));
  const grid: (Cell | null)[][] = [];
  for (let z = 0; z < h; z++) {
    const row: (Cell | null)[] = [];
    for (let x = 0; x < w; x++) {
      const ch = terrain[z]?.[x] ?? ' ';
      if (ch === ' ') { row.push(null); continue; }
      const e = Number(map?.elevation[z]?.[x] ?? '1');
      row.push({ type: ch, y: (Number.isFinite(e) ? e : 0) * 0.5 + (ch === '#' ? 0.35 : ch === '~' ? -0.12 : 0) });
    }
    grid.push(row);
  }
  return { grid, w, h };
}

const cache = new Map<string, { out: JSX.Element[]; box: string }>();

function build(world: PlayId, flat: boolean): { out: JSX.Element[]; box: string } {
  const key = `${world}:${flat ? 1 : 0}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const p = playWorld(world)?.palette ?? FALLBACK;
  const { grid, w, h } = cells(world);
  const d: Draw = { flat, out: [], n: 0 };
  // Half-width of a tile on the page, and the height of one world unit.
  const U = 5, V = U * 1.12;
  const sx = (x: number, z: number): number => (x - z) * U;
  const sy = (x: number, z: number, y: number): number => (x + z) * U * 0.5 - y * V;
  const at = (x: number, z: number): Cell | null => grid[z]?.[x] ?? null;
  /** How far a column hangs below the island: short at the rim, deepest in the middle (as on the stage). */
  const depth = (x: number, z: number): number => {
    for (let r = 1; r <= 3; r++)
      for (let dx = -r; dx <= r; dx++)
        for (let dz = -r; dz <= r; dz++)
          if (Math.max(Math.abs(dx), Math.abs(dz)) === r && !at(x + dx, z + dz)) return 0.8 + r * 0.75;
    return 3.8;
  };
  const [growth, leaf] = GROWTH[world];
  let mon: { x: number; z: number; y: number } | null = null;
  const later: (() => void)[] = [];
  const last: (() => void)[] = [];
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  const see = (x: number, y: number): void => {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  };
  // Back to front, so nearer columns cover the ones behind.
  for (let s = 0; s <= w + h - 2; s++)
    for (let x = Math.max(0, s - h + 1); x <= Math.min(w - 1, s); x++) {
      const z = s - x, c = at(x, z);
      if (!c) continue;
      const top = c.type === 'P' || c.type === 'E' || c.type === 'M' ? p.path : c.type === 'H' ? p.high : c.type === '#' ? p.cliff : c.type === '~' ? p.water : p.ground;
      const side = c.type === '~' ? mix(p.water, '#ffffff', 0.35) : p.cliff;
      const x0 = x - 0.5, x1 = x + 0.5, z0 = z - 0.5, z1 = z + 0.5, y = c.y;
      // The two faces the camera sees, wherever the neighbour in front is lower or missing.
      const nz = at(x, z + 1), nx = at(x + 1, z);
      const lowZ = nz ? nz.y : y - depth(x, z), lowX = nx ? nx.y : y - depth(x, z);
      if (lowZ < y - 0.01) poly(d, [[sx(x0, z1), sy(x0, z1, y)], [sx(x1, z1), sy(x1, z1, y)], [sx(x1, z1), sy(x1, z1, lowZ)], [sx(x0, z1), sy(x0, z1, lowZ)]], nz ? side : mix(side, p.sky[p.sky.length - 1]!, 0.18));
      if (lowX < y - 0.01) poly(d, [[sx(x1, z1), sy(x1, z1, y)], [sx(x1, z0), sy(x1, z0, y)], [sx(x1, z0), sy(x1, z0, lowX)], [sx(x1, z1), sy(x1, z1, lowX)]], dark(nx ? side : mix(side, p.sky[p.sky.length - 1]!, 0.18)));
      poly(d, [[sx(x0, z0), sy(x0, z0, y)], [sx(x1, z0), sy(x1, z0, y)], [sx(x1, z1), sy(x1, z1, y)], [sx(x0, z1), sy(x0, z1, y)]], c.type === '.' && (x + z) % 2 ? mix(top, '#2b2b33', 0.03) : top);
      see(sx(x0, z1), sy(x0, z1, y));
      see(sx(x1, z0), sy(x1, z0, y));
      see(0, sy(x0, z0, y));
      see(0, sy(x1, z1, Math.min(lowZ, lowX)));
      if (c.type === 'M') mon = { x, z, y };
      // A scattering of what grows there, on scenery ground only, chosen by position so it never changes.
      if (c.type === 's' && (x * 7 + z * 13) % 5 === 0) {
        const cx = sx(x, z), cy = sy(x, z, y);
        if (growth === 'cone') roof(d, cx, cy, 2.6, 8, leaf);
        else blob(d, cx, cy, 2.8, leaf, dark(p.cliff));
        see(cx, cy - 9);
      }
      if (mon && mon.x === x && mon.z === z) {
        const m = mon;
        // Her column is drawn once everything behind and beside her is down, so she stands clear.
        later.push(() => {
          const rest = (MONUMENT[world] ?? plainTower)(d, sx(m.x, m.z), sy(m.x, m.z, m.y) + 1.5, 0.95, p);
          if (rest) last.push(rest);
        });
        see(sx(x, z), sy(x, z, y) - 60);
      }
      // She goes in as soon as the tiles that could hide her feet are drawn: one diagonal later.
      if (later.length && mon && x + z > mon.x + mon.z + 1) later.shift()!();
    }
  for (const f of later) f();
  for (const f of last) f();
  // Fit the drawing in a 10:9 frame with a small margin.
  const pad = 4;
  let bw = maxX - minX + pad * 2, bh = maxY - minY + pad * 2;
  const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
  if (bw / bh < 10 / 9) bw = (bh * 10) / 9;
  else bh = (bw * 9) / 10;
  const made = { out: d.out, box: `${(cx - bw / 2).toFixed(1)} ${(cy - bh / 2).toFixed(1)} ${bw.toFixed(1)} ${bh.toFixed(1)}` };
  cache.set(key, made);
  return made;
}

export function Island({ world, locked = false, class: cls }: { world: PlayId; locked?: boolean; class?: string }): JSX.Element {
  const flat = locked || !playWorld(world);
  const { out, box: viewBox } = build(world, flat);
  return (
    <svg class={`island ${flat ? 'flat' : ''} ${cls ?? ''}`} viewBox={viewBox} aria-hidden="true" focusable="false">
      {out}
    </svg>
  );
}
