import { mixHex, shiftHex } from '../color';
import { Geo } from '../geo';
import type { BossBuilder } from './index';

/**
 * The Flying Dutchman: the ghost ship doomed to beat about the Cape for ever. A dark, high-sterned old ship on a bank
 * of its own fog, three masts of torn grey-white sails with the wind going through the holes, a pale lantern at the
 * stern. No flag. Idle: it rolls and pitches on a sea that is not there, the fog turning under it. Wind-up: it settles
 * down into the fog and its sails go slack, as it does before it fades.
 */
export const dutchman: BossBuilder = (pal) => {
  const cloud = pal.colors.cloud ?? pal.high,
    sea = pal.colors.atlantic ?? pal.water,
    hullDark = mixHex('#2E3433', sea, 0.18),
    hull = mixHex(hullDark, '#5A5146', 0.45),
    rail = shiftHex(hull, 0.06),
    sail = mixHex(cloud, '#9FB2A8', 0.35),
    hole = mixHex(sail, '#2B2B33', 0.45),
    lamp = '#E8F3C8',
    fogHex = mixHex(cloud, sea, 0.18);
  const body = new Geo(),
    rig = new Geo(),
    fog = new Geo(),
    lantern = new Geo();
  const k = 1.15;

  // The hull, along z with the bow at +z: a keel narrowing to the bow, a deep waist and a high stern castle.
  for (let i = 0; i < 7; i++) {
    const v = i / 6,
      w = (0.36 - Math.abs(v - 0.45) * 0.28) * k,
      zc = (-0.55 + v * 1.1) * k,
      h = (0.3 + (v < 0.25 ? 0.12 : 0)) * k;
    body.box(0, 0.12 * k, zc, w * 2, h, 0.17 * k, i % 2 ? hull : hullDark, false, rail);
  }
  body.box(0, 0.42 * k, -0.48 * k, 0.56 * k, 0.24 * k, 0.3 * k, hull, false, rail);
  body.box(0, 0.66 * k, -0.52 * k, 0.6 * k, 0.03 * k, 0.34 * k, rail);
  // A row of dark gun ports along each side, shut.
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) body.box(s * 0.27 * k, 0.24 * k, (-0.3 + i * 0.2) * k, 0.012, 0.05 * k, 0.07 * k, '#1E2224');
  // The bowsprit, and a carved figure that is only a knot of wood.
  body.push().at(0, 0.36 * k, 0.6 * k).rotX(-1.1).box(0, 0, 0, 0.035 * k, 0.45 * k, 0.035 * k, hull).pop();
  body.sphere(0, 0.3 * k, 0.6 * k, 0.05 * k, rail, 5);

  // Three masts with torn square sails, the biggest in the middle.
  const masts: [number, number, number][] = [[0.32, 0.95, 0.42], [0, 1.25, 0.56], [-0.32, 1.0, 0.44]];
  masts.forEach(([z, h, w], m) => {
    const zz = z * k;
    rig.box(0, 0.25 * k, zz, 0.035 * k, h * k, 0.035 * k, hullDark);
    for (let tier = 0; tier < 2; tier++) {
      const y0 = (0.42 + tier * (h - 0.4) * 0.5) * k,
        sh = (h - 0.5) * 0.42 * k,
        sw = w * (1 - tier * 0.22) * k;
      rig.box(0, y0 + sh, zz + 0.02, sw + 0.06, 0.022 * k, 0.022 * k, hullDark);
      // The sail in strips, a ragged hem and a hole or two.
      const strips = 5;
      for (let i = 0; i < strips; i++) {
        const u = -sw / 2 + ((i + 0.5) * sw) / strips,
          ragged = ((i * 7 + m * 3 + tier) % 3) * 0.05 * k,
          belly = Math.cos((u / sw) * Math.PI) * 0.06 * k;
        rig.box(u, y0 + ragged, zz + 0.04 + belly, sw / strips + 0.004, sh - ragged, 0.014, (i + m + tier) % 4 === 1 ? hole : sail);
      }
    }
  });
  // The rigging: a few lines from the masts to the bow and stern.
  for (const [z0, y0, z1, y1] of [[0.58, 0.36, 0.32, 1.15], [-0.55, 0.68, -0.32, 1.22], [0.32, 1.15, 0, 1.45]] as const) {
    const dz = (z1 - z0) * k,
      dy = (y1 - y0) * k,
      len = Math.hypot(dz, dy);
    rig.push().at(0, y0 * k, z0 * k).rotX(Math.atan2(dz, dy)).box(0, 0, 0, 0.012, len, 0.012, hullDark).pop();
  }

  // The fog it sails on: soft low lumps all round the waterline.
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2,
      r = (0.5 + (i % 3) * 0.08) * k;
    fog.dome(Math.cos(a) * r * 0.75, 0, -Math.sin(a) * r, (0.17 + (i % 2) * 0.05) * k, i % 2 ? fogHex : cloud, 7, 2, 0.6);
  }

  // The stern lantern, pale and cold.
  lantern.box(0, 0, 0, 0.09 * k, 0.12 * k, 0.09 * k, lamp).pyramid(0, 0.12 * k, 0, 0.11 * k, 0.07 * k, 0.11 * k, hullDark);

  return {
    parts: {
      body: { geo: body, x: 0, y: 0.1, z: 0 },
      rig: { geo: rig, x: 0, y: 0.1, z: 0 },
      fog: { geo: fog, x: 0, y: 0.02, z: 0 },
      lantern: { geo: lantern, x: 0, y: 0.82 * k, z: -0.7 * k },
    },
    pose(p, idle, windup) {
      const s = Math.sin(idle * Math.PI * 2),
        c = Math.cos(idle * Math.PI * 2),
        o = windup * windup * (3 - 2 * windup);
      // Idle: a slow roll and pitch on the swell of its own fog.
      const roll = s * 0.07 * (1 - o * 0.6),
        pitch = c * 0.04,
        sink = 0.1 + Math.abs(c) * 0.02 - o * 0.16;
      for (const part of [p.body!, p.rig!]) {
        part.rotation.z = roll;
        part.rotation.x = pitch;
        part.position.y = sink;
      }
      p.lantern!.position.y = 0.82 * k + sink - 0.1;
      p.lantern!.position.x = -roll * 0.8;
      // Wind-up: its sails go slack, swinging back, as it settles into the fog.
      p.rig!.rotation.x = pitch - o * 0.12;
      p.fog!.rotation.y = idle * Math.PI * 2 * 0.2;
      p.fog!.position.y = 0.02 + o * 0.08;
    },
  };
};
