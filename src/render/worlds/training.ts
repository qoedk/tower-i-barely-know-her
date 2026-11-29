import * as THREE from 'three';
import { TRAINING_PROPS, training as def } from '../../data/practice/training';
import type { Palette, SceneryItem } from '../../data/types';
import { Geo, flatMaterial } from '../geo';
import type { WorldArt } from './types';

type Builder = (g: Geo, item: SceneryItem, y: number, pal: Palette) => void;

/** Tile height under a prop, from the map data (the batch builder places many props itself). */
function groundAt(x: number, z: number): number {
  return Number(def.map.elevation[Math.round(z)]?.[Math.round(x)] ?? 0) * 0.5 || 0;
}

const WOOD = '#A98C68';
const REED = '#8FAE86';
/** A pennant's pole is this tall at scale 1. Shared by the baked pole and the cloth the animator hangs on it. */
const POLE = 1.25;

/** Low props, each under 1.5 units, baked together by the `props` scenery builder. */
const PROPS: Record<string, Builder> = {
  // The pole only: the cloth is hung (and stirred) by the animator.
  flag(g, it, y, pal) {
    const k = it.scale;
    g.cyl(it.x, y, it.z, 0.1 * k, 0.08 * k, 0.06 * k, pal.cliff, 6);
    g.cyl(it.x, y + 0.06 * k, it.z, 0.025 * k, 0.02 * k, POLE * k, WOOD, 5);
    g.sphere(it.x, y + (POLE + 0.08) * k, it.z, 0.04 * k, pal.colors.straw!, 5);
  },
  // A straw archery butt on a wooden easel, its face turned to the camera corner.
  target(g, it, y, pal) {
    const k = it.scale;
    g.push().at(it.x, y, it.z).rotY(Math.PI / 4);
    g.box(-0.2 * k, 0, -0.06 * k, 0.05 * k, 0.62 * k, 0.05 * k, WOOD).box(0.2 * k, 0, -0.06 * k, 0.05 * k, 0.62 * k, 0.05 * k, WOOD);
    g.push().at(0, 0, -0.26 * k).rotX(0.5).box(0, 0, 0, 0.05 * k, 0.6 * k, 0.05 * k, WOOD).pop();
    g.push().at(0, 0.56 * k, 0).rotX(Math.PI / 2 - 0.16);
    g.cyl(0, -0.06 * k, 0, 0.33 * k, 0.33 * k, 0.12 * k, pal.colors.straw!, 12);
    g.cyl(0, 0.06 * k, 0, 0.26 * k, 0.26 * k, 0.012 * k, pal.high, 12);
    g.cyl(0, 0.072 * k, 0, 0.17 * k, 0.17 * k, 0.012 * k, pal.colors.slate!, 12);
    g.cyl(0, 0.084 * k, 0, 0.08 * k, 0.08 * k, 0.012 * k, pal.colors.pennant!, 10);
    g.pop().pop();
  },
  // A bale of straw, bound twice.
  bale(g, it, y, pal) {
    const k = it.scale;
    g.push().at(it.x, y, it.z).rotY(0.3 + it.x);
    g.box(0, 0, 0, 0.56 * k, 0.3 * k, 0.36 * k, pal.colors.straw!);
    for (const s of [-1, 1]) g.box(s * 0.14 * k, 0, 0, 0.04 * k, 0.31 * k, 0.37 * k, WOOD);
    g.pop();
  },
  // A rack of blunt practice spears.
  rack(g, it, y, pal) {
    const k = it.scale;
    for (const s of [-1, 1]) g.box(it.x + s * 0.5 * k, y, it.z, 0.07 * k, 0.8 * k, 0.07 * k, WOOD);
    g.box(it.x, y + 0.62 * k, it.z, 1.08 * k, 0.06 * k, 0.07 * k, WOOD).box(it.x, y + 0.2 * k, it.z, 1.08 * k, 0.05 * k, 0.07 * k, WOOD);
    for (let i = 0; i < 4; i++) {
      const x = it.x + (i - 1.5) * 0.24 * k;
      g.box(x, y + 0.02 * k, it.z + 0.09 * k, 0.03 * k, 1.1 * k, 0.03 * k, pal.cliff);
      g.sphere(x, y + 1.14 * k, it.z + 0.09 * k, 0.05 * k, i % 2 ? pal.colors.slate! : pal.colors.pennant!, 5);
    }
  },
  // The way in: two stout posts and a painted beam over the road.
  gate(g, it, y, pal) {
    for (const s of [-1, 1]) {
      g.box(it.x - 0.3, y, it.z + s * 0.62, 0.22, 0.1, 0.22, pal.cliff);
      g.box(it.x - 0.3, y + 0.1, it.z + s * 0.62, 0.14, 1.18, 0.14, WOOD);
    }
    g.box(it.x - 0.3, y + 1.28, it.z, 0.16, 0.12, 1.5, pal.colors.pennant!, true, WOOD);
    g.box(it.x - 0.3, y + 1.06, it.z, 0.06, 0.2, 0.5, pal.colors.slate!, true);
  },
  reeds(g, it, y) {
    const k = it.scale;
    for (let i = 0; i < 5; i++) g.cone(it.x + (i - 2) * 0.13 * k, y, it.z + ((i * 7) % 3) * 0.08 * k - 0.1, 0.035 * k, (0.34 + (i % 3) * 0.1) * k, REED, 4);
  },
};

