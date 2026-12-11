import { halicarnassus as def } from '../../data/bonus/halicarnassus';
import { mixHex, shiftHex } from '../color';
import { Geo } from '../geo';
import { registerBoss, type BossModel } from './index';

type Pose = Parameters<NonNullable<BossModel['pose']>>[0];

const C = def.palette.colors;
/** The paint the sculptors gave it: an ochre coat and a wine-dark mane, both a little worn. */
const COAT = mixHex(C.marble!, C.gilt!, 0.5), MANE = C.wine!, MARBLE = C.marble!, DARK = mixHex(C.wine!, '#1E1A22', 0.6);

/**
 * One of the lions of the roof's edge, as it stands in its row: in local space facing +z, about a unit long,
 * standing on y = 0, head turned to look out over the town (`turn` is +1 or -1 for which way). The world's art
 * stands a row of these along the cornice and a pair beside the propylon stair.
 */
export function roofLion(g: Geo, turn: number, coat = COAT, mane = MANE): void {
  for (const [x, z] of [[-0.13, 0.34], [0.13, 0.34], [-0.13, -0.34], [0.13, -0.34]] as const) g.box(x, 0, z, 0.11, 0.34, 0.13, coat);
  g.box(0, 0.3, 0, 0.34, 0.3, 0.9, coat);
  g.box(0, 0.26, 0.38, 0.42, 0.44, 0.26, mane);
  g.push().at(0, 0.66, 0.46).rotY(turn * 0.7);
  g.box(0, -0.06, 0.04, 0.3, 0.3, 0.28, coat).box(0, -0.02, 0.22, 0.18, 0.14, 0.12, shiftHex(coat, 0.05)).box(0, 0.02, -0.1, 0.4, 0.36, 0.1, mane);
  g.pop();
  // The tail stands up in a curl, which is how you know it from a dog at this size.
  g.box(0, 0.5, -0.46, 0.07, 0.3, 0.07, coat).box(0, 0.78, -0.4, 0.1, 0.1, 0.16, mane);
}

/**
 * The Lion of the Eaves: one of the marble lions from the edge of the tomb's roof, down in the street and still
 * wearing the paint it was given, an ochre coat and a wine-dark mane cut in two tiers of curls. Signature features,
 * readable at game zoom: a lean, long body; the head turned to one side, as all the lions of the roof were carved,
 * with the jaw open; the tail carried up in an S over its back; and a square of cornice still stuck to each paw,
 * which is what is left of its plinth. Idle: it pads, the head swinging from looking out to looking ahead and
 * back, the tail's tuft flicking. Wind-up (the bound): it sinks onto its haunches, head down between its
 * shoulders, tail straight up.
 */
registerBoss('eavesLion', (_pal, big) => {
  const k = big ? 1.5 : 1.16;
  const pale = shiftHex(COAT, 0.06), worn = shiftHex(COAT, -0.05);
  const body = new Geo(), head = new Geo(), tail = new Geo();
  for (const g of [body, head, tail]) g.scale(k);

  // Four long legs, each with a chunk of the cornice for a boot.
  for (const [x, z] of [[-0.2, 0.46], [0.2, 0.46], [-0.2, -0.5], [0.2, -0.5]] as const) {
    body.box(x, 0.1, z, 0.16, 0.5, 0.19, z > 0 ? COAT : worn);
    body.box(x, 0, z + 0.03, 0.26, 0.12, 0.3, MARBLE);
    body.box(x, 0.12, z + 0.03, 0.27, 0.025, 0.31, shiftHex(MARBLE, -0.08));
  }
  // A lean barrel, deeper at the chest, with the haunches standing a little proud.
  body.box(0, 0.52, 0, 0.44, 0.4, 1.16, COAT);
  body.box(0, 0.56, -0.44, 0.5, 0.42, 0.36, worn);
  body.box(0, 0.46, 0.4, 0.52, 0.5, 0.36, COAT);
  // The mane: two tiers of square curls from the shoulders to the jaw, and a line of them down the spine.
  body.box(0, 0.5, 0.52, 0.64, 0.6, 0.24, MANE);
  body.box(0, 0.94, 0.42, 0.5, 0.2, 0.4, MANE);
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) body.box(s * 0.33, 0.56 + i * 0.16, 0.5, 0.06, 0.1, 0.2, shiftHex(MANE, 0.07));
  for (let i = 0; i < 3; i++) body.box(0, 0.92, 0.12 - i * 0.2, 0.1, 0.05, 0.12, MANE);
  // Where the paint has worn through to the stone along one flank.
  body.box(0.224, 0.62, -0.1, 0.012, 0.16, 0.34, pale);

  // The head, modelled looking straight ahead; the pose turns it. Broad, with a square open jaw and a wine tongue.
  head.box(0, -0.18, 0.02, 0.46, 0.44, 0.38, COAT);
  head.box(0, 0.24, -0.04, 0.54, 0.14, 0.34, MANE);
  for (const s of [-1, 1]) {
    head.box(s * 0.28, -0.24, -0.08, 0.1, 0.52, 0.3, MANE);
    head.box(s * 0.2, 0.3, 0.06, 0.11, 0.11, 0.09, COAT);
    head.box(s * 0.12, 0.08, 0.215, 0.08, 0.05, 0.012, DARK);
  }
  head.box(0, -0.06, 0.3, 0.28, 0.16, 0.2, pale);
  head.box(0, 0.02, 0.405, 0.12, 0.06, 0.012, DARK);
  head.box(0, -0.25, 0.27, 0.24, 0.07, 0.16, pale);
  head.box(0, -0.17, 0.28, 0.16, 0.035, 0.14, MANE);
  for (const s of [-1, 1]) head.box(s * 0.09, -0.12, 0.385, 0.035, 0.06, 0.02, MARBLE);

  // The tail: up, back, up again, and a tuft.
  tail.box(0, 0, 0, 0.09, 0.34, 0.09, COAT).box(0, 0.3, -0.1, 0.09, 0.09, 0.26, COAT).box(0, 0.3, -0.2, 0.09, 0.32, 0.09, COAT);
  tail.box(0, 0.58, -0.2, 0.16, 0.2, 0.16, MANE);

  const HY = 1.06 * k, HZ = 0.72 * k, TY = 0.9 * k, TZ = -0.6 * k;
  return {
    parts: {
      body: { geo: body, x: 0, y: 0, z: 0 },
      head: { geo: head, x: 0, y: HY, z: HZ },
      tail: { geo: tail, x: 0, y: TY, z: TZ },
    },
    pose(p: Pose, idle, windup) {
      const a = idle * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), w = windup * windup * (3 - 2 * windup);
      // Idle: a long easy pad. Wind-up: haunches down, shoulders down further, everything gathered.
      p.body!.position.y = Math.abs(s) * 0.03 * k * (1 - w) - w * 0.1 * k;
      p.body!.rotation.x = w * 0.16;
      p.body!.rotation.z = s * 0.02 * (1 - w);
      // It looks out over the town, as it was carved to, then ahead, then out again.
      p.head!.rotation.y = (0.62 + c * 0.34) * (1 - w);
      p.head!.rotation.x = 0.06 + w * 0.5;
      p.head!.position.y = HY + Math.abs(c) * 0.02 * k * (1 - w) - w * 0.3 * k;
      p.head!.position.z = HZ + w * 0.04 * k;
      p.tail!.position.y = TY - w * 0.04 * k;
      p.tail!.rotation.x = -0.2 + s * 0.08 * (1 - w) + w * 0.5;
      p.tail!.rotation.z = c * 0.2 * (1 - w);
    },
  };
});
