import { Geo } from '../geo';

/**
 * The small models every effect is drawn with. All are built in white so the three-tone shading is baked in
 * and an instance tint gives the colour. Projectiles and bolts point along +z; glyphs marked "card" lie in
 * the XY plane and are turned to face the camera.
 */
const W = '#FFFFFF';

/** Solid shapes, drawn opaque. */
export const FX = {
  shard: 0,
  chunk: 1,
  ribbon: 2,
  petal: 3,
  arrow: 4,
  stone: 5,
  orb: 6,
  craneBody: 7,
  craneWing: 8,
  bolt: 9,
  flame: 10,
  drop: 11,
  star: 12,
  chevron: 13,
  cube: 14,
  reticle: 15,
  broken: 16,
  coin: 17,
  shield: 18,
  wedge: 19,
  crack: 20,
} as const;

/** Flat shapes, drawn translucent without writing depth. */
export const SOFT = {
  quad: 0,
  disc: 1,
  ring: 2,
  ringThin: 3,
  arc: 4,
  sigil: 5,
  beam: 6,
  box: 7,
  glow: 8,
  buoy: 9,
} as const;

/** Arc pieces that make up a full cooldown ring. */
export const ARCS = 24;

export function fxShapes(): Geo[] {
  const s: Geo[] = [];
  const add = (fn: (g: Geo) => void): void => {
    const g = new Geo();
    fn(g);
    s.push(g);
  };
  add((g) => {
    g.pyramid(0, -0.035, 0, 0.1, 0.1, 0.1, W);
  }); // shard
  add((g) => {
    g.box(0, -0.05, 0, 0.1, 0.1, 0.1, W, true);
  }); // chunk
  add((g) => {
    g.box(0, -0.01, 0, 0.36, 0.02, 0.1, W, true);
  }); // ribbon
  add((g) => {
    g.quad([-0.09, 0, 0], [0, 0, 0.05], [0.09, 0, 0], [0, 0, -0.05], W);
  }); // petal
  add((g) => {
    // arrow: shaft, head and crossed fletching
    g.box(0, -0.012, 0, 0.024, 0.024, 0.36, W, true);
    g.push()
      .at(0, 0, 0.18)
      .rotX(Math.PI / 2)
      .pyramid(0, 0, 0, 0.07, 0.11, 0.07, W)
      .pop();
    g.box(0, -0.04, -0.15, 0.008, 0.08, 0.08, W, true).box(0, -0.004, -0.15, 0.08, 0.008, 0.08, W, true);
  });
  add((g) => {
    // stone: a lumpy boulder
    g.sphere(0, 0, 0, 0.17, W, 6);
    g.box(0.06, -0.02, 0.05, 0.16, 0.16, 0.16, W, true);
  });
  add((g) => {
    // orb: a small sphere inside a tilted halo
    g.sphere(0, 0, 0, 0.085, W, 7);
    g.push().rotX(0.5).rotZ(0.3).disc(0, 0, 0, 0.17, W, 14, 0.125).pop();
  });
  add((g) => {
    // crane body: a folded neck, a folded tail and a dipped beak
    g.push()
      .rotX(Math.PI / 2 - 0.35)
      .pyramid(0, 0, 0, 0.08, 0.2, 0.06, W)
      .pop();
    g.push()
      .rotX(-Math.PI / 2 - 0.5)
      .pyramid(0, 0, 0, 0.08, 0.17, 0.05, W)
      .pop();
    g.push()
      .at(0, 0.075, 0.185)
      .rotX(Math.PI / 2 + 0.7)
      .pyramid(0, 0, 0, 0.04, 0.07, 0.03, W)
      .pop();
  });
  add((g) => {
    g.tri(0, 0, 0.08, 0.3, 0, -0.03, 0, 0, -0.07, W);
  }); // crane wing, hinged on the origin
  add((g) => {
    g.box(0, -0.5, 0.5, 1, 1, 1, W, true);
  }); // bolt segment: unit length along +z
  add((g) => {
    g.cone(0, 0, 0, 0.055, 0.2, W, 5);
  }); // flame
  add((g) => {
    g.sphere(0, 0, 0, 0.035, W, 5).cone(0, 0.015, 0, 0.03, 0.09, W, 5);
  }); // drop
  add((g) => {
    g.pyramid(0, 0, 0, 0.08, 0.07, 0.08, W).push().rotX(Math.PI).pyramid(0, 0, 0, 0.08, 0.07, 0.08, W).pop();
  }); // star
  add((g) => {
    // chevron (card): a V pointing down
    g.quad([-0.1, 0.1, 0], [-0.1, 0.04, 0], [0, -0.06, 0], [0, 0, 0], W, true);
    g.quad([0.1, 0.1, 0], [0, 0, 0], [0, -0.06, 0], [0.1, 0.04, 0], W, true);
  });
  add((g) => {
    g.box(0, -0.06, 0, 0.12, 0.12, 0.12, W, true);
  }); // cube
  add((g) => {
    // reticle (card): a ring with four ticks
    g.push()
      .rotX(Math.PI / 2)
      .disc(0, 0, 0, 0.22, W, 18, 0.18)
      .pop();
    for (let i = 0; i < 4; i++)
      g.push()
        .rotZ((i * Math.PI) / 2)
        .quad([-0.02, 0.15, 0], [-0.02, 0.29, 0], [0.02, 0.29, 0], [0.02, 0.15, 0], W, true)
        .pop();
  });
  add((g) => {
    // broken plate (card): two halves of a shield that no longer meet
    g.quad([-0.13, 0.1, 0], [-0.13, -0.04, 0], [-0.05, -0.12, 0], [-0.015, 0.1, 0], W, true);
    g.quad([0.03, 0.06, 0], [0.065, -0.16, 0], [0.145, -0.08, 0], [0.145, 0.06, 0], W, true);
  });
  add((g) => {
    g.push()
      .rotX(Math.PI / 2)
      .cyl(0, -0.012, 0, 0.075, 0.075, 0.024, W, 10)
      .pop();
  }); // coin, on edge
  add((g) => {
    g.push()
      .rotX(Math.PI / 2)
      .cyl(0, -0.03, 0, 0.36, 0.36, 0.06, W, 10)
      .pop();
  }); // shield
  add((g) => {
    g.tri(-0.07, 0, -0.05, 0.08, 0, 0, -0.07, 0, 0.05, W);
  }); // wedge: a scrap of paper
  add((g) => {
    // crack: a short forked split lying on a wall
    g.box(0, 0, 0, 0.03, 0.16, 0.012, W, true);
    g.push().at(0, 0.15, 0).rotZ(0.6).box(0, 0, 0, 0.026, 0.13, 0.012, W, true).pop();
    g.push().at(0, 0.09, 0).rotZ(-0.8).box(0, 0, 0, 0.022, 0.1, 0.012, W, true).pop();
  });
  return s;
}

