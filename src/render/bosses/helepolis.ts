import { mixHex, shiftHex } from '../color';
import { Geo } from '../geo';
import type { BossBuilder } from './index';

const TIMBER = '#7A5A3C';
const TIMBER_DARK = '#54402E';
const ROPE = '#C9B27E';
/** The dark inside a port. */
const HOLLOW = '#2A2A30';

/**
 * The Helepolis: the great siege tower, left at the walls when the siege was given up. An engine with nobody in
 * sight: a tall timber tower that narrows storey by storey, plated in iron on its front and sides, a shuttered port
 * in every storey, a drawbridge hauled up against its face, a fighting top with a stone-thrower's arm, and four
 * iron-shod wheels a side. Nothing like a figure: it has no head, arms or legs, and it is square from every angle.
 * Idle: the wheels grind round and the whole tower lurches a little at every turn, the top most of all. Wind-up
 * (the shutters, the sally port, the stripping): every shutter is pushed out from its port, the drawbridge comes
 * down and the fighting top rocks back.
 */
export const helepolis: BossBuilder = (pal, big) => {
  const k = big ? 1 : 0.62;
  const c = pal.colors;
  const iron = mixHex(c.harbour ?? pal.waterDeep, '#6B7279', 0.86),
    ironLight = shiftHex(iron, 0.07),
    ironDark = shiftHex(iron, -0.07),
    bronze = c.bronze ?? pal.enemyTrim,
    hide = mixHex(c.rose ?? pal.accent, TIMBER, 0.6);
  const body = new Geo(),
    shut = new Geo(),
    bridge = new Geo(),
    top = new Geo();
  // One part to an axle, so that every wheel turns about its own hub.
  const axles = [new Geo(), new Geo(), new Geo(), new Geo()];
  for (const g of [body, shut, bridge, top, ...axles]) g.scale(k);

  // Five storeys, each a little narrower than the one below, standing on a heavy timber chassis.
  const STOREYS = 5,
    H = 0.36;
  const widthAt = (i: number): number => 0.98 - i * 0.085;
  body.box(0, 0, 0, 1.0, 0.14, 1.16, TIMBER_DARK, true, TIMBER);
  for (let i = 0; i < STOREYS; i++) {
    const w = widthAt(i),
      y = 0.14 + i * H;
    // The timber frame, then the iron: plates on the front and on the side the camera sees, a gap of timber between storeys.
    body.box(0, y, 0, w, H, w, TIMBER, false, TIMBER_DARK);
    for (const px of [false, true]) {
      const at = w / 2 + 0.006;
      for (let j = 0; j < 3; j++) {
        const u = (j - 1) * (w / 3),
          hex = (i + j) % 2 ? iron : ironLight;
        if (px) body.quad([at, y + 0.03, u + w / 6 - 0.012], [at, y + 0.03, u - w / 6 + 0.012], [at, y + H - 0.03, u - w / 6 + 0.012], [at, y + H - 0.03, u + w / 6 - 0.012], hex);
        else body.quad([u - w / 6 + 0.012, y + 0.03, at], [u + w / 6 - 0.012, y + 0.03, at], [u + w / 6 - 0.012, y + H - 0.03, at], [u - w / 6 + 0.012, y + H - 0.03, at], hex);
      }
      // Rivets at the corners of the middle plate.
      for (const ry of [0.07, H - 0.07])
        for (const ru of [-w / 6 + 0.04, w / 6 - 0.04]) {
          if (px) body.box(at, y + ry, ru, 0.012, 0.025, 0.025, ironDark);
          else body.box(ru, y + ry, at, 0.025, 0.025, 0.012, ironDark);
        }
    }
    // The port behind each shutter on the side face, dark.
    body.box(w / 2 + 0.008, y + 0.11, 0, 0.006, 0.15, 0.2, HOLLOW);
    // A ledge of timber round the foot of each storey.
    body.box(0, y - 0.015, 0, w + 0.08, 0.03, w + 0.08, TIMBER_DARK);
    // The front port of the storeys the drawbridge does not cover.
    if (i === 0 || i >= 3) body.box(0, y + 0.11, w / 2 + 0.008, 0.2, 0.15, 0.006, HOLLOW);
  }
  // Wet hides hung over the top storey against fire, and the doorway the drawbridge closes.
  body.box(0, 0.14 + H * 1.05, widthAt(1) / 2 + 0.008, 0.36, H * 1.85, 0.006, HOLLOW);
  for (let j = 0; j < 4; j++) body.box(-0.24 + j * 0.16, 0.14 + STOREYS * H - 0.16, widthAt(4) / 2 + 0.012, 0.14, 0.16, 0.012, j % 2 ? hide : shiftHex(hide, -0.05));

  // The wheels: four a side, thick, iron-shod, each with a cross of spokes and a bronze hub.
  axles.forEach((g, j) => {
    for (const s of [-1, 1]) {
      g.push().at(s * 0.56, 0, 0).rotZ(Math.PI / 2).cyl(0, -0.06, 0, 0.17, 0.17, 0.12, ironDark, 10, TIMBER).pop();
      for (let q = 0; q < 2; q++) g.push().at(s * 0.625, 0, 0).rotX((q * Math.PI) / 2 + j * 0.4).box(0, -0.15, 0, 0.012, 0.3, 0.045, TIMBER_DARK, true).pop();
      g.box(s * 0.63, -0.035, 0, 0.02, 0.07, 0.07, bronze, true);
    }
    g.box(0, -0.02, 0, 1.12, 0.04, 0.04, TIMBER_DARK, true);
  });

  // The shutters: one to a storey on the side face and on the open storeys of the front. They are one part, so
  // they open together: pushed out from the ports and up on their stays.
  const flap = (g: Geo, px: boolean, at: number, u: number, y: number): void => {
    if (px) g.box(at + 0.02, y - 0.19, u, 0.025, 0.19, 0.24, iron, true, ironLight).box(at + 0.035, y - 0.13, u, 0.008, 0.05, 0.18, bronze);
    else g.box(u, y - 0.19, at + 0.02, 0.24, 0.19, 0.025, iron, true, ironLight).box(u, y - 0.13, at + 0.035, 0.18, 0.05, 0.008, bronze);
  };
  for (let i = 0; i < STOREYS; i++) {
    const w = widthAt(i),
      y = 0.14 + i * H + 0.29;
    flap(shut, true, w / 2, 0, y - 1.2);
    if (i === 0 || i >= 3) flap(shut, false, w / 2, 0, y - 1.2);
  }

  // The drawbridge: planks bound in iron, hinged at its foot, held up by two ropes.
  bridge.box(0, 0, 0.02, 0.4, 0.68, 0.035, TIMBER, true, TIMBER_DARK);
  for (const y of [0.08, 0.34, 0.6]) bridge.box(0, y, 0.04, 0.42, 0.035, 0.012, iron);
  for (const s of [-1, 1]) bridge.box(s * 0.17, 0.62, 0.05, 0.03, 0.05, 0.03, bronze);

  // The fighting top: a parapet of mantlets, and a stone-thrower: a frame, a throwing arm and its sling.
  const tw = widthAt(4);
  top.box(0, 0, 0, tw + 0.1, 0.05, tw + 0.1, TIMBER_DARK, true, TIMBER);
  for (const s of [-1, 1]) {
    top.box(s * (tw / 2 + 0.02), 0.05, 0, 0.03, 0.13, tw + 0.06, iron).box(0, 0.05, s * (tw / 2 + 0.02), tw + 0.06, 0.13, 0.03, iron);
    top.box(s * 0.12, 0.05, 0, 0.04, 0.26, 0.04, TIMBER);
  }
  top.box(0, 0.29, 0, 0.3, 0.04, 0.05, TIMBER_DARK);
  top.push().at(0, 0.3, 0).rotX(0.9);
  top.box(0, -0.14, 0, 0.045, 0.6, 0.045, TIMBER, true);
  top.box(0, 0.44, 0, 0.11, 0.07, 0.11, ROPE, true);
  top.box(0, -0.2, 0, 0.14, 0.12, 0.14, ironDark, true);
  top.pop();
  // A pole at the corner with a strip of the wet hide blowing from it: no flag.
  top.box(-tw / 2, 0.05, -tw / 2, 0.025, 0.5, 0.025, TIMBER_DARK).box(-tw / 2 + 0.08, 0.42, -tw / 2, 0.16, 0.1, 0.012, hide);

  const BY = 0.2 * k,
    TY = (0.34 + STOREYS * H) * k,
    HINGE = (0.34 + H * 1.05) * k;
  return {
    parts: {
      ...Object.fromEntries(axles.map((geo, j) => [`axle${j}`, { geo, x: 0, y: 0.17 * k, z: (-0.42 + j * 0.28) * k }])),
      body: { geo: body, x: 0, y: BY, z: 0 },
      shut: { geo: shut, x: 0, y: BY + 1.2 * k, z: 0 },
      bridge: { geo: bridge, x: 0, y: HINGE, z: (widthAt(1) / 2 + 0.01) * k },
      top: { geo: top, x: 0, y: TY, z: 0 },
    },
    pose(p, idle, windup) {
      const a = idle * Math.PI * 2,
        s = Math.sin(a),
        lurch = Math.abs(Math.sin(a * 2)),
        w = windup * windup * (3 - 2 * windup);
      for (let j = 0; j < 4; j++) p[`axle${j}`]!.rotation.x = a;
      // It lurches forward at every half turn of the wheels and rocks back, the top swaying a beat behind.
      const lean = 0.02 + lurch * 0.025;
      for (const n of ['body', 'shut', 'bridge'] as const) {
        p[n]!.rotation.x = lean;
        p[n]!.rotation.z = s * 0.012;
      }
      p.top!.rotation.x = lean * 1.6 + Math.sin(a - 0.7) * 0.02 - w * 0.12;
      p.top!.rotation.z = Math.sin(a - 0.5) * 0.03;
      p.top!.position.x = Math.sin(a - 0.5) * 0.02 * k;
      // The shutters lift a crack as it rolls and swing right open for an ability; the bridge comes down with them.
      p.shut!.position.y = BY + 1.2 * k + w * 0.06 * k;
      p.shut!.position.z = w * 0.07 * k;
      p.shut!.position.x = w * 0.07 * k;
      p.bridge!.rotation.x = lean + 0.04 + lurch * 0.02 + w * 1.25;
    },
  };
};
