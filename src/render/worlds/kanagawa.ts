import * as THREE from 'three';
import { GREAT_WAVE, kanagawa as def } from '../../data/worlds/kanagawa';
import type { Palette } from '../../data/types';
import { waveIsDue } from '../../sim/events/kanagawa';
import { GameMap, type Tile } from '../../sim/map';
import { registerBoss } from '../bosses';
import { inkOctopus } from '../bosses/inkOctopus';
import { umibozu, WADE_OFFSET } from '../bosses/umibozu';
import { mixHex, shiftHex } from '../color';
import { Geo, flatMaterial } from '../geo';
import type { AnimateCtx, Animator, BridgeSpan, WorldArt } from './types';

registerBoss('inkOctopus', inkOctopus);
registerBoss('umibozu', umibozu);

/**
 * Kanagawa: a living woodblock print. Flat pigment, dark key-lines, a paper grain, and one enormous wave held
 * at the far-left edge of the sheet. Everything here is drawn from the world's seven palette colours.
 */
const C = def.palette.colors;
const PRUSSIAN = C.prussian!,
  MID = C.midBlue!,
  FOAM = C.foam!,
  PAPER = C.paper!,
  SAND = C.sand!,
  KEY = C.keyLine!,
  SEAL = C.sealRed!;
const WHITE = '#F8F3E4';
const PINE = '#2E5A72';
const BARK = '#7D6848';
const GLOW = '#FFF3CF';

const MAP = new GameMap(def.map);
const WATER_Y = -0.1;

/** Repeatable scatter: the print must not change between visits. */
const rnd = (i: number): number => {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const isWater = (t: Tile | undefined): boolean => !t || t.type === 'WATER' || t.type === 'VOID';
const isPath = (t: Tile | undefined): boolean =>
  !!t && (t.type === 'PATH' || t.type === 'ENTRANCE' || t.type === 'MONUMENT');

const isLand = (t: Tile | undefined): boolean => !!t && !isWater(t) && !isPath(t);
/**
 * A stretch of boardwalk with no rock of its own height beside it stands on stilts: its sea faces are drawn
 * as open pier legs. The rest is laid on the rock, which shows as a cliff under it.
 */
const stilted = (t: Tile): boolean => {
  if (t.type !== 'PATH') return false;
  for (const [dx, dz] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ] as const) {
    const nb = MAP.tile(t.x + dx, t.z + dz);
    if (isLand(nb) && Math.abs(nb!.y - t.y) <= 0.75) return false;
  }
  return true;
};
/** The water Umibōzu wades in: the tile on the left hand of every step of the route (see WADE_OFFSET). */
const LANES = new Set<string>();
{
  const r = MAP.groundRoutes[0]!;
  for (let i = 0; i < r.points.length - 1; i++) {
    const a = r.points[i]!,
      b = r.points[i + 1]!;
    LANES.add(`${a.x + (b.z - a.z) * WADE_OFFSET},${a.z - (b.x - a.x) * WADE_OFFSET}`);
  }
}

// ───────────────────────────── the great wave: shape ─────────────────────────────

/** The wave stands along the x = 0 edge, from the far corner to the left corner, and curls towards +x. */
export const WAVE = { z0: -0.5, z1: 13.5, baseX: 1.35 };

/** Crest height along the edge: one great peak near the left corner and a lesser shoulder behind it. */
export function waveHeight(z: number): number {
  return 1.2 + 5.3 * Math.exp(-(((z - 9.5) / 2.8) ** 2)) + 2.6 * Math.exp(-(((z - 3.2) / 1.8) ** 2));
}
/** Cross-section of the hollow face, relative to the base line: t = 0 at the water, t = 1 at the lip. */
function faceX(h: number, t: number): number {
  return -0.2 * h * Math.sin(Math.PI * Math.pow(t, 0.85)) + 0.25 * h * t ** 4;
}
/** World position of the lip at z. */
export function waveLip(z: number): { x: number; y: number } {
  const h = waveHeight(z);
  return { x: WAVE.baseX + faceX(h, 1), y: h };
}

/** A mesh with key-lines on its hard edges, as the stage does for static geometry. */
function inked(g: Geo, line: THREE.LineBasicMaterial, angle = 28): THREE.Group {
  const group = new THREE.Group();
  const geo = g.build();
  group.add(new THREE.Mesh(geo, flatMaterial()));
  group.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, angle), line));
  return group;
}

/** A tapering hook of foam in the x-y plane, starting at the current origin and curling forward and down. */
function claw(g: Geo, size: number, thick: number, curl = 0.56): void {
  let len = size,
    w = size * 0.5,
    th = thick;
  for (let k = 0; k < 5; k++) {
    g.box(len / 2, -w, 0, len, w, th, k >= 3 ? WHITE : FOAM);
    g.at(len * 0.9, 0, 0).rotZ(-curl);
    len *= 0.8;
    w *= 0.7;
    th *= 0.82;
  }
}

function buildWave(line: THREE.LineBasicMaterial, pawZ: number): { body: THREE.Group; claws: THREE.Group } {
  const NS = 56,
    NT = 8,
    dz = (WAVE.z1 - WAVE.z0) / NS;
  const g = new Geo();
  const seg: number[] = [];
  const P = (x: number, y: number, z: number): number[] => [x, y, Math.min(WAVE.z1, Math.max(WAVE.z0, z))];
  // Nudged towards the camera so a line never fights the surface it sits on.
  const ink = (a: number[], b: number[]): void => {
    seg.push(a[0]! + 0.02, a[1]! + 0.02, a[2]! + 0.02, b[0]! + 0.02, b[1]! + 0.02, b[2]! + 0.02);
  };
  const lean = (t: number): number => -0.9 * t * t;
  const bands = [
    PRUSSIAN,
    PRUSSIAN,
    MID,
    PRUSSIAN,
    '#16294A',
    PRUSSIAN,
    PRUSSIAN,
    MID,
    '#16294A',
    PRUSSIAN,
    MID,
  ];
  interface Col {
    face: number[][];
    cap: number[][];
    b1: number[];
    b2: number[];
  }
  const cols: Col[] = [];
  for (let i = 0; i <= NS; i++) {
    const z = WAVE.z0 + i * dz,
      h = waveHeight(z);
    // The foam cap bites down the face in teeth: alternate columns reach further.
    const tf = i % 2 ? 0.91 : 0.7 - 0.12 * rnd(i);
    const face: number[][] = [],
      cap: number[][] = [];
    for (let j = 0; j <= NT; j++) {
      const t = (tf * j) / NT;
      face.push(P(faceX(h, t), h * t, z + lean(t)));
    }
    for (let j = 0; j <= 2; j++) {
      const t = tf + ((1 - tf) * j) / 2;
      cap.push(P(faceX(h, t), h * t, z + lean(t)));
    }
    const lx = faceX(h, 1);
    cols.push({
      face,
      cap,
      b1: P(lx - 0.045 * h - 0.12, h * 1.025, z + lean(1) - 0.1),
      b2: P(lx - 0.3 * h - 0.5, h * 0.93, z + lean(1) - 0.4),
    });
  }
  for (let i = 0; i < NS; i++) {
    const a = cols[i]!,
      b = cols[i + 1]!,
      hex = bands[i % bands.length]!;
    for (let j = 0; j < NT; j++)
      g.quad(
        b.face[j]!,
        a.face[j]!,
        a.face[j + 1]!,
        b.face[j + 1]!,
        j >= NT - 2 ? shiftHex(hex, -0.05) : hex,
        true,
      );
    for (let j = 0; j < 2; j++)
      g.quad(b.cap[j]!, a.cap[j]!, a.cap[j + 1]!, b.cap[j + 1]!, j ? WHITE : FOAM, true);
    g.quad(b.cap[2]!, a.cap[2]!, a.b1, b.b1, WHITE, true);
    g.quad(b.b1, a.b1, a.b2, b.b2, i % 3 === 1 ? shiftHex(MID, -0.07) : MID, true);
    ink(a.cap[2]!, b.cap[2]!);
    ink(a.cap[0]!, b.cap[0]!);
    ink(a.b1, b.b1);
    ink(a.b2, b.b2);
    ink(a.face[0]!, b.face[0]!);
    if (bands[(i + 1) % bands.length] !== hex) for (let j = 0; j < NT; j++) ink(b.face[j]!, b.face[j + 1]!);
    if (i % 3 === 1) ink(a.b1, a.b2);
  }
  // The cut end facing the viewer at the left corner: the curl in section.
  const end = cols[NS]!,
    hub = P(-0.5, waveHeight(WAVE.z1) * 0.45, WAVE.z1);
  const rim = [...end.face, ...end.cap.slice(1), end.b1, end.b2, P(end.b2[0]! - 0.3, 0, WAVE.z1)];
  for (let k = 0; k < rim.length - 1; k++) {
    g.tri(
      hub[0]!,
      hub[1]!,
      hub[2]!,
      rim[k]![0]!,
      rim[k]![1]!,
      rim[k]![2]!,
      rim[k + 1]![0]!,
      rim[k + 1]![1]!,
      rim[k + 1]![2]!,
      k < NT ? MID : FOAM,
      true,
    );
    ink(rim[k]!, rim[k + 1]!);
  }
  const bodyGeo = g.build();
  const body = new THREE.Group();
  body.add(new THREE.Mesh(bodyGeo, flatMaterial()));
  const lines = new THREE.BufferGeometry();
  lines.setAttribute('position', new THREE.Float32BufferAttribute(seg, 3));
  body.add(new THREE.LineSegments(lines, line));

  // Claws of foam along the lip, largest where the wave is tallest, with flung droplets beyond them.
  const cg = new Geo();
  let n = 0;
  for (let z = WAVE.z0 + 0.6; z < WAVE.z1 - 0.3; z += 0.3 + rnd(n) * 0.22, n++) {
    if (Math.abs(z - pawZ) < 0.8) continue;
    const h = waveHeight(z),
      size = 0.12 + 0.075 * h * (0.6 + rnd(n + 40) * 0.7);
    const x = faceX(h, 1) - 0.03,
      zz = z + lean(1);
    cg.push()
      .at(x, h * (0.99 + 0.02 * rnd(n + 7)), zz)
      .rotY((rnd(n + 3) - 0.5) * 0.5)
      .rotZ(0.25 + rnd(n + 9) * 0.3);
    claw(cg, size, 0.1 + 0.022 * h);
    cg.pop();
    for (let d = 0; d < 2; d++) {
      const r = 0.035 + 0.012 * h * rnd(n * 3 + d);
      cg.sphere(
        x + size * (1.5 + d * 0.8 + rnd(n + d)),
        h * (0.93 - d * 0.07) - rnd(n * 5 + d) * 0.3,
        zz + (rnd(n + d * 11) - 0.5) * 0.4,
        r,
        d ? WHITE : FOAM,
        5,
      );
    }
  }
  return { body, claws: inked(cg, line, 40) };
}

