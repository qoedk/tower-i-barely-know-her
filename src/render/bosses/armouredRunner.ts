import { mixHex, shiftHex } from '../color';
import { Geo } from '../geo';
import { registerBoss, type BossModel } from './index';

type Pose = Parameters<NonNullable<BossModel['pose']>>[0];

/**
 * The Runner in Armour: the last event of the games, run by a foot soldier who never stopped. Nobody in particular:
 * the helmet hides the face, and there is none drawn. Signature features, readable at game zoom: a tall crest of
 * dyed horsehair standing across a closed bronze helmet, bronze greaves on bare legs caught in mid-stride, and a
 * round shield as wide as he is, with rings and three dots on it. Idle: he runs on the spot, arms pumping and the
 * crest nodding. Wind-up (the start, and the turn): he drops into a crouch behind the shield, the free arm drawn back.
 */
registerBoss('armouredRunner', (pal, big) => {
  const k = big ? 1.7 : 1.15;
  const c = pal.colors;
  const gold = c.gold ?? pal.accent,
    clay = c.clay ?? pal.enemyTrim,
    ivory = c.ivory ?? pal.high,
    sand = c.sand ?? pal.path;
  const bronze = shiftHex(mixHex(gold, clay, 0.4), -0.08),
    bronzeDark = shiftHex(bronze, -0.1),
    skin = shiftHex(mixHex(sand, clay, 0.35), -0.04),
    tunic = pal.enemy,
    dark = shiftHex(pal.enemy, -0.14);
  const body = new Geo(),
    head = new Geo(),
    armL = new Geo(),
    armR = new Geo();

  // Legs in mid-stride: the left one forward, the right one back, a greave on each shin.
  for (const [s, swing] of [[-1, 0.5], [1, -0.55]] as const) {
    body.push().at(s * 0.12 * k, 0.5 * k, 0).rotX(-swing);
    body.box(0, -0.26 * k, 0, 0.13 * k, 0.28 * k, 0.15 * k, skin);
    body.box(0, -0.5 * k, 0.01 * k, 0.12 * k, 0.26 * k, 0.14 * k, bronze);
    body.box(0, -0.52 * k, 0.05 * k, 0.11 * k, 0.05 * k, 0.2 * k, dark);
    body.pop();
  }
  // The tunic's skirt, a belt, the breastplate with its ridge, the shoulder pieces.
  body.cyl(0, 0.44 * k, 0, 0.26 * k, 0.2 * k, 0.14 * k, tunic, 8);
  body.box(0, 0.56 * k, 0, 0.42 * k, 0.05 * k, 0.28 * k, bronzeDark);
  body.box(0, 0.6 * k, 0, 0.44 * k, 0.36 * k, 0.28 * k, bronze);
  body.box(0, 0.64 * k, 0.14 * k, 0.05 * k, 0.28 * k, 0.02 * k, bronzeDark);
  body.box(0, 0.94 * k, 0, 0.52 * k, 0.07 * k, 0.26 * k, bronzeDark);
  body.cyl(0, 1.0 * k, 0, 0.07 * k, 0.07 * k, 0.06 * k, skin, 6);

  // The helmet: closed, with a slit to see through and a nose-piece, and the crest across it from ear to ear.
  head.dome(0, 0.1 * k, 0, 0.17 * k, bronze, 8, 3, 1.05);
  head.cyl(0, -0.06 * k, 0, 0.165 * k, 0.17 * k, 0.16 * k, bronze, 8);
  head.box(0, 0.03 * k, 0.16 * k, 0.24 * k, 0.045 * k, 0.03 * k, dark);
  head.box(0, -0.06 * k, 0.17 * k, 0.04 * k, 0.14 * k, 0.03 * k, bronzeDark);
  head.box(0, 0.24 * k, 0, 0.44 * k, 0.05 * k, 0.07 * k, bronzeDark);
  for (let i = 0; i < 7; i++) {
    const u = (i - 3) / 3;
    head.box(u * 0.2 * k, 0.28 * k, 0, 0.066 * k, (0.24 - u * u * 0.12) * k, 0.05 * k, i % 2 ? clay : shiftHex(clay, -0.06));
  }

  // The shield arm: the forearm across the body and the shield on it, face to the front.
  armL.box(0, -0.26 * k, 0.02 * k, 0.11 * k, 0.28 * k, 0.12 * k, skin);
  armL.push().at(-0.02 * k, -0.3 * k, 0.2 * k).rotX(Math.PI / 2);
  armL.cyl(0, 0, 0, 0.4 * k, 0.4 * k, 0.05 * k, bronzeDark, 14, bronze);
  armL.cyl(0, 0.05 * k, 0, 0.3 * k, 0.28 * k, 0.02 * k, ivory, 14, bronze);
  armL.cyl(0, 0.07 * k, 0, 0.12 * k, 0.1 * k, 0.025 * k, clay, 10, clay);
  // Three dots: an invented mark, not a letter.
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5;
    armL.cyl(Math.cos(a) * 0.22 * k, 0.07 * k, Math.sin(a) * 0.22 * k, 0.035 * k, 0.035 * k, 0.012 * k, dark, 6, dark);
  }
  armL.pop();

  // The free arm, bent at the elbow, the fist closed.
  armR.box(0, -0.24 * k, 0, 0.11 * k, 0.26 * k, 0.12 * k, skin);
  armR.box(0, -0.3 * k, 0.12 * k, 0.1 * k, 0.1 * k, 0.24 * k, skin);
  armR.box(0, -0.31 * k, 0.26 * k, 0.11 * k, 0.11 * k, 0.1 * k, skin);

  const HY = 1.12 * k,
    AY = 0.96 * k,
    AX = 0.3 * k;
  return {
    parts: {
      body: { geo: body, x: 0, y: 0, z: 0 },
      head: { geo: head, x: 0, y: HY, z: 0 },
      armL: { geo: armL, x: -AX, y: AY, z: 0.04 * k },
      armR: { geo: armR, x: AX, y: AY, z: 0 },
    },
    pose(p: Pose, idle, windup) {
      const a = idle * Math.PI * 4,
        s = Math.sin(a),
        w = windup * windup * (3 - 2 * windup),
        run = 1 - w;
      // The crouch leans the whole of him forward about his feet and lowers him; everything above the hips follows.
      const lean = 0.1 + w * 0.5,
        drop = (Math.abs(s) * 0.035 * run - w * 0.16) * k;
      p.body!.position.y = drop;
      p.body!.rotation.x = lean;
      p.body!.rotation.z = s * 0.04 * run;
      const fwd = (h: number): number => Math.sin(lean) * h,
        up = (h: number): number => Math.cos(lean) * h + drop;
      p.head!.position.y = up(HY);
      p.head!.position.z = fwd(HY);
      p.head!.rotation.x = lean * 0.5 + Math.abs(s) * 0.05 * run;
      for (const [arm, sx] of [[p.armL!, -1], [p.armR!, 1]] as const) {
        arm.position.y = up(AY);
        arm.position.z = fwd(AY) + (sx < 0 ? 0.04 * k : 0);
      }
      p.armL!.rotation.x = -0.15 + s * 0.14 * run - w * 0.35;
      p.armL!.position.x = -AX + w * 0.16 * k;
      p.armR!.rotation.x = -s * 0.8 * run + w * 1.0;
    },
  };
});