export function softShapes(): Geo[] {
  const s: Geo[] = [];
  const add = (fn: (g: Geo) => void): void => {
    const g = new Geo();
    fn(g);
    s.push(g);
  };
  add((g) => {
    g.quad([-0.5, 0, 0.5], [0.5, 0, 0.5], [0.5, 0, -0.5], [-0.5, 0, -0.5], W, true);
  }); // quad
  add((g) => {
    g.disc(0, 0, 0, 1, W, 32);
  }); // disc
  add((g) => {
    g.disc(0, 0, 0, 1, W, 48, 0.86);
  }); // ring
  add((g) => {
    g.disc(0, 0, 0, 1, W, 56, 0.955);
  }); // thin ring
  add((g) => {
    // one arc piece; ARCS of them close the ring, running clockwise from the far side
    const a0 = 0,
      a1 = (Math.PI * 2) / ARCS,
      r0 = 0.84,
      r1 = 1;
    g.quad(
      [Math.sin(a0) * r0, 0, -Math.cos(a0) * r0],
      [Math.sin(a0) * r1, 0, -Math.cos(a0) * r1],
      [Math.sin(a1) * r1, 0, -Math.cos(a1) * r1],
      [Math.sin(a1) * r0, 0, -Math.cos(a1) * r0],
      W,
      true,
    );
  });
  add((g) => {
    // sigil: a six-sided ring carrying three marks
    g.disc(0, 0, 0, 1, W, 6, 0.9);
    for (let i = 0; i < 3; i++)
      g.push()
        .rotY((i * Math.PI * 2) / 3)
        .quad([0.84, 0, 0.1], [1.04, 0, 0.1], [1.04, 0, -0.1], [0.84, 0, -0.1], W, true)
        .pop();
  });
  add((g) => {
    g.box(0, -0.5, 0.5, 1, 1, 1, W, true);
  }); // beam: unit length along +z
  add((g) => {
    g.box(0, 0, 0, 1, 1, 1, W);
  }); // box, standing on the origin
  add((g) => {
    g.sphere(0, 0, 0, 1, W, 10);
  }); // glow
  add((g) => {
    // buoy: a broad flat ring, the mark of open water a water form can float on (decision 39)
    const n = 20;
    for (let i = 0; i < n; i++) {
      const a0 = (i * Math.PI * 2) / n,
        a1 = ((i + 1) * Math.PI * 2) / n;
      g.quad(
        [Math.sin(a0) * 0.5, 0, -Math.cos(a0) * 0.5],
        [Math.sin(a0), 0, -Math.cos(a0)],
        [Math.sin(a1), 0, -Math.cos(a1)],
        [Math.sin(a1) * 0.5, 0, -Math.cos(a1) * 0.5],
        W,
        true,
      );
    }
  });
  return s;
}