/** The claw that is really a cat's paw, raised to beckon. Built around its wrist so it can wave. */
function buildPaw(line: THREE.LineBasicMaterial): THREE.Group {
  const g = new Geo();
  g.box(0, -0.34, 0, 0.17, 0.34, 0.17, FOAM);
  g.push().at(0.02, 0.06, 0).scale(1, 0.85, 0.8).sphere(0, 0, 0, 0.2, WHITE, 8).pop();
  for (const t of [-0.11, 0, 0.11]) g.sphere(0.1, 0.2 - Math.abs(t) * 0.4, t, 0.075, WHITE, 6);
  // Pads, on the side the viewer sees.
  g.sphere(0.2, 0.03, 0.02, 0.06, SAND, 6);
  for (const t of [-0.1, 0, 0.1]) g.sphere(0.17, 0.2 - Math.abs(t) * 0.4, t + 0.02, 0.03, SAND, 5);
  return inked(g, line, 50);
}

/** The mooring frame: beam length on the classic diagonal, beam thickness and the height of the first beam. */
const TRIBAR = { len: 1.3, w: 0.17, y0: 0.22 };

/**
 * The beams and posts of the mooring frame at (x, z), for a camera at `yaw`, `pitch`. Three beams run along +x,
 * +y and +z; the free end of the last one is drawn over the foot of the first only if the whole run points
 * straight at the camera, so the three lengths are in the proportions of the camera's direction. On the classic
 * diagonal that is three equal beams; on an upright screen the camera has turned (DECISIONS 37) and they differ.
 */
function buildTribar(line: THREE.LineBasicMaterial, x: number, z: number, wood: string, yaw: number, pitch: number): THREE.Group {
  const { len, w, y0 } = TRIBAR;
  const k = len * Math.sqrt(3),
    lx = k * Math.cos(pitch) * Math.sin(yaw),
    ly = k * Math.sin(pitch),
    lz = k * Math.cos(pitch) * Math.cos(yaw);
  const g = new Geo();
  g.cyl(x, WATER_Y - 0.05, z, 0.07, 0.07, y0 + 0.2, BARK, 6).cyl(x + lx, WATER_Y - 0.05, z, 0.07, 0.07, y0 + 0.2, BARK, 6);
  g.box(x + lx / 2, y0, z, lx + w, w, w, wood, true);
  g.box(x + lx, y0, z, w, ly + w, w, wood);
  g.box(x + lx, y0 + ly, z + lz / 2, w, w, lz + w, wood, true);
  g.box(x + lx, y0 + ly - 0.01, z + lz, w + 0.03, w + 0.02, 0.06, SEAL, true);
  return inked(g, line);
}

// ───────────────────────────── scenery ─────────────────────────────

/** A wavy brush stroke lying flat: `n` short segments of width `w` starting at (x, z) along angle `a`. */
function stroke(
  g: Geo,
  x: number,
  y: number,
  z: number,
  a: number,
  len: number,
  w: number,
  hex: string,
  bow = 0.5,
): void {
  const n = 5;
  let px = x,
    pz = z,
    ang = a - bow / 2;
  for (let i = 0; i < n; i++) {
    const nx = px + Math.cos(ang) * (len / n),
      nz = pz - Math.sin(ang) * (len / n);
    const ox = Math.sin(ang) * w * 0.5,
      oz = Math.cos(ang) * w * 0.5;
    const k = 1 - Math.abs(i - (n - 1) / 2) / n;
    g.quad(
      [px - ox * k, y, pz - oz * k],
      [px + ox * k, y, pz + oz * k],
      [nx + ox * k, y, nz + oz * k],
      [nx - ox * k, y, nz - oz * k],
      hex,
      true,
    );
    px = nx;
    pz = nz;
    ang += bow / (n - 1);
  }
}

/** A flat half-rosette of foam with its straight side on a shore edge. `dir` 0 bulges towards +x, 1 towards +z. */
function scallop(g: Geo, x: number, y: number, z: number, r: number, dir: number, hex: string): void {
  const n = 6;
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI - Math.PI / 2,
      a1 = ((i + 1) / n) * Math.PI - Math.PI / 2;
    const p = (a: number): number[] =>
      dir === 0
        ? [x + Math.cos(a) * r, y, z - Math.sin(a) * r]
        : [x + Math.sin(a) * r, y, z + Math.cos(a) * r];
    const q0 = p(a0),
      q1 = p(a1);
    if (dir === 0) g.tri(x, y, z, q0[0]!, q0[1]!, q0[2]!, q1[0]!, q1[1]!, q1[2]!, hex, true);
    else g.tri(x, y, z, q1[0]!, q1[1]!, q1[2]!, q0[0]!, q0[1]!, q0[2]!, hex, true);
  }
}

function rock(g: Geo, x: number, y: number, z: number, k: number, seed: number, pal: Palette): void {
  const n = 2 + Math.floor(rnd(seed) * 2);
  g.disc(x, y + 0.012, z, 0.5 * k, FOAM, 9, 0.3 * k);
  for (let i = 0; i < n; i++) {
    const a = rnd(seed + i * 3) * 6.28,
      d = i ? 0.2 * k : 0,
      w = (0.42 - i * 0.1) * k,
      h = (0.3 + rnd(seed + i) * 0.35 - i * 0.08) * k;
    const cx = x + Math.cos(a) * d,
      cz = z + Math.sin(a) * d;
    g.push()
      .at(cx, y - 0.05, cz)
      .rotY(rnd(seed + i * 7));
    g.box(0, 0, 0, w, h, w * 0.85, pal.cliff);
    g.pyramid(0, h, 0, w, 0.16 * k, w * 0.85, pal.ground);
    g.pop();
  }
}

function pine(g: Geo, x: number, y: number, z: number, k: number): void {
  // A wind-bent trunk in three joints, then flat layered pads of needles.
  g.push().at(x, y, z).rotZ(-0.12);
  g.box(0, 0, 0, 0.12 * k, 0.5 * k, 0.12 * k, BARK);
  g.at(0, 0.48 * k, 0)
    .rotZ(0.4)
    .box(0, 0, 0, 0.1 * k, 0.45 * k, 0.1 * k, BARK);
  g.at(0, 0.43 * k, 0)
    .rotZ(-0.6)
    .box(0, 0, 0, 0.08 * k, 0.4 * k, 0.08 * k, BARK);
  g.pop();
  const pads: [number, number, number, number][] = [
    [-0.2, 0.78, 0.05, 0.36],
    [0.22, 1.0, -0.08, 0.4],
    [-0.02, 1.22, 0.04, 0.32],
    [0.3, 1.36, 0.1, 0.22],
  ];
  for (const [px, py, pz, r] of pads) {
    g.dome(x + px * k, y + py * k, z + pz * k, r * k, PINE, 8, 2, 0.4);
    g.disc(x + px * k, y + py * k + 0.001, z + pz * k, r * k, PINE, 8);
  }
}

function boatHull(g: Geo, len: number, wood: string, trim: string): void {
  // A slim hull with a raised prow; built along x, centred, floating on y = 0.
  g.box(0, -0.04, 0, len * 0.7, 0.2, 0.36, wood);
  g.push()
    .at(len * 0.35, -0.04, 0)
    .rotZ(0.32)
    .box(len * 0.14, 0, 0, len * 0.3, 0.18, 0.3, wood)
    .pop();
  g.push()
    .at(-len * 0.35, -0.04, 0)
    .rotZ(-0.2)
    .box(-len * 0.09, 0, 0, len * 0.2, 0.17, 0.32, wood)
    .pop();
  g.box(0, 0.16, 0.17, len * 0.72, 0.035, 0.03, trim).box(0, 0.16, -0.17, len * 0.72, 0.035, 0.03, trim);
  g.box(-0.1, 0.16, 0, 0.05, 0.035, 0.36, trim).box(0.25, 0.16, 0, 0.05, 0.035, 0.36, trim);
}

function fisher(g: Geo, x: number, y: number, z: number): void {
  g.box(x, y, z, 0.14, 0.2, 0.14, MID);
  g.sphere(x, y + 0.26, z, 0.06, PAPER, 6);
  g.cone(x, y + 0.29, z, 0.14, 0.09, SAND, 8);
}

/** Where the two far boats under sail drift to and fro: [x0, z0, x1, z1] each, over open water. */
const SAIL_LANES: [number, number, number, number][] = [
  [19.4, 13.4, 23.2, 13.42],
  [12.4, -0.1, 18.4, 0],
];

