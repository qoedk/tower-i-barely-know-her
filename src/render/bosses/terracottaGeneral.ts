import { Geo } from '../geo';
import { registerBoss, type BossModel } from './index';

type Pose = Parameters<NonNullable<BossModel['pose']>>[0];
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/**
 * The Terracotta General: a hollow fired-clay war statue, not a man. Signature features, readable at game
 * zoom: a bell-shaped skirt instead of legs, slab shoulders wider than the body, a tall fan crest, and a
 * blank face split by a kiln crack with two pale slit eyes. His wind-up pose is falling to pieces (re-forming).
 */
registerBoss('terracottaGeneral', (pal, big) => {
  const k = big ? 1.7 : 1.25;
  const clay = pal.enemy,
    ink = pal.enemyTrim,
    pale = pal.colors.paper ?? pal.path,
    red = pal.colors.lacquer ?? pal.accent;
  const base = new Geo(),
    torso = new Geo(),
    head = new Geo(),
    armL = new Geo(),
    armR = new Geo();

  // Skirt: a flared bell of lamellar plates with a dark hem.
  base.cyl(0, 0, 0, 0.5 * k, 0.5 * k, 0.07 * k, ink, 8);
  base.cyl(0, 0.07 * k, 0, 0.46 * k, 0.28 * k, 0.5 * k, clay, 8);
  for (let i = 0; i < 8; i++)
    base
      .push()
      .rotY((i / 8) * Math.PI * 2 + 0.39)
      .box(0.36 * k, 0.12 * k, 0, 0.05 * k, 0.26 * k, 0.2 * k, ink)
      .pop();

  torso.box(0, 0, 0, 0.6 * k, 0.44 * k, 0.4 * k, clay);
  torso.box(0, 0, 0, 0.64 * k, 0.08 * k, 0.44 * k, ink);
  // Chest plate: three rows of studs.
  for (let r = 0; r < 3; r++)
    for (let c = -1; c <= 1; c++)
      torso.box(c * 0.15 * k, (0.14 + r * 0.09) * k, 0.2 * k, 0.09 * k, 0.05 * k, 0.03 * k, ink);
  // Slab shoulders with upturned tips.
  for (const s of [-1, 1]) {
    torso.box(s * 0.46 * k, 0.34 * k, 0, 0.36 * k, 0.14 * k, 0.52 * k, ink);
    torso.pyramid(s * 0.58 * k, 0.48 * k, 0, 0.14 * k, 0.2 * k, 0.5 * k, red);
  }

  // Head: a square mask. The face is on +z.
  head.box(0, 0, 0, 0.4 * k, 0.34 * k, 0.36 * k, clay);
  head
    .box(-0.1 * k, 0.15 * k, 0.181 * k, 0.13 * k, 0.07 * k, 0.03 * k, pale)
    .box(0.1 * k, 0.15 * k, 0.181 * k, 0.13 * k, 0.07 * k, 0.03 * k, pale);
  head.box(0, 0.23 * k, 0.185 * k, 0.4 * k, 0.04 * k, 0.03 * k, ink);
  // A statue can look both ways: the same two pale slits are fired into the back of the helmet, so he still
  // has a gaze when the road takes him away from the camera.
  head
    .box(-0.1 * k, 0.15 * k, -0.181 * k, 0.13 * k, 0.07 * k, 0.03 * k, pale)
    .box(0.1 * k, 0.15 * k, -0.181 * k, 0.13 * k, 0.07 * k, 0.03 * k, pale)
    .box(0, 0.23 * k, -0.185 * k, 0.4 * k, 0.04 * k, 0.03 * k, ink);
  // The kiln crack, a jagged dark line from brow to jaw.
  head
    .box(0.03 * k, 0.12 * k, 0.186 * k, 0.03 * k, 0.12 * k, 0.02 * k, ink)
    .box(-0.02 * k, 0.02 * k, 0.186 * k, 0.03 * k, 0.12 * k, 0.02 * k, ink)
    .box(0.005 * k, 0.1 * k, 0.186 * k, 0.07 * k, 0.03 * k, 0.02 * k, ink);
  // A long drooping moustache of two dark bars makes the face read at a glance.
  head
    .box(-0.13 * k, 0.0, 0.186 * k, 0.04 * k, 0.12 * k, 0.02 * k, ink)
    .box(0.13 * k, 0.0, 0.186 * k, 0.04 * k, 0.12 * k, 0.02 * k, ink);
  // Helmet with cheek flaps and the tall fan crest.
  head.box(0, 0.34 * k, 0, 0.48 * k, 0.08 * k, 0.44 * k, ink);
  for (const s of [-1, 1]) head.box(s * 0.23 * k, 0.04 * k, -0.02 * k, 0.06 * k, 0.3 * k, 0.3 * k, ink);
  head.box(0, 0.42 * k, 0, 0.1 * k, 0.12 * k, 0.1 * k, ink);
  head.box(0, 0.5 * k, -0.02 * k, 0.07 * k, 0.4 * k, 0.4 * k, red);
  head.box(0, 0.86 * k, -0.02 * k, 0.07 * k, 0.1 * k, 0.24 * k, red);

  armL
    .box(0, -0.46 * k, 0, 0.17 * k, 0.46 * k, 0.19 * k, clay)
    .box(0, -0.56 * k, 0, 0.2 * k, 0.14 * k, 0.22 * k, ink);
  armR
    .box(0, -0.46 * k, 0, 0.17 * k, 0.46 * k, 0.19 * k, clay)
    .box(0, -0.56 * k, 0, 0.2 * k, 0.14 * k, 0.22 * k, ink);
  // A long glaive carried upright.
  armR.box(0.02 * k, -0.95 * k, 0.2 * k, 0.045 * k, 2.0 * k, 0.045 * k, ink);
  armR
    .box(0.02 * k, 0.86 * k, 0.26 * k, 0.03 * k, 0.4 * k, 0.2 * k, pale)
    .pyramid(0.02 * k, 1.26 * k, 0.26 * k, 0.03 * k, 0.16 * k, 0.2 * k, pale);
  armR.box(0.02 * k, 0.8 * k, 0.2 * k, 0.1 * k, 0.06 * k, 0.12 * k, red);

  const T = 0.57 * k,
    H = 1.04 * k,
    A = 1.0 * k,
    AX = 0.47 * k;
  return {
    parts: {
      base: { geo: base, x: 0, y: 0, z: 0 },
      torso: { geo: torso, x: 0, y: T, z: 0 },
      head: { geo: head, x: 0, y: H, z: 0.02 * k },
      armL: { geo: armL, x: -AX, y: A, z: 0 },
      armR: { geo: armR, x: AX, y: A, z: 0 },
    },
    pose(p: Pose, idle, windup) {
      const s = Math.sin(idle * Math.PI * 2),
        w = windup * windup * (3 - 2 * windup);
      // Idle: a slow, stiff survey of the field; the statue never quite stands still.
      p.torso!.position.x = 0;
      p.torso!.position.y = lerp(T + s * 0.012 * k, 0.16 * k, w);
      p.torso!.position.z = lerp(0, -0.12 * k, w);
      p.torso!.rotation.x = lerp(0, -1.1, w);
      p.torso!.rotation.y = s * 0.05 * (1 - w);
      p.head!.position.x = lerp(0, 0.5 * k, w);
      p.head!.position.y = lerp(H + s * 0.02 * k, 0.05 * k, w);
      p.head!.position.z = lerp(0.02 * k, 0.45 * k, w);
      p.head!.rotation.y = lerp(s * 0.22, 0.6, w);
      p.head!.rotation.z = lerp(0, -1.2, w);
      p.armL!.position.x = lerp(-AX, -0.62 * k, w);
      p.armL!.position.y = lerp(A, 0.14 * k, w);
      p.armL!.rotation.z = lerp(0, -1.45, w);
      p.armL!.rotation.x = s * 0.1 * (1 - w);
      p.armR!.position.x = lerp(AX, 0.5 * k, w);
      p.armR!.position.y = lerp(A, 0.2 * k, w);
      p.armR!.rotation.x = lerp(-s * 0.06, 1.45, w);
      p.base!.rotation.y = w * 0.3;
    },
  };
});