function mover(g: Geo, material: THREE.Material = flatMaterial()): THREE.Mesh {
  return new THREE.Mesh(g.build(), material);
}

/** The Training Ground: a pale drill yard with pennants, straw targets and a plain watchtower for Her. */
export const training: WorldArt = {
  scenery: {
    props(g, _it, _y, pal) {
      for (const item of TRAINING_PROPS) PROPS[item.type]?.(g, item, groundAt(item.x, item.z), pal);
    },
  },
  monument(g, pal) {
    // Her, in her working clothes: a plain stone watchtower with a painted band, a railed lookout and a tiled cap.
    // The long pennant on top is hung by the animator.
    const R = pal.colors.pennant!,
      B = pal.colors.slate!;
    g.cyl(0, 0, 0, 0.66, 0.62, 0.12, pal.cliff, 8).cyl(0, 0.12, 0, 0.54, 0.52, 0.1, pal.ground, 8);
    g.cyl(0, 0.22, 0, 0.4, 0.3, 1.9, pal.ground, 8);
    g.cyl(0, 0.62, 0, 0.385, 0.375, 0.09, B, 8).cyl(0, 0.74, 0, 0.368, 0.364, 0.035, R, 8);
    g.cyl(0, 1.62, 0, 0.325, 0.32, 0.06, B, 8);
    // Door and slit windows on the faces the camera sees.
    g.push().rotY(Math.PI / 4);
    g.box(0, 0.22, 0.36, 0.17, 0.36, 0.05, B).box(0, 1.1, 0.33, 0.06, 0.2, 0.04, B).box(0, 1.8, 0.3, 0.06, 0.16, 0.04, B);
    g.pop();
    // The lookout: a flared corbel, a deck, eight merlons and four posts under the cap.
    g.cyl(0, 2.12, 0, 0.3, 0.5, 0.12, pal.cliff, 8).cyl(0, 2.24, 0, 0.52, 0.52, 0.06, pal.ground, 8);
    for (let i = 0; i < 8; i++)
      g.push()
        .rotY((i * Math.PI) / 4)
        .box(0.45, 2.3, 0, 0.1, 0.16, 0.18, pal.high)
        .pop();
    for (let i = 0; i < 4; i++)
      g.push()
        .rotY((i * Math.PI) / 2 + Math.PI / 4)
        .box(0.28, 2.3, 0, 0.06, 0.52, 0.06, WOOD)
        .pop();
    g.cyl(0, 2.3, 0, 0.12, 0.1, 0.2, pal.colors.straw!, 6);
    g.cyl(0, 2.82, 0, 0.46, 0.46, 0.05, pal.cliff, 8);
    g.cone(0, 2.87, 0, 0.44, 0.42, R, 8);
    g.cyl(0, 3.26, 0, 0.022, 0.018, 0.62, WOOD, 5);
    g.sphere(0, 3.9, 0, 0.05, pal.colors.straw!, 6);
  },
  // Sparring partners in padded jackets: each role keeps its outline and gets its own sash.
  skins: {
    runner: { body: '#8FA3B8', trim: '#C0563B', prop: '#CBC1AD', head: 1 },
    soldier: { body: '#5B6C8F', trim: '#DDB65E', prop: '#CBC1AD', head: 0 },
    shieldbearer: { body: '#46557A', trim: '#C0563B', prop: '#DDB65E', head: 2 },
    flyer: { body: '#A9B8C9', trim: '#4A6FA5', prop: '#ECE6D8', head: -1, features: ['beak', 'plumeTail'] },
    brute: { body: '#6A7796', trim: '#DDB65E', prop: '#CBC1AD', head: 2, features: ['eyes'] },
  },
  skyShapes: [
    // Far: a low morning sun and two lines of quiet hills.
    { depth: 0, css: 'left:14%;top:12%;width:16vmin;height:16vmin;border-radius:50%;background:#FBF4E4;opacity:.6' },
    {
      depth: 0,
      css: 'left:-9%;top:58%;width:64%;height:12%;background:#7FA9B5;opacity:.28;clip-path:polygon(0 100%,0 62%,12% 40%,24% 56%,38% 22%,52% 48%,66% 34%,80% 60%,100% 78%,100% 100%)',
    },
    {
      depth: 0,
      css: 'right:-9%;top:61%;width:58%;height:10%;background:#7FA9B5;opacity:.22;clip-path:polygon(0 100%,0 80%,16% 52%,30% 64%,46% 26%,60% 50%,76% 38%,90% 58%,100% 44%,100% 100%)',
    },
    // Mid: nearer downs with a pale haze lying over them, and a high streak of cloud.
    {
      depth: 1,
      css: 'left:-10%;top:68%;width:120%;height:12%;background:#9DBFA0;opacity:.3;clip-path:polygon(0 100%,0 58%,14% 36%,30% 52%,46% 30%,62% 50%,78% 34%,92% 52%,100% 42%,100% 100%)',
    },
    {
      depth: 1,
      css: 'left:-10%;top:58%;width:120%;height:22%;background:linear-gradient(rgba(244,236,221,0),rgba(244,236,221,.8) 55%,rgba(244,236,221,0));opacity:.65',
      motion: { kind: 'breathe', period: 18, amount: 0.25 },
    },
    {
      depth: 1,
      css: 'left:58%;top:16%;width:20vmin;height:2.4vmin;border-radius:2vmin;background:#FBF4E4;opacity:.3',
      motion: { kind: 'cross', period: 520 },
    },
    // Near: slab clouds passing, and one that only hangs.
    {
      depth: 2,
      css: 'left:8%;top:34%;width:30vmin;height:4vmin;border-radius:2vmin;background:#FBF4E4;opacity:.38',
      motion: { kind: 'cross', period: 320 },
    },
    {
      depth: 2,
      css: 'left:70%;top:26%;width:24vmin;height:3.2vmin;border-radius:2vmin;background:#FBF4E4;opacity:.32',
      motion: { kind: 'sway', period: 14, x: 2.2, y: 0.3 },
    },
    {
      depth: 2,
      css: 'left:-10%;bottom:-8%;width:120%;height:26%;background:linear-gradient(rgba(169,191,143,0),rgba(169,191,143,.32))',
    },
    // Front: thin lines of morning mist under the island, sliding past each other.
    {
      depth: 3,
      css: 'left:-40vmin;bottom:15%;width:calc(100% + 80vmin);height:1.4vmin;background:repeating-linear-gradient(90deg,rgba(251,244,228,.55) 0 14vmin,rgba(251,244,228,0) 14vmin 40vmin);opacity:.5',
      motion: [
        { kind: 'slide', period: 60, x: 40 },
        { kind: 'bob', period: 9, y: 0.4 },
      ],
    },
    {
      depth: 3,
      css: 'left:-40vmin;bottom:8%;width:calc(100% + 80vmin);height:1.8vmin;background:repeating-linear-gradient(90deg,rgba(251,244,228,0) 0 18vmin,rgba(251,244,228,.5) 18vmin 40vmin);opacity:.4',
      motion: [
        { kind: 'slide', period: 48, x: -40 },
        { kind: 'bob', period: 11, y: 0.5 },
      ],
    },
  ],
  animate({ group, pal, map, groundY, reducedMotion }) {
    // The cloth on every pole: a long pennant that stirs, each to its own slow beat. Alternating colours, and
    // alternating shapes (a swallowtail and a plain taper), so the two kinds differ by more than colour.
    const cloth = (hex: string, tail: boolean): Geo => {
      const g = new Geo();
      if (tail) {
        g.tri(0, 0, 0, 0.5, -0.02, 0, 0, -0.26, 0, hex, true).tri(0, -0.26, 0, 0.5, -0.02, 0, 0, 0, 0, hex, true);
        g.tri(0, -0.26, 0, 0.5, -0.24, 0, 0.3, -0.13, 0, hex, true).tri(0.3, -0.13, 0, 0.5, -0.24, 0, 0, -0.26, 0, hex, true);
      } else g.tri(0, 0, 0, 0.56, -0.13, 0, 0, -0.26, 0, hex, true).tri(0, -0.26, 0, 0.56, -0.13, 0, 0, 0, 0, hex, true);
      return g;
    };
    const flags = TRAINING_PROPS.filter((p) => p.type === 'flag').map((p, i) => {
      const m = mover(cloth(p.n ? pal.colors.slate! : pal.colors.pennant!, !!p.n));
      m.position.set(p.x, groundY(Math.round(p.x), Math.round(p.z)) + (POLE + 0.04) * p.scale, p.z);
      m.scale.setScalar(p.scale);
      group.add(m);
      return { m, phase: i * 1.7 };
    });
    // Her pennant, longer than the rest.
    const her = map.monument;
    const banner = mover(cloth(pal.colors.pennant!, true));
    banner.position.set(her.x, her.y + 3.84, her.z);
    banner.scale.set(1.5, 1.3, 1);
    group.add(banner);
    // Two swifts circling wide over the yard.
    const bird = new Geo();
    for (const s of [-1, 1])
      bird.tri(0, 0, 0.05, s * 0.26, 0.05, -0.03, 0, 0, -0.06, pal.colors.slate!).tri(0, 0, -0.06, s * 0.26, 0.05, -0.03, 0, 0, 0.05, pal.colors.slate!);
    const birds = [mover(bird), mover(bird)];
    birds.forEach((m) => group.add(m));
    return (time) => {
      const t = reducedMotion ? 0 : time;
      for (const f of flags) f.m.rotation.y = Math.PI / 4 + Math.sin(t * 0.7 + f.phase) * 0.22 + Math.sin(t * 1.9 + f.phase) * 0.05;
      banner.rotation.y = Math.PI / 4 + Math.sin(t * 0.6) * 0.2;
      birds.forEach((m, i) => {
        const a = t * 0.14 + i * 3;
        m.position.set(9.5 + Math.cos(a) * (8 + i * 2), 6 + i * 0.5 + Math.sin(t * 0.3 + i) * 0.2, 6 + Math.sin(a) * 5);
        m.rotation.y = -a;
        m.rotation.z = Math.sin(t * 1.3 + i) * 0.14;
      });
    };
  },
};