const scenery: WorldArt['scenery'] = {
  /** Plank seams, edge beams, pier legs over the water and a lamp post at every turn of the route. */
  boardwalk(g, _it, _y, pal) {
    const seam = shiftHex(pal.path, -0.13),
      beam = shiftHex(pal.path, -0.07),
      post = shiftHex(pal.path, -0.2);
    const r = MAP.groundRoutes[0]!;
    r.points.forEach((p, i) => {
      const a = r.points[i - 1] ?? p,
        b = r.points[i + 1] ?? p;
      const y = p.y + 0.008,
        x = p.x,
        z = p.z;
      const alongX = a.z === b.z,
        alongZ = a.x === b.x,
        turn = !alongX && !alongZ,
        deck = r.deck[i]!,
        tile = MAP.tile(x, z)!;
      if (deck || tile.type !== 'MONUMENT') {
        for (const k of [-0.5, -0.25, 0, 0.25]) {
          if (alongX || (turn && k < 0))
            g.quad(
              [x + k - 0.012, y, z + 0.44],
              [x + k + 0.012, y, z + 0.44],
              [x + k + 0.012, y, z - 0.44],
              [x + k - 0.012, y, z - 0.44],
              seam,
              true,
            );
          if (alongZ || (turn && k >= 0))
            g.quad(
              [x - 0.44, y, z + k + 0.012],
              [x + 0.44, y, z + k + 0.012],
              [x + 0.44, y, z + k - 0.012],
              [x - 0.44, y, z + k - 0.012],
              seam,
              true,
            );
        }
      }
      // A deck is all bridge from here down (see `bridge`): it has no kerb, no legs and no lamp.
      if (deck) return;
      if (tile.type !== 'MONUMENT') {
        // Edge beams wherever the walk does not continue.
        const sides: [number, number][] = [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ];
        for (const [dx, dz] of sides) {
          if ((a.x - x === dx && a.z - z === dz) || (b.x - x === dx && b.z - z === dz)) continue;
          const nb = MAP.tile(x + dx, z + dz);
          if (isPath(nb) && Math.abs(nb!.y - p.y) <= 0.5 && !MAP.bridgeOver(x + dx, z + dz)) continue;
          g.box(x + dx * 0.46, p.y, z + dz * 0.46, dx ? 0.08 : 1, 0.05, dz ? 0.08 : 1, beam);
        }
      }
      // Seen from the fixed camera only the +x and +z faces show. Under a stilted stretch they become open
      // pier legs, tied across every so often so that a tall one reads as a timber stage and not a wall.
      if (stilted(tile))
        for (const [dx, dz] of [
          [1, 0],
          [0, 1],
        ] as const) {
          const nb = MAP.tile(x + dx, z + dz);
          if (!isWater(nb)) continue;
          const fx = x + dx * 0.503,
            fz = z + dz * 0.503,
            top = p.y - 0.14;
          if (dx)
            g.quad(
              [fx, WATER_Y, z + 0.44],
              [fx, WATER_Y, z - 0.44],
              [fx, top, z - 0.44],
              [fx, top, z + 0.44],
              pal.waterDeep,
              true,
            );
          else
            g.quad(
              [x - 0.44, WATER_Y, fz],
              [x + 0.44, WATER_Y, fz],
              [x + 0.44, top, fz],
              [x - 0.44, top, fz],
              pal.waterDeep,
              true,
            );
          for (const s of [-0.44, 0.44])
            g.box(
              x + dx * 0.5 + (dx ? 0 : s),
              -0.14,
              z + dz * 0.5 + (dz ? 0 : s),
              0.11,
              p.y + 0.14,
              0.11,
              post,
            );
          const ties = Math.max(p.y > 0.7 ? 1 : 0, Math.round(p.y / 0.8));
          for (let k = 1; k <= ties; k++)
            g.box(
              x + dx * 0.52,
              (p.y - 0.14) * (k / (ties + 1)) + (ties === 1 ? -0.02 : 0),
              z + dz * 0.52,
              dx ? 0.05 : 0.9,
              0.07,
              dz ? 0.05 : 0.9,
              post,
            );
        }
      if (turn) {
        // A lamp on the outside of the bend.
        const ox = x - (a.x - x + b.x - x) * 0.43,
          oz = z - (a.z - z + b.z - z) * 0.43;
        g.box(ox, p.y, oz, 0.06, 0.62, 0.06, post);
        g.box(ox, p.y + 0.62, oz, 0.17, 0.2, 0.17, WHITE).pyramid(ox, p.y + 0.82, oz, 0.26, 0.11, 0.26, SEAL);
      }
    });
  },

  /** The low ground the wave reaches: a damp fringe and ripple marks, so tide tiles read without a legend. */
  tideMarks(g, _it, _y, pal) {
    const wet = mixHex(pal.ground, MID, 0.28);
    for (const t of MAP.tiles) {
      if (!t.tide) continue;
      const y = t.y + 0.006,
        path = isPath(t);
      if (!path) {
        // A damp wash over the whole tile, then two ripple strokes in the corners a tower leaves bare.
        g.quad(
          [t.x - 0.5, y, t.z + 0.5],
          [t.x + 0.5, y, t.z + 0.5],
          [t.x + 0.5, y, t.z - 0.5],
          [t.x - 0.5, y, t.z - 0.5],
          (t.x + t.z) % 2 ? wet : shiftHex(wet, -0.025),
          true,
        );
        stroke(g, t.x - 0.44, y + 0.004, t.z + 0.4, 0.1, 0.5, 0.05, FOAM, 0.9);
        stroke(g, t.x - 0.06, y + 0.004, t.z - 0.36, 0.1, 0.5, 0.05, FOAM, -0.9);
      }
      // Foam licking the visible edges.
      for (const [dx, dz] of [
        [1, 0],
        [0, 1],
      ] as const) {
        if (!isWater(MAP.tile(t.x + dx, t.z + dz)) || path) continue;
        for (const s of [-0.3, 0.05, 0.36]) {
          const r = 0.09 + rnd(t.x * 7 + t.z * 13 + s * 10) * 0.05;
          if (dx) scallop(g, t.x + 0.5, y + 0.006, t.z + s, r, 0, WHITE);
          else scallop(g, t.x + s, y + 0.006, t.z + 0.5, r, 1, WHITE);
        }
      }
    }
  },

  /** Rock faces as the print would cut them: strata lines, and a blue wash where the stone stands in the sea. */
  cliffs(g, _it, _y, pal) {
    const strata = shiftHex(pal.cliff, -0.12),
      wet = mixHex(pal.cliff, MID, 0.5),
      wetter = mixHex(pal.cliff, PRUSSIAN, 0.6);
    const topOf = (t: Tile | undefined): number => (!t ? WATER_Y : t.type === 'BLOCKED' ? t.y + 0.35 : t.y);
    for (const t of MAP.tiles) {
      if (t.type === 'WATER' || t.type === 'VOID') continue;
      const top = topOf(t);
      for (const [dx, dz] of [
        [1, 0],
        [0, 1],
      ] as const) {
        const nb = MAP.tile(t.x + dx, t.z + dz),
          sea = isWater(nb),
          lo = sea ? WATER_Y : topOf(nb);
        // Stilted boardwalk shows its legs instead, and a riser between two steps of the road is the stair's.
        if (top - lo < 0.4 || (sea && stilted(t)) || (isPath(t) && isPath(nb))) continue;
        const seed = t.x * 19 + t.z * 37 + dx * 5;
        // A horizontal strip on this face, from fraction u0 to u1 across it and y0 to y1 up it.
        const strip = (u0: number, u1: number, y0: number, y1: number, hex: string, out: number): void => {
          if (dx) {
            const fx = t.x + 0.5 + out;
            g.quad(
              [fx, y0, t.z + 0.5 - u0],
              [fx, y0, t.z + 0.5 - u1],
              [fx, y1, t.z + 0.5 - u1],
              [fx, y1, t.z + 0.5 - u0],
              hex,
              true,
            );
          } else {
            const fz = t.z + 0.5 + out;
            g.quad(
              [t.x - 0.5 + u0, y0, fz],
              [t.x - 0.5 + u1, y0, fz],
              [t.x - 0.5 + u1, y1, fz],
              [t.x - 0.5 + u0, y1, fz],
              hex,
              true,
            );
          }
        };
        if (sea) {
          strip(0, 1, lo, lo + 0.26, wet, 0.004);
          strip(0, 1, lo, lo + 0.11, wetter, 0.006);
        }
        const n = Math.floor((top - lo) / 0.42);
        for (let i = 0; i < n; i++) {
          const y = lo + (sea ? 0.36 : 0.12) + ((top - lo - 0.5) * (i + rnd(seed + i))) / Math.max(1, n),
            u = rnd(seed + i * 3) * 0.5;
          if (y < top - 0.08)
            strip(u, Math.min(1, u + 0.3 + rnd(seed + i * 7) * 0.4), y, y + 0.022, strata, 0.004);
        }
      }
    }
  },

  /** Print-cut foam: scallops where the sea meets rock or pier, and brush-stroke wavelets on open water. */
  foam(g) {
    const y = WATER_Y + 0.012;
    for (const t of MAP.tiles) {
      if (t.type !== 'WATER') continue;
      const seed = t.x * 31 + t.z * 17;
      const west = MAP.tile(t.x - 1, t.z),
        north = MAP.tile(t.x, t.z - 1);
      let shore = false;
      if (!isWater(west)) {
        shore = true;
        for (let i = 0; i < 3; i++)
          scallop(
            g,
            t.x - 0.5,
            y,
            t.z - 0.33 + i * 0.33,
            0.13 + rnd(seed + i) * 0.07,
            0,
            i === 1 ? WHITE : FOAM,
          );
      }
      if (!isWater(north)) {
        shore = true;
        for (let i = 0; i < 3; i++)
          scallop(
            g,
            t.x - 0.33 + i * 0.33,
            y,
            t.z - 0.5,
            0.13 + rnd(seed + i + 5) * 0.07,
            1,
            i === 1 ? WHITE : FOAM,
          );
      }
      if (shore) continue;
      if (t.x <= 2) {
        // The wave's foot: long swell lines running with it.
        if (t.x === 2 && t.z % 2 === 0)
          stroke(g, t.x + 0.2, y, t.z + 0.45, Math.PI / 2 + 0.1, 0.95, 0.06, FOAM, 0.35);
        continue;
      }
      if (rnd(seed) < 0.55) {
        const a = -0.6 + rnd(seed + 1) * 0.5,
          x = t.x - 0.3 + rnd(seed + 2) * 0.3,
          z = t.z + rnd(seed + 3) * 0.4;
        stroke(g, x, y, z, a, 0.55 + rnd(seed + 4) * 0.25, 0.07, rnd(seed + 5) < 0.4 ? FOAM : MID, 1.1);
        if (rnd(seed + 6) < 0.5) stroke(g, x + 0.12, y, z - 0.2, a, 0.32, 0.05, MID, 1.1);
      }
    }
  },

  /**
   * Rocks standing in the open sea, each in its ring of foam. None stands in a wading lane, under a bridge,
   * at the wave's foot, or beside a boat, a stack or an egg.
   */
  seaRocks(g, _it, _y, pal) {
    // Which tiles carry a rock is the map's to say (`reefs`: nothing floats there, decision 39); how each rock
    // sits in its tile is the print's. The list is what the old scatter rule gave, so the sea has not changed.
    let n = 0;
    for (const [tx, tz] of def.map.reefs ?? []) {
      const seed = tx * 53 + tz * 71;
      const x = tx + (rnd(seed + 1) - 0.5) * 0.4,
        z = tz + (rnd(seed + 2) - 0.5) * 0.4;
      rock(g, x, WATER_Y, z, 0.6 + rnd(seed + 3) * 0.5, n++ * 11 + 3, pal);
    }
    // Mooring stakes with a rope ring, in twos and threes.
    const stakes: [number, number][] = [
      [10.0, 13.3],
      [12.45, 13.3],
      [17.0, 13.35],
      [12.1, 13.1],
      [20.9, 12.6],
      [23.1, 11.7],
      [19.7, 11.5],
      [20.2, 11.2],
    ];
    stakes.forEach(([x, z], i) => {
      const h = 0.4 + rnd(i) * 0.25;
      g.cyl(x, WATER_Y - 0.05, z, 0.05, 0.045, h, BARK, 6).cyl(
        x,
        WATER_Y + h - 0.14,
        z,
        0.062,
        0.062,
        0.04,
        PAPER,
        6,
      );
    });
  },

  /** Small things on the tiles nobody can build on: the beach, the blocked rocks and the scenery ground. */
  shoreDetail(g, _it, _y, pal) {
    for (const t of MAP.tiles) {
      if (t.type !== 'SCENERY' && t.type !== 'BLOCKED') continue;
      const y = t.type === 'BLOCKED' ? t.y + 0.35 : t.y,
        seed = t.x * 13 + t.z * 29;
      // Pebbles and tufts of shore grass.
      for (let i = 0; i < 4; i++) {
        const x = t.x - 0.38 + rnd(seed + i) * 0.76,
          z = t.z - 0.38 + rnd(seed + i + 9) * 0.76;
        if (i % 2) g.box(x, y, z, 0.1 + rnd(seed + i) * 0.08, 0.05, 0.09, pal.cliff);
        else
          for (let k = 0; k < 3; k++)
            g.pyramid(x + k * 0.05, y, z + (k % 2) * 0.04, 0.035, 0.16 + k * 0.04, 0.035, PINE);
      }
    }
    // The beach by the entrance: oars, baskets and a coil of rope.
    const by = MAP.tile(4, 13)!.y;
    g.push()
      .at(4.1, by + 0.03, 13.25)
      .rotY(0.5)
      .box(0, 0, 0, 0.75, 0.035, 0.05, BARK)
      .box(0.4, 0, 0, 0.2, 0.03, 0.12, BARK)
      .pop();
    g.push()
      .at(4.25, by + 0.03, 13.05)
      .rotY(0.3)
      .box(0, 0, 0, 0.75, 0.035, 0.05, BARK)
      .box(0.4, 0, 0, 0.2, 0.03, 0.12, BARK)
      .pop();
    for (const [x, z, r] of [
      [2.3, 12.75, 0.13],
      [2.55, 12.95, 0.1],
      [4.35, 12.72, 0.11],
    ] as const)
      g.cyl(x, by, z, r * 0.8, r, 0.17, SAND, 8, shiftHex(SAND, -0.12));
    g.cyl(3.9, by, 12.7, 0.13, 0.13, 0.05, PAPER, 8).cyl(3.9, by + 0.05, 12.7, 0.09, 0.09, 0.04, PAPER, 8);
  },

  beachedBoat(g, it, y) {
    g.push()
      .at(it.x, y + 0.08, it.z)
      .rotY(it.rot)
      .rotX(0.22);
    boatHull(g, 1.5, shiftHex(SAND, -0.14), BARK);
    g.pop();
    // A prop under the hull and a furled sail lying beside it.
    g.box(it.x - 0.2, y, it.z + 0.3, 0.08, 0.16, 0.08, BARK);
    g.push()
      .at(it.x - 0.6, y + 0.03, it.z - 0.15)
      .rotY(it.rot + 0.2)
      .box(0, 0, 0, 0.9, 0.09, 0.11, PAPER)
      .box(0, 0.02, 0, 1.1, 0.03, 0.03, BARK)
      .pop();
  },

  /** An anchored fishing boat: a mast with a furled sail, and a fisherman with his rod over the side. */
  boat(g, it) {
    g.push().at(it.x, WATER_Y, it.z).rotY(it.rot).scale(it.scale);
    boatHull(g, 1.5, shiftHex(SAND, -0.14), BARK);
    g.box(-0.3, 0.1, 0, 0.04, 0.95, 0.04, BARK);
    g.push().at(-0.3, 0.86, 0).rotZ(0.12).box(0, 0, 0, 0.7, 0.1, 0.1, PAPER).pop();
    fisher(g, 0.38, 0.14, 0.02);
    // The rod reaches out to where the line will hang (see the 'kanagawa.boot' egg).
    g.push().at(0.42, 0.3, 0.06).rotY(-0.55).rotZ(0.68).box(0.28, 0, 0, 0.56, 0.02, 0.02, BARK).pop();
    g.pop();
    g.disc(it.x, WATER_Y + 0.012, it.z, 0.95 * it.scale, FOAM, 10, 0.8 * it.scale);
  },

  pine(g, it, y) {
    const t = MAP.tile(Math.round(it.x), Math.round(it.z));
    pine(g, it.x, y + (t?.type === 'BLOCKED' ? 0.35 : 0), it.z, it.scale);
  },

  lantern(g, it, y, pal) {
    g.box(it.x, y, it.z, 0.3, 0.08, 0.3, pal.cliff).box(it.x, y + 0.08, it.z, 0.1, 0.34, 0.1, pal.cliff);
    g.box(it.x, y + 0.42, it.z, 0.26, 0.05, 0.26, pal.cliff).box(
      it.x,
      y + 0.47,
      it.z,
      0.18,
      0.17,
      0.18,
      WHITE,
    );
    g.pyramid(it.x, y + 0.64, it.z, 0.38, 0.16, 0.38, PRUSSIAN).sphere(it.x, y + 0.82, it.z, 0.035, SEAL, 5);
  },

  /** A sea stack: a column of stepped rock with a bent pine on its head. */
  stack(g, it, y, pal) {
    const k = it.scale,
      base = isWater(MAP.tile(Math.round(it.x), Math.round(it.z))) ? WATER_Y - 0.05 : y;
    if (base < 0) g.disc(it.x, WATER_Y + 0.012, it.z, 0.62 * k, FOAM, 10, 0.36 * k);
    let yy = base;
    const tiers: [number, number, number, number][] = [
      [0.66, 0.5, 0, 0],
      [0.5, 0.42, 0.05, -0.04],
      [0.36, 0.34, -0.03, 0.03],
    ];
    tiers.forEach(([w, h, ox, oz], i) => {
      g.push()
        .at(it.x + ox * k, yy, it.z + oz * k)
        .rotY(i * 0.4)
        .box(0, 0, 0, w * k, h * k, w * 0.9 * k, i === 1 ? pal.ground : pal.cliff)
        .pop();
      yy += h * k;
    });
    pine(g, it.x + 0.02, yy, it.z, 0.5 * k);
  },

  /** A wayside shrine no taller than a lantern: a little roofed box on a stone, with a red sill. */
  shrine(g, it, y, pal) {
    g.box(it.x, y, it.z, 0.46, 0.1, 0.4, pal.cliff).box(it.x, y + 0.1, it.z, 0.3, 0.12, 0.26, pal.cliff);
    g.box(it.x, y + 0.22, it.z, 0.34, 0.03, 0.3, SEAL).box(it.x, y + 0.25, it.z, 0.26, 0.24, 0.22, PAPER);
    g.box(it.x + 0.132, y + 0.27, it.z, 0.004, 0.17, 0.1, KEY).box(it.x, y + 0.27, it.z + 0.112, 0.1, 0.17, 0.004, KEY);
    g.pyramid(it.x, y + 0.49, it.z, 0.5, 0.2, 0.46, PRUSSIAN).sphere(it.x, y + 0.7, it.z, 0.035, SEAL, 5);
    // Two offering bowls on the step.
    g.cyl(it.x + 0.17, y + 0.1, it.z + 0.15, 0.04, 0.03, 0.04, WHITE, 6).cyl(it.x - 0.1, y + 0.1, it.z + 0.16, 0.035, 0.025, 0.035, SAND, 6);
  },

  nets(g, it, y) {
    // A drying rack with a net slung over it.
    g.box(it.x - 0.3, y, it.z, 0.05, 0.6, 0.05, BARK)
      .box(it.x + 0.3, y, it.z, 0.05, 0.6, 0.05, BARK)
      .box(it.x, y + 0.56, it.z, 0.76, 0.04, 0.04, BARK);
    for (let i = 0; i < 5; i++)
      g.box(it.x - 0.24 + i * 0.12, y + 0.14, it.z + 0.03, 0.02, 0.42, 0.012, PAPER);
    for (let i = 0; i < 3; i++) g.box(it.x, y + 0.2 + i * 0.12, it.z + 0.034, 0.52, 0.02, 0.012, PAPER);
  },

  /**
   * Impossible architecture: a mooring frame of three beams, each square to the next, that closes into a
   * triangle. From the fixed camera the free end of the third beam lands exactly on the foot of the first.
   * Only its patch of foam is drawn here: the beams depend on where the camera stands, so `animate` builds them
   * (see `buildTribar`).
   */
  tribar(g, it) {
    g.disc(it.x + TRIBAR.len * 0.5, WATER_Y + 0.012, it.z, 1.0, FOAM, 10, 0.86);
  },
};

