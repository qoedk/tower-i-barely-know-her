import { mixHex, shiftHex } from '../color';
import { Geo } from '../geo';
import type { BossBuilder } from './index';

/**
 * The Moon Stag: one of the goddess's own herd, white as marble, long in the leg, with gilt hooves and antlers that
 * rise and close over its head like a new moon lying on its back. The antlers are what names it at game zoom: a
 * gold crescent as wide as the animal is long, with three tines a side. Idle: a high, light step, the fore and
 * hind legs swinging against each other and the head carried up. Wind-up (the bound): it sinks on its haunches,
 * the forelegs braced, and lowers the antlers along the road.
 */
export const moonStag: BossBuilder = (pal, big) => {
  const k = big ? 1.5 : 1.12;
  const marble = pal.colors.marble ?? pal.high,
    dusk = pal.colors.dusk ?? pal.enemy,
    gold = pal.colors.honey ?? pal.accent;
  const coat = mixHex(marble, '#FFFFFF', 0.35),
    shade = mixHex(marble, dusk, 0.28),
    deep = mixHex(marble, dusk, 0.5),
    hoof = shiftHex(gold, -0.1),
    eye = mixHex(dusk, '#1C1830', 0.6);
  const body = new Geo(),
    head = new Geo(),
    legsF = new Geo(),
    legsB = new Geo();
  for (const g of [body, head, legsF, legsB]) g.scale(k);

  // Slender legs, hung from the hip so that each pair swings: a long cannon bone, a darker knee, a gilt hoof.
  const leg = (g: Geo, x: number): void => {
    g.box(x, -0.3, 0, 0.09, 0.3, 0.11, coat);
    g.box(x, -0.34, 0, 0.075, 0.05, 0.09, deep);
    g.box(x, -0.62, 0.01, 0.06, 0.3, 0.07, shade);
    g.box(x, -0.68, 0.02, 0.085, 0.07, 0.1, hoof);
  };
  for (const s of [-1, 1]) {
    leg(legsF, s * 0.12);
    leg(legsB, s * 0.13);
  }

  // The barrel: deep in the chest, light in the flank, a pale belly and a short scut of a tail.
  body.box(0, 0.62, 0.02, 0.3, 0.3, 0.78, coat);
  body.box(0, 0.6, 0.26, 0.34, 0.36, 0.34, coat);
  body.box(0, 0.6, 0.02, 0.24, 0.05, 0.7, shade);
  body.box(0, 0.62, -0.32, 0.32, 0.32, 0.2, coat);
  body.box(0, 0.84, -0.42, 0.09, 0.09, 0.07, marble).box(0, 0.78, -0.44, 0.06, 0.08, 0.04, shade);
  // The neck, rising forward from the shoulder.
  body.push().at(0, 0.84, 0.36).rotX(0.5).box(0, 0, 0, 0.17, 0.5, 0.2, coat).box(0, 0, 0.1, 0.1, 0.44, 0.03, marble).pop();

  // The head: a long fine muzzle, a dark nose, ears set wide, and a small crescent on the brow.
  head.box(0, -0.08, 0, 0.17, 0.17, 0.2, coat);
  head.box(0, -0.09, 0.17, 0.12, 0.12, 0.18, coat).box(0, -0.07, 0.262, 0.08, 0.06, 0.02, eye);
  for (const s of [-1, 1]) {
    head.box(s * 0.088, 0, 0.05, 0.012, 0.045, 0.05, eye);
    head.push().at(s * 0.1, 0.05, -0.08).rotZ(-s * 0.9).pyramid(0, 0, 0, 0.07, 0.17, 0.05, shade).pop();
  }
  head.box(0, 0.045, 0.1, 0.07, 0.022, 0.012, gold);
  // The antlers: each beam leans out, then curves up and in, so the two close into a crescent; three tines each.
  const beam: [number, number][] = [[0.07, 0.08], [0.2, 0.2], [0.33, 0.4], [0.4, 0.64], [0.38, 0.88], [0.28, 1.08], [0.15, 1.2]];
  for (const s of [-1, 1]) {
    for (let i = 0; i + 1 < beam.length; i++) {
      const [x0, y0] = beam[i]!,
        [x1, y1] = beam[i + 1]!;
      const len = Math.hypot(x1 - x0, y1 - y0),
        a = Math.atan2(x1 - x0, y1 - y0);
      head.push().at(s * x0, y0, -0.06).rotZ(-s * a).box(0, 0, 0, 0.055 - i * 0.004, len + 0.02, 0.055 - i * 0.004, gold).pop();
    }
    for (const [x, y, lean, len] of [[0.2, 0.2, 1.1, 0.2], [0.38, 0.58, 1.3, 0.22], [0.36, 0.92, 1.5, 0.18]] as const)
      head.push().at(s * x, y, -0.04).rotX(lean).cone(0, 0, 0, 0.026, len, gold, 4).pop();
  }

  const HIP = 0.7 * k,
    HY = 1.3 * k,
    HZ = 0.62 * k;
  return {
    parts: {
      body: { geo: body, x: 0, y: 0, z: 0 },
      head: { geo: head, x: 0, y: HY, z: HZ },
      legsF: { geo: legsF, x: 0, y: HIP, z: 0.3 * k },
      legsB: { geo: legsB, x: 0, y: HIP, z: -0.3 * k },
    },
    pose(p, idle, windup) {
      const a = idle * Math.PI * 2,
        s = Math.sin(a),
        w = windup * windup * (3 - 2 * windup),
        go = 1 - w;
      // Idle: the two pairs of legs swing against each other and the body rides lightly over them.
      // Wind-up: down on the haunches, forelegs braced forward, antlers lowered along the road.
      const lift = Math.abs(s) * 0.035 * k * go;
      p.body!.position.y = lift - w * 0.16 * k;
      p.body!.rotation.x = -w * 0.2;
      p.legsF!.rotation.x = s * 0.42 * go - w * 0.5;
      p.legsF!.position.y = HIP + lift - w * 0.02 * k;
      p.legsB!.rotation.x = -s * 0.42 * go + w * 0.55;
      p.legsB!.position.y = HIP + lift - w * 0.2 * k;
      p.head!.position.y = HY + lift * 1.4 - w * 0.34 * k;
      p.head!.position.z = HZ + w * 0.1 * k;
      p.head!.rotation.x = Math.cos(a) * 0.05 * go + w * 0.95;
      p.head!.rotation.y = Math.sin(a * 0.5) * 0.12 * go;
    },
  };
};
