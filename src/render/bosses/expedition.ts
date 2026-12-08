import { mixHex, shiftHex } from '../color';
import { Geo } from '../geo';
import type { BossBuilder } from './index';

/**
 * The Polar Expedition: a long wooden sledge on two runners, loaded with crates and a rolled tent under a red
 * tarpaulin, a fur-clad driver standing on the runners at the back with both hands on the handlebar, and four
 * sledge dogs in pairs on the traces in front. Idle: the dogs trot, heads bobbing out of step, and the driver sways
 * with the sledge. Wind-up (the dash): the dogs crouch low and lean into their harness, and the driver bends forward.
 */
export const expedition: BossBuilder = (pal) => {
  const snow = pal.colors.snow ?? pal.high,
    red = pal.colors.red ?? pal.enemyTrim,
    night = pal.colors.night ?? pal.enemy,
    wood = mixHex(red, '#5A3E2B', 0.55),
    runner = '#2A2E3A',
    fur = mixHex(snow, '#8A7A66', 0.35),
    coat = shiftHex(mixHex(night, '#3B4A66', 0.5), 0.02),
    skin = mixHex(snow, '#D7A645', 0.28),
    grey = mixHex(night, snow, 0.45),
    dogWhite = mixHex(snow, grey, 0.15);
  const sled = new Geo(),
    driver = new Geo();
  const k = 1.15;

  // The sledge: two runners curling up at the front, slats, a handlebar at the back, and the load lashed on.
  for (const s of [-1, 1]) {
    sled.box(s * 0.2 * k, 0, -0.1 * k, 0.04 * k, 0.03 * k, 0.95 * k, runner);
    sled.push().at(s * 0.2 * k, 0.02 * k, 0.38 * k).rotX(-0.9).box(0, 0, 0, 0.04 * k, 0.03 * k, 0.16 * k, runner).pop();
    for (const z of [-0.45, -0.15, 0.15]) sled.box(s * 0.2 * k, 0.03 * k, z * k, 0.03 * k, 0.12 * k, 0.03 * k, wood);
    sled.box(s * 0.2 * k, 0.03 * k, -0.56 * k, 0.03 * k, 0.5 * k, 0.03 * k, wood);
  }
  sled.box(0, 0.15 * k, -0.12 * k, 0.48 * k, 0.03 * k, 0.86 * k, wood);
  sled.box(0, 0.5 * k, -0.56 * k, 0.44 * k, 0.03 * k, 0.03 * k, wood);
  sled.box(0, 0.18 * k, -0.18 * k, 0.36 * k, 0.16 * k, 0.24 * k, mixHex(wood, snow, 0.3));
  sled.box(0, 0.18 * k, 0.1 * k, 0.3 * k, 0.12 * k, 0.22 * k, mixHex(wood, snow, 0.15));
  sled.cyl(0, 0.34 * k, -0.1 * k, 0.09 * k, 0.09 * k, 0.04, red, 8);
  sled.push().at(0, 0.38 * k, -0.08 * k).rotX(Math.PI / 2).cyl(0, -0.2 * k, 0, 0.08 * k, 0.08 * k, 0.4 * k, red, 8).pop();
  sled.box(0, 0.34 * k, -0.08 * k, 0.4 * k, 0.015 * k, 0.03 * k, runner);
  // The traces running forward from the sledge to the dogs.
  sled.box(0, 0.12 * k, 0.6 * k, 0.02 * k, 0.02 * k, 0.75 * k, runner);

  // The driver, on the runners at the back: fur boots, a long dark parka with a fur hem, a fur hood.
  for (const s of [-1, 1]) driver.box(s * 0.09 * k, 0, 0, 0.1 * k, 0.2 * k, 0.12 * k, fur);
  driver.box(0, 0.18 * k, 0, 0.32 * k, 0.4 * k, 0.24 * k, coat).box(0, 0.18 * k, 0, 0.34 * k, 0.06 * k, 0.26 * k, fur);
  for (const s of [-1, 1]) driver.push().at(s * 0.17 * k, 0.55 * k, 0).rotX(-0.9).box(0, -0.22 * k, 0, 0.08 * k, 0.24 * k, 0.09 * k, coat).pop();
  driver.box(0, 0.58 * k, 0, 0.16 * k, 0.16 * k, 0.16 * k, skin);
  driver.dome(0, 0.58 * k, -0.01 * k, 0.15 * k, fur, 8, 3, 1.15).box(0, 0.6 * k, 0.07 * k, 0.12 * k, 0.1 * k, 0.03, skin);
  for (const s of [-1, 1]) driver.box(s * 0.035 * k, 0.65 * k, 0.085 * k, 0.025 * k, 0.02 * k, 0.01, runner);

  // The dogs: grey backs and white bellies, pricked ears, a curled tail, and a red harness.
  const dog = (lead: boolean): Geo => {
    const d = new Geo(),
      back = lead ? grey : mixHex(grey, dogWhite, 0.4);
    for (const [x, z] of [[-0.04, 0.09], [0.04, 0.09], [-0.04, -0.09], [0.04, -0.09]] as const) d.box(x * k, 0, z * k, 0.035 * k, 0.1 * k, 0.035 * k, dogWhite);
    d.box(0, 0.09 * k, 0, 0.12 * k, 0.08 * k, 0.26 * k, back, false, back).box(0, 0.08 * k, 0, 0.1 * k, 0.03 * k, 0.24 * k, dogWhite);
    d.box(0, 0.1 * k, 0.02 * k, 0.13 * k, 0.03 * k, 0.04 * k, red);
    d.box(0, 0.13 * k, 0.15 * k, 0.1 * k, 0.1 * k, 0.09 * k, back).box(0, 0.13 * k, 0.21 * k, 0.06 * k, 0.05 * k, 0.06 * k, dogWhite);
    d.box(0, 0.165 * k, 0.24 * k, 0.025 * k, 0.02 * k, 0.012, runner);
    for (const s of [-1, 1]) d.pyramid(s * 0.03 * k, 0.23 * k, 0.15 * k, 0.03 * k, 0.05 * k, 0.025 * k, back);
    d.push().at(0, 0.17 * k, -0.13 * k).rotX(0.7).box(0, 0, 0, 0.04 * k, 0.1 * k, 0.04 * k, back).pop();
    return d;
  };

  const DOGS = [
    { x: -0.12, z: 0.62 },
    { x: 0.12, z: 0.62 },
    { x: -0.12, z: 0.95 },
    { x: 0.12, z: 0.95 },
  ];
  const parts: Record<string, { geo: Geo; x: number; y: number; z: number }> = {
    sled: { geo: sled, x: 0, y: 0, z: 0 },
    driver: { geo: driver, x: 0, y: 0.03 * k, z: -0.62 * k },
  };
  DOGS.forEach((p, i) => (parts[`dog${i}`] = { geo: dog(i >= 2), x: p.x * k, y: 0, z: p.z * k }));

  return {
    parts,
    pose(p, idle, windup) {
      const o = windup * windup * (3 - 2 * windup),
        trot = 1 - o * 0.7;
      for (let i = 0; i < 4; i++) {
        const d = p[`dog${i}`]!,
          ph = idle * Math.PI * 4 + i * 1.7;
        // Trotting: a bob each stride, the head nodding with it; crouched and leaning in for the dash.
        d.position.y = Math.abs(Math.sin(ph)) * 0.035 * trot - o * 0.03;
        d.rotation.x = Math.sin(ph) * 0.08 * trot + o * 0.28;
        d.position.z = DOGS[i]!.z * k + o * 0.08;
      }
      const sway = Math.sin(idle * Math.PI * 2);
      p.sled!.rotation.z = sway * 0.03 * (1 - o);
      p.driver!.rotation.z = sway * 0.05 * (1 - o);
      p.driver!.rotation.x = o * 0.35;
    },
  };
};