// ───────────────────────────── bridges ─────────────────────────────

/**
 * The print's two kinds of span. A drum bridge is red lacquer: a thin plank deck on two arched ribs that
 * spring from the abutments, with slim hangers and a capped post at each corner. A stilted span is the
 * boardwalk carried on over open water: bare timber bents standing in the sea. Either way the walking
 * surface is flat, a full tile wide and unfenced, and nothing solid hangs between it and what lies below.
 */
function bridge(g: Geo, span: BridgeSpan, pal: Palette): void {
  const ax = span.along === 'x',
    n = span.tiles.length,
    drum = span.style !== 'stilts';
  const first = span.tiles[0]!,
    last = span.tiles[n - 1]!;
  const u0 = ax ? first.x : first.z,
    u1 = ax ? last.x : last.z,
    dir = u1 >= u0 ? 1 : -1,
    c = ax ? first.z : first.x;
  /** A box at `u` along the span and `s` across it. */
  const put = (u: number, y: number, sd: number, lu: number, h: number, ls: number, hex: string, top = hex): void => {
    g.box(ax ? u : c + sd, y, ax ? c + sd : u, ax ? lu : ls, h, ax ? ls : lu, hex, true, top);
  };
  const lacquer = SEAL,
    rib = shiftHex(SEAL, -0.1),
    timber = shiftHex(pal.path, -0.2);
  for (const t of span.tiles) put(ax ? t.x : t.z, t.y - 0.09, 0, 1, 0.09, 1, drum ? lacquer : shiftHex(pal.path, -0.1), pal.path);
  const yAt = (f: number): number => first.y + (last.y - first.y) * Math.min(1, Math.max(0, (f * n - 0.5) / Math.max(1, n - 1)));
  const start = u0 - dir * 0.5;
  if (drum) {
    const sag = Math.min(0.6, 0.15 * n),
      K = 6 * n;
    for (const sd of [-0.44, 0.44]) {
      for (let k = 0; k < K; k++) {
        const f = (k + 0.5) / K,
          drop = sag * (2 * f - 1) ** 2;
        put(start + dir * f * n, yAt(f) - 0.18 - drop, sd, n / K + 0.012, 0.09, 0.1, rib);
      }
      // Hangers from the deck down to the rib, where there is room for one.
      for (let j = 0; j <= 2 * n; j++) {
        const f = j / (2 * n),
          drop = sag * (2 * f - 1) ** 2;
        if (drop > 0.07) put(start + dir * f * n, yAt(f) - 0.1 - drop, sd, 0.05, drop + 0.02, 0.05, lacquer);
      }
      // Corner posts on the abutments, each with a dark cap.
      for (const [u, y] of [
        [start - dir * 0.07, first.y],
        [start + dir * (n + 0.07), last.y],
      ] as const) {
        put(u, y, sd * 1.03, 0.1, 0.3, 0.1, lacquer);
        put(u, y + 0.3, sd * 1.03, 0.14, 0.035, 0.14, PRUSSIAN);
        g.sphere(ax ? u : c + sd * 1.03, y + 0.37, ax ? c + sd * 1.03 : u, 0.05, PRUSSIAN, 6);
      }
    }
    return;
  }
  // Stringers under the planks, and a bent of two legs on every tile that is not road.
  for (const sd of [-0.4, 0.4]) put((u0 + u1) / 2, first.y - 0.17, sd, n, 0.08, 0.09, timber);
  for (const t of span.tiles) {
    if (t.under === 'PATH' || t.under === 'ENTRANCE' || t.under === 'MONUMENT') continue;
    const u = ax ? t.x : t.z,
      foot = t.under === 'WATER' || Number.isNaN(t.ground) ? WATER_Y - 0.05 : t.ground,
      h = t.y - 0.17 - foot;
    for (const sd of [-0.4, 0.4]) put(u, foot, sd, 0.1, h, 0.1, timber);
    const ties = Math.max(1, Math.round(h / 0.8));
    for (let k = 1; k <= ties; k++) put(u, foot + (h * k) / (ties + 1), 0, 0.06, 0.07, 0.86, timber);
  }
}

