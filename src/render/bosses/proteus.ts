import { mixHex, shiftHex } from '../color';
import { Geo } from '../geo';
import { registerBoss, type BossModel } from './index';

type Pose = Parameters<NonNullable<BossModel['pose']>>[0];

/**
 * Which shape Proteus wears just now: 0 the Old Man, 1 the lion, 2 the boar. A boss model's `pose` is told only the
 * time, so the shape comes from the simulation by way of the `proteusForm` effect (src/render/worlds/alexandria.ts),
 * which is said once as he arrives and again at every change. There is only ever one of him.
 */
export const proteusShape = { form: 0 };

/** Where a shape that is not being worn is kept: well under the island, out of every view. */
const AWAY = -60;

/**
 * Proteus, the Old Man of the Sea: the herdsman of the seals, who has lived on this island since before anybody
 * built on it, and who changes shape rather than be held. Three shapes in one model, one shown at a time, and all
 * three wear the same things so that he is known in each: a beard of green kelp, a crown of shell, and gold eyes.
 *
 * The Old Man: tall and stooped in a robe the colour of deep water with foam at its hem, a herdsman's crook of
 * driftwood in his right hand. Idle: he sways as if still afloat, the beard a beat behind. Wind-up (the whistle,
 * and the change): the crook goes up over his head.
 * The lion: long and low, a kelp mane, a tufted tail that lashes. Idle: it pads, head low, tail swinging.
 * The boar: a barrel on short legs, plated with limpets, two pale tusks and a ridge of kelp bristle. Idle: it
 * shoulders along, head rooting. Both beasts rear their heads for the wind-up.
 */
