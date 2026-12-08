import { mixHex, shiftHex } from '../color';
import { Geo } from '../geo';
import type { BossBuilder } from './index';

/**
 * Holger Danske, the sleeping knight under the castle, drawn our own way: a big old warrior in grey mail with a red
 * surcoat, a round iron-bound shield on his arm, a broad sword resting on his shoulder, a plain conical helmet with
 * a nose guard, and a long white beard that reaches past his belt, grown long in his sleep. A fleck of stone dust on
 * his shoulders. Idle: a heavy, slow stride with a drowsy nod. Wind-up: his chin sinks to his chest and the sword
 * droops, the way a sleeper's does.
 */
export const holgerDanske: BossBuilder = (pal) => {
  const red = pal.colors.red ?? pal.enemyTrim,
    mail = mixHex('#8C9096', pal.colors.sound ?? pal.water, 0.25),
    mailDark = shiftHex(mail, -0.1),
    iron = '#3A3D44',
    gilt = mixHex(pal.colors.ochre ?? '#D8A444', '#E8C24A', 0.5),
    beard = mixHex(pal.colors.sail ?? '#F5F2EA', '#B9BCC0', 0.2),
    skin = mixHex(pal.colors.sandstone ?? '#E3CFA2', red, 0.18),
    wood = mixHex(red, iron, 0.5),
    stone = mixHex(pal.colors.sandstone ?? '#E3CFA2', '#9A9488', 0.5);
  const body = new Geo(),
    head = new Geo(),
    armL = new Geo(),
    armR = new Geo(),
    legL = new Geo(),
    legR = new Geo();
  const k = 1.2;

  // The legs: mail leggings and heavy boots.
  for (const g of [legL, legR]) {
    g.box(0, -0.42 * k, 0, 0.17 * k, 0.42 * k, 0.18 * k, mailDark);
    g.box(0, -0.48 * k, 0.03 * k, 0.19 * k, 0.1 * k, 0.24 * k, iron);
  }

  // The body: a long mail coat under a red surcoat with a gilt border and a broad belt.
  body.box(0, 0.36 * k, 0, 0.5 * k, 0.24 * k, 0.32 * k, mail);
  body.box(0, 0.44 * k, 0, 0.56 * k, 0.6 * k, 0.34 * k, red, false, shiftHex(red, 0.04));
  body.box(0, 0.32 * k, 0, 0.54 * k, 0.12 * k, 0.33 * k, red);
  body.box(0, 0.32 * k, 0.168 * k, 0.5 * k, 0.025 * k, 0.006, gilt);
  body.box(0, 0.6 * k, 0, 0.58 * k, 0.07 * k, 0.36 * k, wood).box(0, 0.6 * k, 0.183 * k, 0.07 * k, 0.07 * k, 0.01, gilt);
  body.box(0, 0.98 * k, 0, 0.6 * k, 0.1 * k, 0.36 * k, mail);
  // A cloak hanging behind, and a little stone dust on the shoulders.
  body.box(0, 0.3 * k, -0.19 * k, 0.6 * k, 0.76 * k, 0.04 * k, shiftHex(red, -0.1));
  for (const s of [-1, 1]) body.box(s * 0.22 * k, 1.07 * k, 0, 0.14 * k, 0.025 * k, 0.2 * k, stone);
  // The beard, long and white, down past the belt.
  body.push().at(0, 1.02 * k, 0.17 * k).rotX(Math.PI + 0.06).cone(0, 0, 0, 0.15 * k, 0.62 * k, beard, 7).pop();

  // The head: a weathered face, bushy brows, a conical iron helmet with a nose guard.
  head.box(0, 0, 0, 0.26 * k, 0.24 * k, 0.26 * k, skin);
  head.box(0, 0.14 * k, 0.13 * k, 0.22 * k, 0.04 * k, 0.02 * k, beard);
  for (const s of [-1, 1]) head.box(s * 0.055 * k, 0.1 * k, 0.131 * k, 0.04 * k, 0.015 * k, 0.006, iron);
  head.box(0, -0.02 * k, 0.12 * k, 0.2 * k, 0.1 * k, 0.04 * k, beard);
  head.cyl(0, 0.16 * k, 0, 0.16 * k, 0.16 * k, 0.05 * k, iron, 10);
  head.cone(0, 0.21 * k, 0, 0.16 * k, 0.22 * k, mixHex(iron, mail, 0.4), 10);
  head.box(0, 0.06 * k, 0.155 * k, 0.035 * k, 0.14 * k, 0.02 * k, iron);

  // The left arm and the round shield; the right arm and the sword resting on the shoulder.
  armL.box(0, -0.42 * k, 0, 0.15 * k, 0.44 * k, 0.16 * k, mail).box(0, -0.48 * k, 0, 0.16 * k, 0.1 * k, 0.17 * k, iron);
  // The shield is borne on the forearm, its face to the front.
  armL.push().at(0, -0.36 * k, 0.1 * k).rotX(Math.PI / 2);
  armL.cyl(0, 0, 0, 0.3 * k, 0.3 * k, 0.05 * k, wood, 14, wood);
  armL.cyl(0, 0.05 * k, 0, 0.31 * k, 0.31 * k, 0.012, iron, 14, red);
  armL.cyl(0, 0.05 * k, 0, 0.08 * k, 0.07 * k, 0.05 * k, gilt, 10);
  armL.pop();
  armR.box(0, -0.42 * k, 0, 0.15 * k, 0.44 * k, 0.16 * k, mail).box(0, -0.48 * k, 0, 0.16 * k, 0.1 * k, 0.17 * k, iron);
  armR.push().at(0, -0.46 * k, 0.08 * k).rotX(-0.35);
  armR.box(0, -0.05 * k, 0, 0.04 * k, 0.12 * k, 0.04 * k, wood).box(0, 0.07 * k, 0, 0.22 * k, 0.03 * k, 0.05 * k, gilt);
  armR.box(0, 0.1 * k, 0, 0.08 * k, 0.84 * k, 0.02 * k, mixHex(mail, '#FFFFFF', 0.3));
  armR.pop();

  return {
    parts: {
      body: { geo: body, x: 0, y: 0, z: 0 },
      head: { geo: head, x: 0, y: 1.6 * k, z: 0.02 },
      armL: { geo: armL, x: -0.38 * k, y: 1.44 * k, z: 0 },
      armR: { geo: armR, x: 0.38 * k, y: 1.44 * k, z: 0 },
      legL: { geo: legL, x: -0.13 * k, y: 0.48 * k, z: 0 },
      legR: { geo: legR, x: 0.13 * k, y: 0.48 * k, z: 0 },
    },
    pose(p, idle, windup) {
      const s = Math.sin(idle * Math.PI * 2),
        c = Math.cos(idle * Math.PI * 4),
        o = windup * windup * (3 - 2 * windup);
      // Idle: a heavy stride, the shoulders rolling, and a slow drowsy nod.
      p.legL!.rotation.x = s * 0.28 * (1 - o);
      p.legR!.rotation.x = -s * 0.28 * (1 - o);
      const bob = Math.abs(c) * 0.025 * k;
      p.body!.position.y = bob;
      p.body!.rotation.z = s * 0.03;
      p.head!.position.y = 1.6 * k + bob - o * 0.06 * k;
      p.armL!.position.y = 1.44 * k + bob;
      p.armR!.position.y = 1.44 * k + bob;
      p.armL!.rotation.x = -s * 0.15 * (1 - o) - 0.4;
      p.head!.rotation.x = 0.06 + Math.max(0, s) * 0.08 + o * 0.5;
      // Wind-up: the chin sinks to his chest and the sword arm drops.
      p.armR!.rotation.x = -0.6 + o * 0.6;
      p.body!.rotation.x = o * 0.08;
    },
  };
};