// ───────────────────────────── Her ─────────────────────────────

/** Height of the lantern room above the monument's foot, for the animated glow. */
const MON_SCALE = 1.34;
const LANTERN_Y = 2.98 * MON_SCALE;

/** A hipped roof with a flared eave and upturned corners, square in plan. `r` is the half-width of the eave. */
function hipRoof(g: Geo, y: number, r: number, top: number, h: number, hex: string): void {
  const d = Math.SQRT2;
  g.push().rotY(Math.PI / 4);
  g.cyl(0, y - 0.035, 0, r * d * 0.92, r * d, 0.035, SEAL, 4);
  g.cyl(0, y, 0, r * d, r * d * 0.68, h * 0.3, hex, 4);
  g.cyl(0, y + h * 0.3, 0, r * d * 0.68, top * d, h * 0.7, hex, 4);
  g.pop();
  for (const [sx, sz] of [
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1],
  ] as const) {
    // Upturned corner with a small wind-bell hanging under it.
    g.push()
      .at(sx * r * 0.97, y + 0.01, sz * r * 0.97)
      .rotY(Math.atan2(sx, sz))
      .rotX(-0.55)
      .box(0, 0, 0.03, 0.07, 0.05, 0.2, WHITE)
      .pop();
    g.box(sx * r * 0.93, y - 0.15, sz * r * 0.93, 0.035, 0.09, 0.035, SEAL);
  }
}

function monument(g: Geo, pal: Palette): void {
  const stone = pal.cliff,
    plaster = WHITE;
  g.scale(MON_SCALE);
  // The rock she stands on, then a battered stone foot with a stair up its lit face.
  g.cyl(0, 0, 0, 0.74, 0.68, 0.16, shiftHex(stone, -0.05), 8);
  g.push()
    .rotY(Math.PI / 4)
    .cyl(0, 0.16, 0, 0.82, 0.58, 0.5, stone, 4, pal.ground)
    .pop();
  g.stairs(0.4, 0.16, 0.28, 0.34, 0.5, 0.22, 4, pal.ground);
  // First storey: plaster walls on a red-lacquer gallery, with a dark doorway and slit windows.
  g.box(0, 0.66, 0, 0.92, 0.05, 0.92, SEAL);
  for (const [sx, sz] of [
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1],
  ] as const)
    g.box(sx * 0.42, 0.71, sz * 0.42, 0.05, 0.16, 0.05, SEAL);
  g.box(0, 0.84, 0.43, 0.9, 0.03, 0.03, SEAL).box(0.43, 0.84, 0, 0.03, 0.03, 0.9, SEAL);
  g.push()
    .rotY(Math.PI / 4)
    .cyl(0, 0.71, 0, 0.47, 0.41, 0.6, plaster, 4)
    .pop();
  g.box(0.01, 0.71, 0.3, 0.2, 0.34, 0.03, PRUSSIAN).box(0.01, 1.05, 0.31, 0.26, 0.04, 0.03, SEAL);
  g.box(0.3, 0.9, 0.02, 0.03, 0.2, 0.08, PRUSSIAN).box(0.3, 0.9, -0.14, 0.03, 0.2, 0.08, PRUSSIAN);
  hipRoof(g, 1.31, 0.66, 0.24, 0.3, PRUSSIAN);
  // Second storey, narrower, with a round window ringed in red.
  g.push()
    .rotY(Math.PI / 4)
    .cyl(0, 1.58, 0, 0.36, 0.32, 0.46, plaster, 4)
    .pop();
  g.box(0, 1.58, 0, 0.56, 0.04, 0.56, SEAL);
  g.push()
    .at(0, 1.82, 0.245)
    .rotX(Math.PI / 2)
    .cyl(0, 0, 0, 0.11, 0.11, 0.02, SEAL, 10, PRUSSIAN)
    .pop();
  g.push()
    .at(0.245, 1.82, 0)
    .rotZ(-Math.PI / 2)
    .cyl(0, 0, 0, 0.11, 0.11, 0.02, SEAL, 10, PRUSSIAN)
    .pop();
  hipRoof(g, 2.04, 0.5, 0.18, 0.26, PRUSSIAN);
  // Paper lamps hang from the corners of the two lower eaves, and red posts brace each storey.
  for (const [sx, sz] of [
    [1, 1],
    [1, -1],
    [-1, 1],
  ] as const) {
    g.box(sx * 0.6, 1.02, sz * 0.6, 0.012, 0.16, 0.012, KEY)
      .box(sx * 0.6, 0.9, sz * 0.6, 0.09, 0.13, 0.09, GLOW)
      .box(sx * 0.6, 0.88, sz * 0.6, 0.1, 0.02, 0.1, SEAL);
    g.box(sx * 0.46, 1.8, sz * 0.46, 0.012, 0.13, 0.012, KEY).box(
      sx * 0.46,
      1.7,
      sz * 0.46,
      0.075,
      0.11,
      0.075,
      GLOW,
    );
    g.box(sx * 0.3, 0.71, sz * 0.3, 0.045, 0.6, 0.045, SEAL).box(
      sx * 0.235,
      1.58,
      sz * 0.235,
      0.04,
      0.46,
      0.04,
      SEAL,
    );
  }
  g.box(0, 1.74, 0.27, 0.56, 0.025, 0.025, SEAL).box(0.27, 1.74, 0, 0.025, 0.025, 0.56, SEAL);
  // Third storey: a short drum under the lantern gallery.
  g.push()
    .rotY(Math.PI / 4)
    .cyl(0, 2.28, 0, 0.26, 0.24, 0.3, plaster, 4)
    .pop();
  hipRoof(g, 2.58, 0.4, 0.2, 0.16, PRUSSIAN);
  // The lantern room: red posts round a bright paper core, open to the sea on every side.
  g.box(0, 2.74, 0, 0.5, 0.04, 0.5, SEAL);
  for (let i = 0; i < 4; i++)
    g.push()
      .rotY((i * Math.PI) / 2 + Math.PI / 4)
      .box(0.24, 2.78, 0, 0.04, 0.4, 0.04, SEAL)
      .pop();
  g.cyl(0, 2.78, 0, 0.15, 0.15, 0.4, GLOW, 8);
  // The crown: a steep cap with a swept eave, a stack of rings and a needle.
  g.cyl(0, 3.18, 0, 0.42, 0.3, 0.05, PRUSSIAN, 8);
  g.cyl(0, 3.23, 0, 0.3, 0.07, 0.34, PRUSSIAN, 8);
  for (let i = 0; i < 8; i++)
    g.push()
      .rotY((i * Math.PI) / 4)
      .at(0.4, 3.19, 0)
      .rotZ(0.6)
      .box(0.03, 0, 0, 0.12, 0.035, 0.05, WHITE)
      .pop();
  g.cyl(0, 3.57, 0, 0.07, 0.07, 0.05, SEAL, 8)
    .sphere(0, 3.68, 0, 0.07, SEAL, 8)
    .cyl(0, 3.75, 0, 0.05, 0.05, 0.04, WHITE, 8);
  g.box(0, 3.79, 0, 0.022, 0.3, 0.022, KEY);
  // A banner mast on the gallery, and two stone lamps by the stair.
  g.box(-0.42, 0.71, 0.42, 0.03, 0.95, 0.03, KEY);
  g.tri(-0.42, 1.64, 0.43, -0.42, 1.3, 0.43, -0.2, 1.4, 0.62, SEAL).tri(
    -0.42,
    1.64,
    0.43,
    -0.2,
    1.4,
    0.62,
    -0.42,
    1.3,
    0.43,
    SEAL,
  );
  for (const z of [0.06, 0.5])
    g.box(0.66, 0.16, z, 0.1, 0.18, 0.1, stone)
      .box(0.66, 0.34, z, 0.13, 0.1, 0.13, GLOW)
      .pyramid(0.66, 0.44, z, 0.2, 0.08, 0.2, PRUSSIAN);
}

// ───────────────────────────── paper and sky ─────────────────────────────

