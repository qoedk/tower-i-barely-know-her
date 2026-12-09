import { mixHex, shiftHex } from '../color';
import { Geo } from '../geo';
import { registerBoss, type BossModel } from './index';

type Pose = Parameters<NonNullable<BossModel['pose']>>[0];

/**
 * The Horse-Frightener: whatever it was at the turn of the old horse track that no team would pass quietly. A
 * spirit, not a person and not a horse: a tall twist of dust and heat-haze that thins to nothing where feet would
 * be. Signature features, readable at game zoom: the long pale skull of a horse for a head, with a mane of dark
 * dust standing off the back of it; a broken chariot wheel carried behind its shoulders like a halo; and a rein
 * with the bit still on it trailing from one thin hand. Idle: it sways, the head nodding and the wheel turning
 * slowly. Wind-up (the haunting, and the colts): it rears, head thrown back, both arms flung wide, the wheel
 * spinning.
 */
registerBoss('horseFrightener', (pal, big) => {
  const k = big ? 1.7 : 1.2;
  const c = pal.colors;
  const ivory = c.ivory ?? pal.high,
    sand = c.sand ?? pal.path,
    gold = c.gold ?? pal.accent,
    clay = c.clay ?? pal.enemyTrim;
  const dust = mixHex(sand, ivory, 0.35),
    dustDark = shiftHex(mixHex(sand, pal.enemy, 0.4), -0.02),
    haze = mixHex(ivory, sand, 0.2),
    bone = shiftHex(ivory, 0.01),
    dark = shiftHex(pal.enemy, -0.1),
    wood = shiftHex(mixHex(clay, pal.enemy, 0.5), -0.06),
    bronze = shiftHex(mixHex(gold, clay, 0.45), -0.08);
  const body = new Geo(),
    head = new Geo(),
    armL = new Geo(),
    armR = new Geo(),
    wheel = new Geo();

  // The body: a twist of dust, widest and palest near the ground, where it is only wisps.
  const rings: [number, number, number, string][] = [
    [0.03, 0.46, 0.05, haze], [0.11, 0.4, 0.1, haze], [0.24, 0.34, 0.16, dust], [0.43, 0.28, 0.22, dust], [0.68, 0.22, 0.26, dustDark], [0.96, 0.17, 0.2, dustDark],
  ];
  rings.forEach(([y, r, h, hex], i) => {
    body.push().rotY(i * 0.5);
    body.cyl(0, y * k, 0, r * k, (r - 0.04) * k, h * k, hex, 7);
    body.pop();
  });
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + 0.4;
    body.push().at(Math.cos(a) * 0.46 * k, 0.02 * k, Math.sin(a) * 0.46 * k).rotY(-a).box(0, 0, 0, 0.07 * k, (0.05 + (i % 3) * 0.04) * k, 0.2 * k, haze).pop();
  }
  // Shoulders, narrow and high, and a long neck.
  body.box(0, 1.14 * k, 0, 0.5 * k, 0.08 * k, 0.2 * k, dark);
  body.cyl(0, 1.2 * k, 0.02 * k, 0.08 * k, 0.06 * k, 0.2 * k, dustDark, 6);

  // The head: a horse's skull, long in the muzzle, hollow-eyed, the jaw hanging a little open.
  head.box(0, 0, -0.04 * k, 0.2 * k, 0.2 * k, 0.24 * k, bone);
  head.push().at(0, 0.02 * k, 0.08 * k).rotX(0.5);
  head.box(0, 0, 0.16 * k, 0.15 * k, 0.13 * k, 0.34 * k, bone);
  head.box(0, 0.01 * k, 0.33 * k, 0.17 * k, 0.1 * k, 0.08 * k, bone);
  head.box(0, -0.07 * k, 0.17 * k, 0.11 * k, 0.045 * k, 0.26 * k, shiftHex(bone, -0.07));
  for (const s of [-1, 1]) head.box(s * 0.045 * k, 0.075 * k, 0.34 * k, 0.035 * k, 0.04 * k, 0.03 * k, dark);
  head.pop();
  for (const s of [-1, 1]) {
    head.box(s * 0.101 * k, 0.07 * k, 0.03 * k, 0.012, 0.085 * k, 0.1 * k, dark);
    head.pyramid(s * 0.075 * k, 0.2 * k, -0.1 * k, 0.06 * k, 0.12 * k, 0.06 * k, bone);
  }
  // The mane: dark dust standing off the back of the skull and down the neck.
  for (let i = 0; i < 5; i++) head.push().at(0, (0.16 - i * 0.09) * k, (-0.17 - i * 0.02) * k).rotX(-0.5).pyramid(0, 0, 0, 0.07 * k, (0.2 - i * 0.02) * k, 0.1 * k, dark).pop();

  // The arms: long and thin, three fingers each. The right one holds the rein, with the bit swinging at its end.
  for (const [g, s] of [[armL, -1], [armR, 1]] as const) {
    g.box(0, -0.4 * k, 0, 0.07 * k, 0.4 * k, 0.07 * k, dustDark);
    g.box(s * 0.02 * k, -0.72 * k, 0.03 * k, 0.055 * k, 0.34 * k, 0.055 * k, dust);
    for (let i = -1; i <= 1; i++) g.box(s * 0.02 * k + i * 0.035 * k, -0.84 * k, 0.05 * k, 0.02 * k, 0.13 * k, 0.02 * k, bone);
  }
  armR.box(0.03 * k, -1.22 * k, 0.06 * k, 0.025 * k, 0.42 * k, 0.025 * k, clay);
  armR.push().at(0.03 * k, -1.26 * k, 0.06 * k).rotZ(Math.PI / 2).cyl(0, -0.07 * k, 0, 0.03 * k, 0.03 * k, 0.14 * k, bronze, 6).pop();
  for (const s of [-1, 1]) armR.push().at((0.03 + s * 0.08) * k, -1.26 * k, 0.06 * k).rotX(Math.PI / 2).cyl(0, -0.01 * k, 0, 0.045 * k, 0.045 * k, 0.02 * k, bronze, 8).pop();

  // The wheel: four spokes, a hub and a bronze tyre, with a piece of the rim gone.
  wheel.push().rotX(Math.PI / 2);
  const R = 0.46 * k;
  for (let i = 0; i < 14; i++) {
    if (i === 3) continue;
    const a0 = (i / 14) * Math.PI * 2,
      a1 = ((i + 1) / 14) * Math.PI * 2,
      am = (a0 + a1) / 2;
    wheel.push().at(Math.cos(am) * R, 0, Math.sin(am) * R).rotY(-am).box(0, -0.025 * k, 0, 0.07 * k, 0.05 * k, R * (a1 - a0) + 0.01, i % 2 ? wood : bronze).pop();
  }
  for (let i = 0; i < 4; i++) wheel.push().rotY((i * Math.PI) / 2 + 0.3).box(R / 2, -0.02 * k, 0, R, 0.04 * k, 0.045 * k, wood).pop();
  wheel.cyl(0, -0.04 * k, 0, 0.08 * k, 0.08 * k, 0.08 * k, bronze, 8);
  wheel.pop();

  const HY = 1.5 * k,
    AY = 1.18 * k,
    AX = 0.28 * k,
    WY = 1.22 * k,
    WZ = -0.2 * k;
  return {
    parts: {
      wheel: { geo: wheel, x: 0, y: WY, z: WZ },
      body: { geo: body, x: 0, y: 0, z: 0 },
      head: { geo: head, x: 0, y: HY, z: 0.04 * k },
      armL: { geo: armL, x: -AX, y: AY, z: 0 },
      armR: { geo: armR, x: AX, y: AY, z: 0 },
    },
    pose(p: Pose, idle, windup) {
      const a = idle * Math.PI * 2,
        s = Math.sin(a),
        w = windup * windup * (3 - 2 * windup);
      const rise = (0.04 + s * 0.03 + w * 0.14) * k;
      p.body!.position.y = rise;
      p.body!.rotation.y = s * 0.12;
      p.body!.rotation.z = Math.sin(a + 0.8) * 0.03;
      p.head!.position.y = HY + rise + Math.sin(a - 0.6) * 0.02 * k;
      p.head!.rotation.x = 0.1 + Math.sin(a - 0.6) * 0.07 - w * 0.75;
      p.head!.rotation.z = Math.sin(a + 0.4) * 0.05;
      p.armL!.position.y = AY + rise;
      p.armR!.position.y = AY + rise;
      p.armL!.rotation.z = -0.12 - s * 0.05 - w * 1.25;
      p.armR!.rotation.z = 0.12 - s * 0.05 + w * 1.25;
      p.armL!.rotation.x = s * 0.1 - w * 0.3;
      p.armR!.rotation.x = -s * 0.1 - w * 0.3;
      // A quarter turn a loop joins up, since the wheel has four spokes; in the wind-up it goes round once more.
      p.wheel!.position.y = WY + rise;
      p.wheel!.rotation.z = (idle * Math.PI) / 2 + w * Math.PI * 2;
    },
  };
});