registerBoss('proteus', (pal, big) => {
  const k = big ? 1.75 : 1.2;
  const c = pal.colors;
  const teal = c.teal ?? pal.water, deep = pal.waterDeep, kelp = c.palm ?? pal.cliff, gold = c.lampGold ?? pal.accent, shell = c.limestone ?? pal.high;
  const terra = c.terracotta ?? pal.accent, bronze = c.bronze ?? pal.enemyTrim;
  const robe = mixHex(deep, pal.enemy, 0.5), robeLight = mixHex(teal, shell, 0.25), skin = mixHex(shell, teal, 0.3), dark = '#2B2B33';
  const kelpD = shiftHex(kelp, -0.1), wood = mixHex(bronze, shell, 0.35), foam = '#F4F6EF';
  const tawny = mixHex(gold, bronze, 0.55), tawnyD = shiftHex(tawny, -0.1), hide = mixHex(robe, dark, 0.35), plate = mixHex(shell, bronze, 0.2);

  /** The crown the three shapes share: a band of shell with five points. */
  const crown = (g: Geo, y: number, z: number, r: number): void => {
    g.cyl(0, y, z, r, r, 0.05 * k, shell, 8);
    for (let i = 0; i < 5; i++) {
      const a = -0.4 + i * 0.95;
      g.pyramid(Math.sin(a) * r * 0.9, y + 0.05 * k, z + Math.cos(a) * r * 0.9, 0.07 * k, (i % 2 ? 0.11 : 0.16) * k, 0.07 * k, i % 2 ? terra : shell);
    }
  };
  const eyes = (g: Geo, y: number, z: number, gap: number): void => {
    for (const s of [-1, 1]) g.box(s * gap, y, z, 0.07 * k, 0.05 * k, 0.014, gold).box(s * gap, y + 0.01 * k, z + 0.006, 0.025 * k, 0.03 * k, 0.012, dark);
  };

  // ───────────── the Old Man ─────────────
  const omBody = new Geo(), omHead = new Geo(), omArmL = new Geo(), omArmR = new Geo();
  // The robe: rings narrowing to the shoulder, foam at the hem, a net thrown over one shoulder.
  for (const [y, r0, r1, h, hex] of [[0, 0.5, 0.46, 0.1, foam], [0.1, 0.46, 0.4, 0.3, robe], [0.4, 0.4, 0.34, 0.34, robe], [0.74, 0.34, 0.3, 0.3, robeLight], [1.04, 0.3, 0.22, 0.14, robe]] as const)
    omBody.cyl(0, y * k, 0, r0 * k, r1 * k, h * k, hex, 8);
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + 0.2;
    omBody.box(Math.cos(a) * 0.5 * k, 0, Math.sin(a) * 0.5 * k, 0.16 * k, 0.05 * k, 0.12 * k, foam);
  }
  omBody.push().at(0, 0.62 * k, 0.02 * k).rotZ(0.5).box(0, 0, 0.33 * k, 0.07 * k, 0.62 * k, 0.03 * k, wood).pop();
  for (const [x, y] of [[-0.2, 0.5], [0.16, 0.3], [0.24, 0.66], [-0.08, 0.84]] as const) omBody.box(x * k, y * k, 0.36 * k - Math.abs(x) * 0.2 * k, 0.07 * k, 0.05 * k, 0.03 * k, shell);
  // The head: bald and long, heavy brows, the crown, and the kelp beard hanging to his middle in three strands.
  omHead.cyl(0, 0, 0, 0.18 * k, 0.2 * k, 0.14 * k, skin, 8).dome(0, 0.14 * k, 0, 0.2 * k, skin, 8, 3, 0.95);
  omHead.box(0, 0.13 * k, 0.16 * k, 0.36 * k, 0.05 * k, 0.1 * k, kelpD);
  omHead.box(0, 0.02 * k, 0.2 * k, 0.07 * k, 0.1 * k, 0.06 * k, skin);
  eyes(omHead, 0.07 * k, 0.196 * k, 0.09 * k);
  crown(omHead, 0.27 * k, 0, 0.17 * k);
  for (const [x, len, hex] of [[-0.1, 0.42, kelp], [0, 0.56, kelpD], [0.1, 0.46, kelp]] as const) {
    omHead.box(x * k, -len * k, 0.19 * k, 0.1 * k, (len + 0.02) * k, 0.05 * k, hex);
    omHead.box(x * k + 0.02 * k, (-len - 0.1) * k, 0.2 * k, 0.06 * k, 0.12 * k, 0.04 * k, hex);
  }
  // And kelp for hair, down his back to the waist: most of the road is walked away from the camera.
  for (const [x, len, hex] of [[-0.12, 0.6, kelpD], [0, 0.74, kelp], [0.12, 0.64, kelpD]] as const) {
    omHead.box(x * k, (0.1 - len) * k, -0.2 * k, 0.11 * k, len * k, 0.06 * k, hex);
    omHead.box(x * k - 0.02 * k, (0.02 - len) * k, -0.22 * k, 0.07 * k, 0.12 * k, 0.05 * k, hex);
  }
  // Sleeves, hinged at the shoulder; the right hand holds the crook.
  for (const [g, s] of [[omArmL, -1], [omArmR, 1]] as const) {
    g.box(s * 0.05 * k, -0.34 * k, 0, 0.15 * k, 0.36 * k, 0.18 * k, robe);
    g.box(s * 0.05 * k, -0.5 * k, 0.02 * k, 0.18 * k, 0.18 * k, 0.24 * k, robeLight);
    g.box(s * 0.05 * k, -0.56 * k, 0.06 * k, 0.1 * k, 0.08 * k, 0.1 * k, skin);
  }
  omArmR.push().at(0.07 * k, -0.52 * k, 0.16 * k);
  omArmR.box(0, -0.62 * k, 0, 0.05 * k, 1.66 * k, 0.05 * k, wood);
  omArmR.box(-0.1 * k, 1.0 * k, 0, 0.24 * k, 0.05 * k, 0.05 * k, wood).box(-0.2 * k, 0.84 * k, 0, 0.05 * k, 0.18 * k, 0.05 * k, wood);
  omArmR.box(0, 0.2 * k, 0, 0.08 * k, 0.06 * k, 0.08 * k, kelp);
  omArmR.pop();

  // ───────────── the lion ─────────────
  const liBody = new Geo(), liHead = new Geo(), liTail = new Geo();
  for (const [x, z] of [[-0.2, 0.42], [0.2, 0.42], [-0.2, -0.46], [0.2, -0.46]] as const)
    liBody.box(x * k, 0, z * k, 0.17 * k, 0.42 * k, 0.19 * k, tawnyD).box(x * k, 0, (z + 0.04) * k, 0.2 * k, 0.07 * k, 0.26 * k, tawny);
  liBody.box(0, 0.38 * k, -0.06 * k, 0.5 * k, 0.4 * k, 1.1 * k, tawny);
  liBody.box(0, 0.42 * k, -0.5 * k, 0.44 * k, 0.32 * k, 0.3 * k, tawnyD);
  // The mane is kelp: a ruff round the shoulders and a fall of it down the chest.
  liBody.cyl(0, 0.36 * k, 0.42 * k, 0.4 * k, 0.34 * k, 0.56 * k, kelp, 8);
  liBody.box(0, 0.2 * k, 0.62 * k, 0.34 * k, 0.3 * k, 0.1 * k, kelpD);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    liBody.box(Math.cos(a) * 0.36 * k, 0.56 * k + Math.sin(a) * 0.22 * k, 0.38 * k, 0.12 * k, 0.14 * k, 0.3 * k, i % 2 ? kelpD : kelp);
  }
  liHead.box(0, -0.12 * k, 0.1 * k, 0.34 * k, 0.32 * k, 0.3 * k, tawny);
  liHead.box(0, -0.12 * k, 0.3 * k, 0.22 * k, 0.17 * k, 0.16 * k, shiftHex(tawny, 0.08));
  liHead.box(0, 0, 0.385 * k, 0.09 * k, 0.05 * k, 0.012, dark);
  eyes(liHead, 0.07 * k, 0.256 * k, 0.1 * k);
  for (const s of [-1, 1]) liHead.box(s * 0.16 * k, 0.18 * k, 0.02 * k, 0.09 * k, 0.09 * k, 0.07 * k, tawnyD);
  liHead.box(0, -0.4 * k, 0.24 * k, 0.16 * k, 0.3 * k, 0.07 * k, kelp);
  crown(liHead, 0.2 * k, 0.1 * k, 0.13 * k);
  liTail.box(0, 0, -0.26 * k, 0.07 * k, 0.07 * k, 0.56 * k, tawnyD);
  liTail.box(0, -0.04 * k, -0.6 * k, 0.15 * k, 0.15 * k, 0.2 * k, kelp);

  // ───────────── the boar ─────────────
  const boBody = new Geo(), boHead = new Geo();
  for (const [x, z] of [[-0.24, 0.36], [0.24, 0.36], [-0.24, -0.4], [0.24, -0.4]] as const)
    boBody.box(x * k, 0, z * k, 0.2 * k, 0.3 * k, 0.22 * k, dark).box(x * k, 0, z * k, 0.22 * k, 0.07 * k, 0.24 * k, bronze);
  boBody.box(0, 0.24 * k, -0.04 * k, 0.74 * k, 0.56 * k, 1.16 * k, hide);
  boBody.box(0, 0.3 * k, 0.5 * k, 0.66 * k, 0.6 * k, 0.3 * k, hide);
  // Limpets for armour: pale round plates on the flanks and the shoulder, so the Armour can be seen.
  for (const s of [-1, 1])
    for (const [y, z, r] of [[0.5, 0.36, 0.15], [0.42, 0.02, 0.17], [0.56, -0.3, 0.13], [0.34, -0.36, 0.1]] as const)
      boBody.push().at(s * 0.37 * k, y * k, z * k).rotZ(-s * Math.PI / 2).cyl(0, 0, 0, r * k, r * 0.5 * k, 0.07 * k, plate, 7, shell).pop();
  for (const [x, z] of [[-0.16, 0.2], [0.14, -0.14], [-0.1, -0.44]] as const) boBody.cyl(x * k, 0.8 * k, z * k, 0.13 * k, 0.06 * k, 0.06 * k, plate, 7, shell);
  // The ridge of kelp bristle from brow to tail, and a twist of a tail.
  for (let i = 0; i < 7; i++) boBody.box(0, (0.8 + (i < 3 ? 0.1 : 0)) * k, (0.56 - i * 0.18) * k, 0.07 * k, (i % 2 ? 0.13 : 0.2) * k, 0.12 * k, i % 2 ? kelp : kelpD);
  boBody.box(0, 0.56 * k, -0.66 * k, 0.05 * k, 0.05 * k, 0.14 * k, hide).box(0, 0.6 * k, -0.74 * k, 0.05 * k, 0.12 * k, 0.05 * k, kelp);
  boHead.box(0, -0.2 * k, 0.12 * k, 0.5 * k, 0.44 * k, 0.34 * k, hide);
  boHead.box(0, -0.22 * k, 0.36 * k, 0.3 * k, 0.26 * k, 0.26 * k, mixHex(hide, shell, 0.2));
  boHead.box(0, -0.16 * k, 0.495 * k, 0.24 * k, 0.16 * k, 0.012, terra);
  for (const s of [-1, 1]) {
    boHead.box(s * 0.06 * k, -0.1 * k, 0.502 * k, 0.04 * k, 0.05 * k, 0.012, dark);
    // Tusks: curving up and out, the one thing on him that is white.
    boHead.box(s * 0.19 * k, -0.2 * k, 0.4 * k, 0.07 * k, 0.07 * k, 0.12 * k, foam);
    boHead.pyramid(s * 0.21 * k, -0.13 * k, 0.44 * k, 0.07 * k, 0.24 * k, 0.07 * k, foam);
    boHead.box(s * 0.24 * k, 0.18 * k, 0.02 * k, 0.12 * k, 0.14 * k, 0.07 * k, hide);
  }
  eyes(boHead, 0.06 * k, 0.296 * k, 0.15 * k);
  boHead.box(0, -0.46 * k, 0.3 * k, 0.14 * k, 0.26 * k, 0.06 * k, kelp);
  crown(boHead, 0.24 * k, 0.1 * k, 0.14 * k);

  const OM = { head: 1.22 * k, arm: 1.12 * k, ax: 0.32 * k };
  const LI = { head: 0.82 * k, hz: 0.66 * k, tail: 0.68 * k, tz: -0.62 * k };
  const BO = { head: 0.62 * k, hz: 0.62 * k };
  return {
    parts: {
      omBody: { geo: omBody, x: 0, y: 0, z: 0 },
      omHead: { geo: omHead, x: 0, y: OM.head, z: 0.03 * k },
      omArmL: { geo: omArmL, x: -OM.ax, y: OM.arm, z: 0 },
      omArmR: { geo: omArmR, x: OM.ax, y: OM.arm, z: 0 },
      liBody: { geo: liBody, x: 0, y: AWAY, z: 0 },
      liHead: { geo: liHead, x: 0, y: AWAY, z: LI.hz },
      liTail: { geo: liTail, x: 0, y: AWAY, z: LI.tz },
      boBody: { geo: boBody, x: 0, y: AWAY, z: 0 },
      boHead: { geo: boHead, x: 0, y: AWAY, z: BO.hz },
    },
    pose(p: Pose, idle, windup) {
      const a = idle * Math.PI * 2, s = Math.sin(a), w = windup * windup * (3 - 2 * windup);
      const form = proteusShape.form;
      const om = form === 0 ? 0 : AWAY, li = form === 1 ? 0 : AWAY, bo = form === 2 ? 0 : AWAY;
      // The Old Man: afloat on his feet, the beard a beat behind, the crook up for the whistle.
      p.omBody!.position.y = om + (0.03 + s * 0.02) * k;
      p.omBody!.rotation.z = s * 0.04;
      p.omHead!.position.y = om + OM.head + (0.03 + Math.sin(a - 0.7) * 0.03) * k;
      p.omHead!.rotation.x = 0.14 + Math.sin(a - 0.7) * 0.05 - w * 0.3;
      p.omHead!.rotation.z = Math.sin(a - 0.7) * 0.05;
      p.omArmL!.position.y = p.omArmR!.position.y = om + OM.arm + (0.03 + s * 0.02) * k;
      p.omArmL!.rotation.x = s * 0.14 - w * 0.9;
      p.omArmL!.rotation.z = -0.08 - w * 0.5;
      p.omArmR!.rotation.x = -0.16 - s * 0.08 - w * 1.2;
      p.omArmR!.rotation.z = 0.08 + w * 0.15;
      // The lion: head low and swinging, tail lashing; it lifts its head to roar.
      p.liBody!.position.y = li + Math.abs(s) * 0.02 * k;
      p.liBody!.rotation.z = s * 0.03;
      p.liHead!.position.y = li + LI.head + Math.abs(s) * 0.02 * k + w * 0.1 * k;
      p.liHead!.rotation.x = 0.22 - w * 0.7;
      p.liHead!.rotation.y = s * 0.2 * (1 - w);
      p.liTail!.position.y = li + LI.tail;
      p.liTail!.rotation.y = Math.sin(a * 2) * 0.5;
      p.liTail!.rotation.x = 0.5 + Math.sin(a * 2 + 1) * 0.15 + w * 0.5;
      // The boar: shouldering along, head rooting; it throws its tusks up.
      p.boBody!.position.y = bo + Math.abs(s) * 0.015 * k;
      p.boBody!.rotation.z = s * 0.045;
      p.boHead!.position.y = bo + BO.head + Math.abs(s) * 0.015 * k + w * 0.08 * k;
      p.boHead!.rotation.x = 0.2 + Math.abs(Math.sin(a * 2)) * 0.1 - w * 0.75;
      p.boHead!.rotation.z = s * 0.06;
    },
  };
});