let grainUrl: string | null = null;
/** A tileable sheet of paper grain: specks, laid fibres and uneven pigment. Generated once, never downloaded. */
function paperGrain(): string {
  if (grainUrl !== null) return grainUrl;
  if (typeof document === 'undefined') return '';
  const S = 256,
    c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  if (!g) return (grainUrl = '');
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, S, S);
  let seed = 7;
  const r = (): number => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  // Every mark is drawn at the nine wrapped positions so the sheet tiles without a seam.
  const wrapped = (draw: (ox: number, oy: number) => void): void => {
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) draw(ox, oy);
  };
  for (let i = 0; i < 26; i++) {
    const x = r() * S,
      y = r() * S,
      rad = 26 + r() * 50,
      dark = r() < 0.6;
    wrapped((ox, oy) => {
      const grad = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, rad);
      grad.addColorStop(0, dark ? 'rgba(96,84,60,0.13)' : 'rgba(255,255,255,0.5)');
      grad.addColorStop(1, dark ? 'rgba(96,84,60,0)' : 'rgba(255,255,255,0)');
      g.fillStyle = grad;
      g.fillRect(x + ox - rad, y + oy - rad, rad * 2, rad * 2);
    });
  }
  g.lineCap = 'round';
  for (let i = 0; i < 160; i++) {
    const x = r() * S,
      y = r() * S,
      a = (r() - 0.5) * 1.1 + (r() < 0.2 ? 1.4 : 0),
      len = 3 + r() * 9,
      bend = (r() - 0.5) * 2;
    g.strokeStyle = `rgba(74,62,44,${0.05 + r() * 0.1})`;
    g.lineWidth = 0.5 + r() * 0.6;
    wrapped((ox, oy) => {
      g.beginPath();
      g.moveTo(x + ox, y + oy);
      g.quadraticCurveTo(
        x + ox + Math.cos(a) * len * 0.5 + bend,
        y + oy + Math.sin(a) * len * 0.5 - bend,
        x + ox + Math.cos(a) * len,
        y + oy + Math.sin(a) * len,
      );
      g.stroke();
    });
  }
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = r() < 0.75 ? `rgba(70,60,44,${0.06 + r() * 0.22})` : `rgba(255,255,255,${0.3 + r() * 0.5})`;
    g.fillRect(Math.floor(r() * S), Math.floor(r() * S), 1, 1);
  }
  return (grainUrl = c.toDataURL('image/png'));
}

const svg = (body: string, w: number, h: number): string =>
  `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${w} ${h}' preserveAspectRatio='none'>${body}</svg>`)}")`;

/**
 * The far cone, drawn to stand on the horizon: concave slopes down to a flat foot, a snow cap cut in teeth, and
 * one band of mist drawn across it low down. A second band is a shape of its own and drifts in front.
 */
const CONE = svg(
  `<path d='M0,100 C52,97 80,44 93,14 Q100,5 107,14 C120,44 148,97 200,100 Z' fill='#7E9FB3'/>` +
    `<path d='M0,100 C52,97 80,44 93,14 Q100,5 107,14 C120,44 148,97 200,100' fill='none' stroke='${KEY}' stroke-width='1.1'/>` +
    `<path d='M93,14 Q100,5 107,14 L119,40 L112,33 L107,45 L100,34 L93,46 L88,33 L80,41 Z' fill='${WHITE}' stroke='${KEY}' stroke-width='0.9' stroke-linejoin='round'/>` +
    `<path d='M70,62 C76,58 80,52 83,46 M128,60 C122,56 119,50 116,44 M62,78 C70,72 76,66 79,60' fill='none' stroke='${KEY}' stroke-width='0.7' opacity='0.6'/>` +
    `<rect x='84' y='83' width='96' height='7' rx='3.5' fill='${PAPER}' stroke='${KEY}' stroke-width='0.8'/>`,
  200,
  100,
);
/**
 * How far above the bottom of the sheet the sea meets the sky: clear of the interface's bars on every screen
 * (`--foot` is their height, set by the sky), and in the lower third of the sheet.
 */
const HORIZON = 'calc(var(--foot, 90px) + 10vmin)';
/** The far sea's cut lines: short strokes that lie closer together and shorter towards the horizon. */
const SEA_LINES = svg(
  [
    [3, [4, 30, 52, 66, 93, 101, 131, 148, 170, 176, 214, 236, 262, 271, 300, 318, 352, 371]],
    [10, [0, 40, 61, 84, 118, 142, 180, 206, 228, 262, 296, 330, 349, 384]],
    [20, [16, 66, 96, 150, 196, 252, 280, 340, 362, 400]],
    [33, [0, 70, 120, 196, 250, 330]],
  ]
    .map(([y, xs]) => {
      let d = '';
      const at = xs as number[];
      for (let i = 0; i + 1 < at.length; i += 2) d += `M${at[i]},${y as number} H${at[i + 1]}`;
      return `<path d='${d}' fill='none' stroke='${KEY}' stroke-width='1' stroke-linecap='round' vector-effect='non-scaling-stroke' opacity='${(0.2 + (y as number) * 0.006).toFixed(2)}'/>`;
    })
    .join(''),
  400,
  40,
);
/** Three plovers in a loose line, cut as simple ticks. */
const BIRDS = svg(
  [
    [10, 30, 1],
    [44, 14, 0.8],
    [78, 34, 0.7],
  ]
    .map(
      ([x, y, k]) =>
        `<path d='M${x},${y} q${6 * k!},${-9 * k!} ${12 * k!},0 q${6 * k!},${-9 * k!} ${12 * k!},0' fill='none' stroke='${KEY}' stroke-width='1.6' stroke-linecap='round'/>`,
    )
    .join(''),
  110,
  50,
);
const BAND = `border-radius:3vmin;background:${WHITE};border:1px solid rgba(43,43,51,.5)`;

/**
 * One tile of the print's sea for the foot of the sheet: a flat block of blue under a key-lined crest, with a
 * second cut line below it. The crest meets itself at the tile's edge, so a row can slide for ever.
 */
const sea = (fill: string): string =>
  svg(
    `<path d='M0,7 C12,7 13,2 25,2 S38,7 50,7 S63,2 75,2 S88,7 100,7 V40 H0 Z' fill='${fill}'/>` +
      `<path d='M0,7 C12,7 13,2 25,2 S38,7 50,7 S63,2 75,2 S88,7 100,7' fill='none' stroke='${KEY}' stroke-width='1.2' vector-effect='non-scaling-stroke'/>` +
      `<path d='M6,15 C16,15 18,11 28,11 M56,16 C66,16 68,12 78,12' fill='none' stroke='${FOAM}' stroke-width='1' stroke-linecap='round' vector-effect='non-scaling-stroke'/>`,
    100,
    40,
  );
const SEA_FAR = sea(MID),
  SEA_NEAR = sea(PRUSSIAN);

// ───────────────────────────── live decoration ─────────────────────────────

const ease = (t: number): number => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

function animate(ctx: AnimateCtx): Animator {
  const { group, sim, map } = ctx;
  const line = new THREE.LineBasicMaterial({ color: KEY });
  const calm = ctx.reducedMotion;

  // The great wave: the body and its claws share a hinge along the water at the wave's foot.
  const pawSpot = ctx.eggSpot(0);
  const wave = buildWave(line, pawSpot.z + 0.9);
  const hinge = new THREE.Group();
  hinge.position.set(WAVE.baseX, WATER_Y, 0);
  const clawHinge = new THREE.Group();
  hinge.add(wave.body, clawHinge);
  clawHinge.add(wave.claws);
  group.add(hinge);
  const paw = buildPaw(line);
  paw.position.set(pawSpot.x - WAVE.baseX, pawSpot.y - WATER_Y, pawSpot.z);
  paw.scale.setScalar(1.7);
  clawHinge.add(paw);

  // (The slab of sea under the sheet and its key-lines fade out by themselves now: the stage dissolves every
  // island's underside into the sky for real, so the paper curtain that used to hide it here is gone. It was
  // opaque, and cut off any cloud band that passed behind it.)

  // The flood: one foam tile per tide tile, hidden until the sea rises.
  const tideTiles = map.tiles.filter((t) => t.tide);
  const fg = new Geo();
  fg.quad([-0.5, 0, 0.5], [0.5, 0, 0.5], [0.5, 0, -0.5], [-0.5, 0, -0.5], FOAM, true);
  for (let i = 0; i < 5; i++)
    fg.disc(-0.3 + rnd(i) * 0.6, 0.004, -0.3 + rnd(i + 5) * 0.6, 0.07 + rnd(i + 9) * 0.07, WHITE, 7);
  stroke(fg, -0.42, 0.004, 0.3, 0.2, 0.8, 0.06, MID, 0.8);
  const flood = new THREE.InstancedMesh(
    fg.build(),
    new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.9, depthWrite: false }),
    Math.max(1, tideTiles.length),
  );
  flood.count = 0;
  flood.frustumCulled = false;
  flood.renderOrder = 2;
  group.add(flood);

  // Spray: a small pool of foam beads thrown when the wave breaks or washes someone back.
  const N = 140;
  const spray = new THREE.InstancedMesh(
    new THREE.OctahedronGeometry(0.07, 1),
    new THREE.MeshBasicMaterial({ color: WHITE }),
    N,
  );
  spray.count = N;
  spray.frustumCulled = false;
  group.add(spray);
  const sp = new Float32Array(N * 3),
    sv = new Float32Array(N * 3),
    sl = new Float32Array(N);
  let sHead = 0;
  const dummy = new THREE.Object3D();
  const fling = (x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number): void => {
    const i = sHead;
    sHead = (sHead + 1) % N;
    sp.set([x, y, z], i * 3);
    sv.set([vx, vy, vz], i * 3);
    sl[i] = life;
  };

  // Her lantern: a breathing glow and two slow beams turning over the sea.
  const mon = map.monument;
  const lamp = new THREE.Group();
  lamp.position.set(mon.x, mon.y + LANTERN_Y, mon.z);
  const glowMat = new THREE.MeshBasicMaterial({
    color: GLOW,
    transparent: true,
    opacity: 0.4,
    depthWrite: false,
  });
  const glow = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 10), glowMat);
  const beamGeo = new THREE.BufferGeometry();
  beamGeo.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      [0, 0.06, 0, 2.6, 0.5, 0.5, 2.6, -0.05, -0.5, 0, 0.06, 0, -2.6, -0.05, 0.5, -2.6, 0.5, -0.5],
      3,
    ),
  );
  const beamMat = new THREE.MeshBasicMaterial({
    color: GLOW,
    transparent: true,
    opacity: 0.2,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const beams = new THREE.Mesh(beamGeo, beamMat);
  lamp.add(glow, beams);
  group.add(lamp);

  // Two boats under sail far out, drifting; and the ring of foam where Umibōzu stands in the sea.
  const sailBoat = (): THREE.Group => {
    const g = new Geo();
    boatHull(g, 1.2, shiftHex(SAND, -0.14), BARK);
    g.box(0, 0.1, 0, 0.04, 1.05, 0.04, BARK);
    g.quad([0.03, 0.3, 0.01], [0.62, 0.36, 0.01], [0.5, 1.02, 0.01], [0.03, 1.1, 0.01], PAPER).quad(
      [0.03, 0.3, 0],
      [0.03, 1.1, 0],
      [0.5, 1.02, 0],
      [0.62, 0.36, 0],
      PAPER,
    );
    g.box(0.3, 0.62, 0.012, 0.5, 0.04, 0.005, SEAL);
    fisher(g, -0.3, 0.14, 0);
    return inked(g, line);
  };
  const boats = [sailBoat(), sailBoat()];
  const lanes = SAIL_LANES;
  boats.forEach((b, i) => {
    b.rotation.y = i ? Math.PI : 0;
    group.add(b);
  });
  const wg = new Geo();
  wg.disc(0, 0, 0, 0.95, FOAM, 14, 0.62);
  for (let i = 0; i < 7; i++)
    scallop(wg, Math.cos(i * 0.9) * 0.95, 0.002, -Math.sin(i * 0.9) * 0.95, 0.16, i % 2, WHITE);
  const wake = new THREE.Mesh(wg.build(), flatMaterial());
  wake.visible = false;
  group.add(wake);

  // Ink: flat blots that spread where the Octopus has signed the air.
  const blotGeo = new Geo();
  for (let i = 0; i < 11; i++) {
    const a = i * 2.39,
      d = i ? 0.25 + rnd(i) * 0.6 : 0;
    blotGeo.disc(Math.cos(a) * d, i * 0.002, Math.sin(a) * d, i ? 0.16 + rnd(i + 4) * 0.2 : 0.5, KEY, 10);
  }
  const blotMat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.6,
    depthWrite: false,
  });
  const blots = [0, 1].map(() => {
    const m = new THREE.Mesh(blotGeo.build(), blotMat.clone());
    m.visible = false;
    group.add(m);
    return { m, t: 9, life: 4, r: 2.5 };
  });

  let breakT = 9;
  let stamped = false;
  const pos = { x: 0, y: 0, z: 0 };

  // The mooring frame is rebuilt whenever the camera stands somewhere else, so that it always closes.
  const frames = map.def.scenery.filter((it) => it.type === 'tribar');
  let frameMesh: THREE.Group | null = null,
    frameYaw = NaN,
    framePitch = NaN;
  const moor = (): void => {
    const v = ctx.view();
    if (v.yaw === frameYaw && v.pitch === framePitch) return;
    frameYaw = v.yaw;
    framePitch = v.pitch;
    if (frameMesh) {
      group.remove(frameMesh);
      frameMesh.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
    }
    frameMesh = new THREE.Group();
    frameMesh.name = 'tribar';
    for (const it of frames) frameMesh.add(buildTribar(line, it.x, it.z, ctx.pal.path, v.yaw, v.pitch));
    group.add(frameMesh);
  };
  moor();

  return (time, dt, events) => {
    moor();
    for (const e of events) {
      if (e.type === 'fx' && e.s === 'waveBreak') {
        breakT = 0;
        // The lip throws its foam across the low piers.
        for (let i = 0; i < 70; i++) {
          const z = 1 + rnd(i + time) * 12,
            lip = waveLip(z);
          fling(
            lip.x * 0.8,
            lip.y * 0.45,
            z,
            2 + rnd(i * 3 + time) * 4.5,
            1 + rnd(i * 7) * 2.5,
            (rnd(i * 5 + time) - 0.5) * 2,
            0.9 + rnd(i) * 0.8,
          );
        }
      } else if (e.type === 'fx' && e.s === 'waveWash') {
        for (let i = 0; i < 6; i++)
          fling(
            e.x,
            ctx.groundY(e.x, e.z) + 0.2,
            e.z,
            (rnd(i + e.id) - 0.5) * 2.4,
            1.5 + rnd(i * 3 + e.id) * 2,
            (rnd(i * 5 + e.id) - 0.5) * 2.4,
            0.6,
          );
      } else if (e.type === 'fx' && e.s === 'capsize') {
        for (let i = 0; i < 16; i++)
          fling(
            e.x,
            ctx.groundY(e.x, e.z) + 0.2,
            e.z,
            Math.cos(i * 0.4) * 2.2,
            2 + rnd(i) * 1.5,
            Math.sin(i * 0.4) * 2.2,
            0.7,
          );
      } else if (e.type === 'fx' && e.s === 'inkCloud') {
        const b = blots[0]!.t >= blots[0]!.life ? blots[0]! : blots[1]!;
        b.t = 0;
        b.life = e.v || 4;
        b.r = e.x2 || 2.5;
        b.m.position.set(e.x, ctx.groundY(e.x, e.z) + 0.05, e.z);
        b.m.rotation.y = time;
        b.m.visible = true;
      } else if (e.type === 'egg' && e.s === 'kanagawa.seal' && !stamped) {
        stamped = true;
        stampTheSheet(calm);
      }
    }

    // ── the wave's pose: breathing, gathered, swelling, breaking ──
    const at = sim.g.waveBreakAt ?? 0;
    const swell = at > 0 ? ease(1 - (at - sim.tick) / (GREAT_WAVE.swell * 60)) : 0;
    const waiting =
      sim.phase !== 'wave' || sim.tick < sim.waveStartTick + (GREAT_WAVE.delay + GREAT_WAVE.swell) * 60;
    const gather = waveIsDue(sim) && waiting && sim.phase !== 'victory' && sim.phase !== 'defeat' ? 1 : 0;
    hinge.userData.g = (hinge.userData.g ?? 0) + (gather - (hinge.userData.g ?? 0)) * Math.min(1, dt * 0.8);
    breakT += dt;
    // Fall fast, lie flat for a moment, then stand up again slowly.
    const fall = breakT < 0.4 ? ease(breakT / 0.4) : breakT < 1.1 ? 1 : 1 - ease((breakT - 1.1) / 2.4);
    const breath = calm ? 0 : Math.sin(time * 0.7);
    hinge.scale.y =
      1 + 0.012 * breath + 0.07 * (hinge.userData.g as number) + 0.16 * swell * (1 - fall) - 0.2 * fall;
    hinge.scale.x = 1 + 0.1 * swell * (1 - fall) + 0.14 * fall;
    hinge.rotation.z = -0.03 * swell - 0.3 * fall + (calm ? 0 : 0.006 * Math.sin(time * 0.5));
    clawHinge.rotation.z = (calm ? 0 : 0.012 * Math.sin(time * 0.9 + 1)) - 0.1 * swell - 0.55 * fall;
    // The paw beckons twice, every so often.
    const beat = (time + 3) % 11;
    paw.visible = ctx.curiositiesActive();
    paw.rotation.z =
      !calm && beat < 1.6 ? Math.sin(beat * Math.PI * 2.5) * 0.55 * Math.sin((beat / 1.6) * Math.PI) : 0;

    // ── the flood over the tide tiles ──
    // During the swell the low ground seeps (the telegraph); at the break it floods from the wave's side outward.
    const wet = breakT < GREAT_WAVE.disable ? 1 : 0;
    if (swell > 0 || wet) {
      let n = 0;
      for (const t of tideTiles) {
        const reach = wet
          ? ease((breakT - (t.x - 2) * 0.045) / 0.35) *
            (1 - ease((breakT - (GREAT_WAVE.disable - 0.8)) / 0.8))
          : 0;
        const seep = swell * (0.3 + 0.12 * Math.sin(time * 6 + t.x + t.z));
        const k = Math.max(reach, wet ? 0 : seep);
        if (k <= 0.01) continue;
        dummy.position.set(t.x, t.y + 0.03 + reach * 0.05, t.z);
        dummy.rotation.set(0, ((t.x * 7 + t.z * 3) % 4) * (Math.PI / 2), 0);
        dummy.scale.set(k, 1, k);
        dummy.updateMatrix();
        flood.setMatrixAt(n++, dummy.matrix);
      }
      flood.count = n;
      flood.instanceMatrix.needsUpdate = true;
    } else if (flood.count) flood.count = 0;

    // ── spray ──
    dummy.rotation.set(0, 0, 0);
    for (let i = 0; i < N; i++) {
      const j = i * 3;
      if (sl[i]! > 0) {
        sl[i]! -= dt;
        sv[j + 1]! -= 7 * dt;
        sp[j]! += sv[j]! * dt;
        sp[j + 1]! += sv[j + 1]! * dt;
        sp[j + 2]! += sv[j + 2]! * dt;
        dummy.position.set(sp[j]!, sp[j + 1]!, sp[j + 2]!);
        dummy.scale.setScalar(Math.min(1, sl[i]! * 3) * (0.6 + (i % 5) * 0.2));
      } else dummy.scale.setScalar(0);
      dummy.updateMatrix();
      spray.setMatrixAt(i, dummy.matrix);
    }
    spray.instanceMatrix.needsUpdate = true;

    // ── Her lantern ──
    const pulse = calm ? 0.5 : 0.5 + 0.5 * Math.sin(time * 1.1);
    glowMat.opacity = 0.26 + 0.2 * pulse;
    glow.scale.setScalar(0.92 + 0.14 * pulse);
    beams.rotation.y = calm ? 0.6 : time * 0.22;
    beamMat.opacity = 0.12 + 0.08 * pulse;

    // ── boats ──
    boats.forEach((b, i) => {
      const [x0, z0, x1, z1] = lanes[i]!;
      const f = calm ? 0.4 + i * 0.2 : 0.5 + 0.5 * Math.sin(time * 0.045 + i * 2);
      b.position.set(
        x0 + (x1 - x0) * f,
        WATER_Y + (calm ? 0 : Math.sin(time * 0.9 + i) * 0.025),
        z0 + (z1 - z0) * f,
      );
      b.rotation.z = calm ? 0 : Math.sin(time * 0.7 + i * 2) * 0.04;
    });

    // ── Umibōzu's wake ──
    let boss = null;
    for (const e of sim.enemies) if (!e.dead && e.boss?.id === 'umibozu') boss = e;
    wake.visible = !!boss;
    if (boss) {
      map.posAt(boss.route, boss.dist + 0.08, pos);
      const ang = Math.atan2(pos.x - boss.x, pos.z - boss.z);
      wake.position.set(
        boss.x + Math.cos(ang) * WADE_OFFSET,
        WATER_Y + 0.02,
        boss.z - Math.sin(ang) * WADE_OFFSET,
      );
      wake.rotation.y = calm ? 0 : time * 0.3;
      wake.scale.setScalar(calm ? 1 : 1 + 0.06 * Math.sin(time * 2));
    }

    // ── ink ──
    for (const b of blots) {
      if (b.t >= b.life) {
        b.m.visible = false;
        continue;
      }
      b.t += dt;
      const f = b.t / b.life;
      b.m.scale.setScalar(b.r * (0.35 + 0.65 * ease(f * 4)));
      (b.m.material as THREE.MeshBasicMaterial).opacity = 0.55 * (1 - ease((f - 0.6) / 0.4));
    }
  };
}

/** The seal egg: the print's red seal comes down on the sheet and stays there for the rest of the stage. */
function stampTheSheet(calm: boolean): void {
  if (typeof document === 'undefined') return;
  const host = document.querySelector('.sky') ?? document.body;
  const el = document.createElement('div');
  el.style.cssText = `position:absolute;right:4.5vmin;bottom:27vmin;width:9vmin;height:9vmin;pointer-events:none;background:${SEAL_MARK} center/contain no-repeat;transform:rotate(-7deg);opacity:.9`;
  host.appendChild(el);
  if (host === document.body) {
    el.style.position = 'fixed';
    window.setTimeout(() => el.remove(), 5000);
  }
  if (typeof el.animate === 'function')
    el.animate(
      calm
        ? [{ opacity: 0 }, { opacity: 0.9 }]
        : [
            { transform: 'rotate(-14deg) scale(2.6)', opacity: 0 },
            { transform: 'rotate(-7deg) scale(0.94)', opacity: 1, offset: 0.7 },
            { transform: 'rotate(-7deg) scale(1)', opacity: 0.9 },
          ],
      { duration: calm ? 400 : 360, easing: 'ease-in' },
    );
}

/** An invented geometric mark (no real script): a squared spiral beside a bar and two dots, cut out of red. */
const SEAL_PATH =
  "<path d='M22,22 H56 V56 H32 V34 H46 V46 H40' fill='none' stroke-width='6' stroke-linecap='square'/><path d='M70,22 V58 M22,72 H44 M58,72 H78' fill='none' stroke-width='6' stroke-linecap='square'/>";
const SEAL_MARK = svg(
  `<rect x='6' y='6' width='88' height='88' rx='9' fill='${SEAL}'/><g stroke='${PAPER}'>${SEAL_PATH}</g><rect x='11' y='11' width='78' height='78' rx='6' fill='none' stroke='${PAPER}' stroke-width='1.5'/>`,
  100,
  100,
);

// ───────────────────────────── the world ─────────────────────────────

export const kanagawa: WorldArt = {
  scenery,
  monument,
  skins: {
    // Kappa Scamp: pale as foam, with the water dish on its head.
    runner: { body: '#8FC3BF', trim: SAND, prop: KEY, head: -1, features: ['dish', 'beak', 'shell'] },
    // Brine Shade: a drowned foot soldier in sea blue under a peaked hat.
    soldier: { body: MID, trim: FOAM, prop: KEY, head: 1, features: ['eyes'] },
    // Heike Crab: the shell is the shield.
    shieldbearer: { body: '#B98A62', trim: KEY, prop: '#9E3B33', head: -1, features: ['claws', 'stalks'] },
    // Storm Petrel: dark body, white wings.
    flyer: { body: '#3A4460', trim: WHITE, prop: KEY, head: -1, features: ['beak'] },
    // Ushi-oni: a bull-headed bulk in the deepest blue with a pale crest.
    brute: { body: PRUSSIAN, trim: SAND, prop: WHITE, head: -1, features: ['bullHorns', 'tusks', 'eyes'] },
  },
  eggs: {
    // The paw itself is part of the great wave (see `animate`); this is only a fleck of foam at its wrist.
    'kanagawa.paw': (g) => {
      g.box(0, -0.05, 0, 0.03, 0.03, 0.03, FOAM);
    },
    // The fisherman's line, and the boot on the end of it.
    'kanagawa.boot': (g) => {
      g.box(0, 0.16, 0, 0.012, 0.42, 0.012, KEY);
      g.box(0, 0.04, 0, 0.09, 0.17, 0.08, BARK)
        .box(0.045, 0.04, 0, 0.16, 0.07, 0.08, BARK)
        .box(0, 0.19, 0, 0.11, 0.03, 0.1, SAND);
    },
    // The printer's seal, standing on the water in a corner of the sheet, face to the viewer.
    'kanagawa.seal': (g) => {
      g.push().rotY(Math.PI / 4);
      g.box(0, 0, 0, 0.36, 0.36, 0.07, SEAL);
      g.box(-0.06, 0.2, 0.036, 0.16, 0.025, 0.004, PAPER)
        .box(-0.13, 0.1, 0.036, 0.025, 0.12, 0.004, PAPER)
        .box(-0.06, 0.09, 0.036, 0.16, 0.025, 0.004, PAPER);
      g.box(0.01, 0.1, 0.036, 0.025, 0.07, 0.004, PAPER)
        .box(0.11, 0.07, 0.036, 0.025, 0.22, 0.004, PAPER)
        .box(-0.03, 0.27, 0.036, 0.22, 0.025, 0.004, PAPER);
      g.pop();
    },
  },
  skyShapes: [
    // Far: hand-wiped ink along the top of the sheet; low in the sheet the far sea meets the paper sky, and the
    // cone stands on that line, small and a long way off, with the dull red sun over its shoulder.
    {
      depth: 0,
      css: `left:-5%;top:-5%;width:110%;height:35%;background:linear-gradient(${PRUSSIAN} 14%,rgba(29,53,87,0));opacity:.5`,
    },
    {
      depth: 0,
      name: 'horizon',
      css: `left:-8%;bottom:-8%;width:116%;height:calc(${HORIZON} + 8%);box-sizing:border-box;border-top:1px solid rgba(43,43,51,.6);background:${SEA_LINES} 0 0/100% 9vmin no-repeat,linear-gradient(#B3C6C8,#8FADBD 12vmin,#7E9FB3);opacity:.8`,
    },
    {
      depth: 0,
      name: 'sun',
      css: `right:calc(7% + 1vmin);bottom:calc(${HORIZON} + 12vmin);width:8vmin;height:8vmin;border-radius:50%;background:#CC7868;border:1px solid rgba(43,43,51,.55)`,
    },
    {
      depth: 0,
      name: 'cone',
      css: `right:7%;bottom:${HORIZON};width:27vmin;height:12.5vmin;background:${CONE} center/100% 100% no-repeat`,
    },
    // Mid: a band of mist lying across the cone's foot, the high cloud bands and a skein of birds.
    {
      depth: 1,
      name: 'veil',
      css: `right:calc(7% + 15vmin);bottom:calc(${HORIZON} + 0.5vmin);width:22vmin;height:2.2vmin;${BAND}`,
      motion: { kind: 'sway', period: 46, x: 2.5 },
    },
    { depth: 1, css: `left:48%;top:13%;width:26vmin;height:2.4vmin;${BAND}`, motion: { kind: 'cross', period: 520 } },
    { depth: 1, css: `left:80%;top:46%;width:30vmin;height:2.8vmin;${BAND}`, motion: { kind: 'cross', period: 640 } },
    {
      depth: 1,
      css: `left:5%;top:34%;width:13vmin;height:6vmin;background:${BIRDS} center/contain no-repeat`,
      motion: [
        { kind: 'sway', period: 60, x: 5, y: 0.6 },
        { kind: 'bob', period: 7, y: 0.3 },
      ],
    },
    // Near: the low bands and the far line of the sea.
    // (The low bands pass above the horizon, never over the sea.)
    {
      depth: 2,
      css: `left:-3%;bottom:calc(${HORIZON} + 9vmin);width:34vmin;height:2.8vmin;${BAND}`,
      motion: { kind: 'cross', period: 330 },
    },
    {
      depth: 2,
      css: `left:6%;bottom:calc(${HORIZON} + 4vmin);width:18vmin;height:2vmin;${BAND}`,
      motion: { kind: 'cross', period: 410 },
    },
    {
      depth: 2,
      css: `left:-34vmin;bottom:-2vmin;width:calc(100% + 68vmin);height:13vmin;background:${SEA_FAR} 0 0/30vmin 13vmin repeat-x;opacity:.55`,
      motion: [
        { kind: 'slide', period: 64, x: 30 },
        { kind: 'bob', period: 9, y: 0.4 },
      ],
    },
    // Front: the near swell, cut and key-lined like the rest of the print.
    {
      depth: 3,
      css: `left:-42vmin;bottom:-2vmin;width:calc(100% + 84vmin);height:8vmin;background:${SEA_NEAR} 0 0/38vmin 8vmin repeat-x;opacity:.7`,
      motion: [
        { kind: 'slide', period: 52, x: -38 },
        { kind: 'bob', period: 7, y: 0.5 },
      ],
    },
  ],
  bridge,
  outlined: KEY,
  get grain(): string {
    return paperGrain();
  },
  /** The Champion as a harpooner off the boats: straw hat, blue coat, long harpoon. */
  champion(g, pal) {
    g.box(-0.1, 0, 0, 0.13, 0.42, 0.15, pal.cliff).box(0.1, 0, 0, 0.13, 0.42, 0.15, pal.cliff);
    g.box(0, 0.42, 0, 0.46, 0.5, 0.28, MID)
      .box(0, 0.42, 0.145, 0.1, 0.5, 0.01, WHITE)
      .box(0, 0.56, 0, 0.48, 0.07, 0.3, SEAL);
    g.box(-0.3, 0.5, 0, 0.12, 0.4, 0.14, MID).box(0.3, 0.5, 0, 0.12, 0.4, 0.14, MID);
    g.sphere(0, 1.08, 0, 0.15, PAPER, 6).cone(0, 1.14, 0, 0.36, 0.2, SAND, 10);
    g.box(0.34, 0.1, 0.12, 0.04, 1.5, 0.04, BARK).pyramid(0.34, 1.6, 0.12, 0.12, 0.26, 0.05, WHITE);
  },
  animate,
};
