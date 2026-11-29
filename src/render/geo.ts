import * as THREE from 'three';
import { hexToLinear, mix, shift, SIDE_DARKEN, TOP_LIGHTEN, type RGB } from './color';

/**
 * Procedural geometry builder with the three-tone flat shading of §5.2 baked into vertex colours:
 * top faces lighter, left-facing sides at the base tone, right-facing sides darker. Everything a Geo
 * accumulates becomes one BufferGeometry, so one Geo is one draw call.
 *
 * The camera sits at (+x, +y, +z); the +z face is screen-left and the +x face is screen-right.
 */
export class Geo {
  private pos: number[] = [];
  private col: number[] = [];
  /** One opacity per vertex, kept only once a fade has been asked for (see `fadeBelow`). */
  private alpha: number[] | null = null;
  private m = new THREE.Matrix4();
  private stack: THREE.Matrix4[] = [];
  private v = new THREE.Vector3();
  private n = new THREE.Vector3();
  private tones = new Map<string, [RGB, RGB, RGB]>();
  /**
   * When set, vertices below `fadeBelow` blend towards `fadeTo` (island undersides dissolving into mist) and, in
   * a batch drawn with `fadeMaterial()`, lose their opacity over the same depth, so the sky behind the canvas
   * shows through them: a cloud passing behind the island is hidden by what can be seen and by nothing else.
   */
  fadeBelow = -Infinity;
  fadeDepth = 1;
  fadeTo: RGB = [1, 1, 1];
  /** Share of the colour blend that is kept now that the fade is also a real one (1 is the old look). */
  fadeTint = 0.45;
  /** Darken-and-saturate factor per unit of height below a solid's top; 0 disables the height gradient. */
  outline = false;

  push(): this {
    this.stack.push(this.m.clone());
    return this;
  }
  pop(): this {
    this.m.copy(this.stack.pop() ?? new THREE.Matrix4());
    return this;
  }
  at(x: number, y: number, z: number): this {
    this.m.multiply(new THREE.Matrix4().makeTranslation(x, y, z));
    return this;
  }
  rotY(a: number): this {
    this.m.multiply(new THREE.Matrix4().makeRotationY(a));
    return this;
  }
  rotX(a: number): this {
    this.m.multiply(new THREE.Matrix4().makeRotationX(a));
    return this;
  }
  rotZ(a: number): this {
    this.m.multiply(new THREE.Matrix4().makeRotationZ(a));
    return this;
  }
  scale(x: number, y = x, z = x): this {
    this.m.multiply(new THREE.Matrix4().makeScale(x, y, z));
    return this;
  }
  get count(): number {
    return this.pos.length / 3;
  }
  /** The accumulated triangle soup (positions and baked colours), for batching many Geos into one mesh. */
  raw(): { pos: number[]; col: number[]; alpha: number[] | null } {
    return { pos: this.pos, col: this.col, alpha: this.alpha };
  }

  private tone(hex: string): [RGB, RGB, RGB] {
    let t = this.tones.get(hex);
    if (!t) {
      const base = hexToLinear(hex);
      t = [shift(base, TOP_LIGHTEN), base, shift(base, -SIDE_DARKEN, 1.06)];
      this.tones.set(hex, t);
    }
    return t;
  }

  /** One flat triangle (counter-clockwise seen from outside), in local space. `flat` skips shading. */
  tri(
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    cx: number,
    cy: number,
    cz: number,
    hex: string,
    flat = false,
  ): this {
    const p = this.pos,
      start = p.length;
    for (const [x, y, z] of [
      [ax, ay, az],
      [bx, by, bz],
      [cx, cy, cz],
    ] as const) {
      this.v.set(x, y, z).applyMatrix4(this.m);
      p.push(this.v.x, this.v.y, this.v.z);
    }
    const ux = p[start + 3]! - p[start]!,
      uy = p[start + 4]! - p[start + 1]!,
      uz = p[start + 5]! - p[start + 2]!;
    const vx = p[start + 6]! - p[start]!,
      vy = p[start + 7]! - p[start + 1]!,
      vz = p[start + 8]! - p[start + 2]!;
    this.n.set(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx).normalize();
    const [top, base, dark] = this.tone(hex);
    let c: RGB;
    if (flat) c = base;
    else {
      const side = Math.min(1, Math.max(0, (this.n.x - this.n.z) * 0.5 + 0.5));
      const wall = mix(base, dark, this.n.y < -0.3 ? 1 : side);
      c = this.n.y > 0 ? mix(wall, top, Math.min(1, this.n.y * 1.4)) : wall;
    }
    for (let i = 0; i < 3; i++) {
      const y = p[start + i * 3 + 1]!;
      if (y < this.fadeBelow) {
        const f = Math.min(1, (this.fadeBelow - y) / this.fadeDepth);
        const k = mix(c, this.fadeTo, f * this.fadeTint);
        this.col.push(k[0], k[1], k[2]);
        if (!this.alpha) {
          this.alpha = [];
          for (let n = this.col.length / 3 - 1; n > 0; n--) this.alpha.push(1);
        }
        // Eased, so the rim keeps its body and the last of the column is gone before its end.
        this.alpha.push(1 - f * f * (3 - 2 * f));
      } else {
        this.col.push(c[0], c[1], c[2]);
        this.alpha?.push(1);
      }
    }
    return this;
  }

  /** A quad a→b→c→d, counter-clockwise seen from outside. */
  quad(a: number[], b: number[], c: number[], d: number[], hex: string, flat = false): this {
    this.tri(a[0]!, a[1]!, a[2]!, b[0]!, b[1]!, b[2]!, c[0]!, c[1]!, c[2]!, hex, flat);
    return this.tri(a[0]!, a[1]!, a[2]!, c[0]!, c[1]!, c[2]!, d[0]!, d[1]!, d[2]!, hex, flat);
  }

  /** Axis-aligned box centred on x and z, sitting on y. The bottom face is omitted unless asked for. */
  box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    hex: string,
    bottom = false,
    topHex = hex,
  ): this {
    const x0 = x - w / 2,
      x1 = x + w / 2,
      y1 = y + h,
      z0 = z - d / 2,
      z1 = z + d / 2;
    this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], topHex);
    this.quad([x0, y, z1], [x1, y, z1], [x1, y1, z1], [x0, y1, z1], hex);
    this.quad([x1, y, z1], [x1, y, z0], [x1, y1, z0], [x1, y1, z1], hex);
    this.quad([x1, y, z0], [x0, y, z0], [x0, y1, z0], [x1, y1, z0], hex);
    this.quad([x0, y, z0], [x0, y, z1], [x0, y1, z1], [x0, y1, z0], hex);
    if (bottom) this.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], hex);
    return this;
  }

  /** Vertical prism with `sides` faces; r1 is the top radius (0 makes a cone). */
  cyl(
    x: number,
    y: number,
    z: number,
    r0: number,
    r1: number,
    h: number,
    hex: string,
    sides = 10,
    topHex = hex,
  ): this {
    for (let i = 0; i < sides; i++) {
      const a0 = (i / sides) * Math.PI * 2,
        a1 = ((i + 1) / sides) * Math.PI * 2;
      const c0 = Math.cos(a0),
        s0 = Math.sin(a0),
        c1 = Math.cos(a1),
        s1 = Math.sin(a1);
      const b0 = [x + c0 * r0, y, z - s0 * r0],
        b1 = [x + c1 * r0, y, z - s1 * r0];
      const t0 = [x + c0 * r1, y + h, z - s0 * r1],
        t1 = [x + c1 * r1, y + h, z - s1 * r1];
      if (r1 > 0) {
        this.quad(b0, b1, t1, t0, hex);
        this.tri(x, y + h, z, t0[0]!, t0[1]!, t0[2]!, t1[0]!, t1[1]!, t1[2]!, topHex);
      } else this.tri(b0[0]!, b0[1]!, b0[2]!, b1[0]!, b1[1]!, b1[2]!, x, y + h, z, hex);
    }
    return this;
  }

  cone(x: number, y: number, z: number, r: number, h: number, hex: string, sides = 8): this {
    return this.cyl(x, y, z, r, 0, h, hex, sides);
  }

  /** Low-poly hemisphere dome. */
  dome(x: number, y: number, z: number, r: number, hex: string, sides = 10, rings = 4, squash = 1): this {
    for (let j = 0; j < rings; j++) {
      const p0 = (j / rings) * Math.PI * 0.5,
        p1 = ((j + 1) / rings) * Math.PI * 0.5;
      const r0 = Math.cos(p0) * r,
        r1 = Math.cos(p1) * r,
        y0 = y + Math.sin(p0) * r * squash,
        y1 = y + Math.sin(p1) * r * squash;
      for (let i = 0; i < sides; i++) {
        const a0 = (i / sides) * Math.PI * 2,
          a1 = ((i + 1) / sides) * Math.PI * 2;
        const b0 = [x + Math.cos(a0) * r0, y0, z - Math.sin(a0) * r0],
          b1 = [x + Math.cos(a1) * r0, y0, z - Math.sin(a1) * r0];
        const t0 = [x + Math.cos(a0) * r1, y1, z - Math.sin(a0) * r1],
          t1 = [x + Math.cos(a1) * r1, y1, z - Math.sin(a1) * r1];
        if (j === rings - 1) this.tri(b0[0]!, b0[1]!, b0[2]!, b1[0]!, b1[1]!, b1[2]!, x, y1, z, hex);
        else this.quad(b0, b1, t1, t0, hex);
      }
    }
    return this;
  }

  /** Full low-poly sphere (two domes). */
  sphere(x: number, y: number, z: number, r: number, hex: string, sides = 8): this {
    this.dome(x, y, z, r, hex, sides, 3);
    return this.push().at(x, y, z).rotX(Math.PI).dome(0, 0, 0, r, hex, sides, 3).pop();
  }

  /** Gabled roof prism along x: w wide (x), d deep (z), ridge h above y. */
  roof(x: number, y: number, z: number, w: number, h: number, d: number, hex: string): this {
    const x0 = x - w / 2,
      x1 = x + w / 2,
      z0 = z - d / 2,
      z1 = z + d / 2;
    this.quad([x0, y, z1], [x1, y, z1], [x1, y + h, z], [x0, y + h, z], hex);
    this.quad([x1, y, z0], [x0, y, z0], [x0, y + h, z], [x1, y + h, z], hex);
    this.tri(x1, y, z1, x1, y, z0, x1, y + h, z, hex);
    return this.tri(x0, y, z0, x0, y, z1, x0, y + h, z, hex);
  }

  /** Four-sided pyramid (hipped roof, finial, obelisk tip). */
  pyramid(x: number, y: number, z: number, w: number, h: number, d: number, hex: string): this {
    const x0 = x - w / 2,
      x1 = x + w / 2,
      z0 = z - d / 2,
      z1 = z + d / 2;
    this.tri(x0, y, z1, x1, y, z1, x, y + h, z, hex);
    this.tri(x1, y, z1, x1, y, z0, x, y + h, z, hex);
    this.tri(x1, y, z0, x0, y, z0, x, y + h, z, hex);
    return this.tri(x0, y, z0, x0, y, z1, x, y + h, z, hex);
  }

  /** `steps` stairs rising along +x from y to y+h over length w, d deep. */
  stairs(x: number, y: number, z: number, w: number, h: number, d: number, steps: number, hex: string): this {
    for (let i = 0; i < steps; i++)
      this.box(x + (i + 0.5) * (w / steps), y, z, w / steps, ((i + 1) * h) / steps, d, hex);
    return this;
  }

  /** An arch spanning x: two piers and a stepped semicircular head, w wide, h tall, d deep. */
  arch(x: number, y: number, z: number, w: number, h: number, d: number, hex: string, pier = w * 0.18): this {
    const r = w / 2 - pier,
      spring = h - r - pier;
    this.box(x - w / 2 + pier / 2, y, z, pier, spring, d, hex);
    this.box(x + w / 2 - pier / 2, y, z, pier, spring, d, hex);
    const seg = 6;
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI,
        a1 = ((i + 1) / seg) * Math.PI;
      const xa = x + Math.cos(a0) * r,
        xb = x + Math.cos(a1) * r;
      const ya = y + spring + Math.sin(a0) * r,
        yb = y + spring + Math.sin(a1) * r;
      const lo = Math.min(ya, yb);
      this.box((xa + xb) / 2, lo, z, Math.abs(xa - xb) + 0.001, y + h - lo, d, hex);
    }
    this.box(x - w / 2 + pier / 2, y + spring, z, pier, h - spring, d, hex);
    return this.box(x + w / 2 - pier / 2, y + spring, z, pier, h - spring, d, hex);
  }

  /** A row of `n` columns along x with a lintel on top. */
  colonnade(
    x: number,
    y: number,
    z: number,
    n: number,
    gap: number,
    h: number,
    hex: string,
    lintelHex = hex,
  ): this {
    for (let i = 0; i < n; i++) {
      this.box(x + i * gap, y, z, 0.34, 0.08, 0.34, hex);
      this.cyl(x + i * gap, y + 0.08, z, 0.12, 0.1, h - 0.16, hex, 8);
      this.box(x + i * gap, y + h - 0.08, z, 0.32, 0.08, 0.32, hex);
    }
    return this.box(x + ((n - 1) * gap) / 2, y + h, z, (n - 1) * gap + 0.5, 0.16, 0.42, lintelHex);
  }

  /** Flat disc on the ground (rings, stains, sigils). */
  disc(x: number, y: number, z: number, r: number, hex: string, sides = 20, inner = 0): this {
    for (let i = 0; i < sides; i++) {
      const a0 = (i / sides) * Math.PI * 2,
        a1 = ((i + 1) / sides) * Math.PI * 2;
      const o0 = [x + Math.cos(a0) * r, y, z - Math.sin(a0) * r],
        o1 = [x + Math.cos(a1) * r, y, z - Math.sin(a1) * r];
      if (inner > 0)
        this.quad(
          [x + Math.cos(a0) * inner, y, z - Math.sin(a0) * inner],
          o0,
          o1,
          [x + Math.cos(a1) * inner, y, z - Math.sin(a1) * inner],
          hex,
          true,
        );
      else this.tri(x, y, z, o0[0]!, o0[1]!, o0[2]!, o1[0]!, o1[1]!, o1[2]!, hex, true);
    }
    return this;
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}

let shared: THREE.MeshBasicMaterial | null = null;
/** The one opaque material every baked Geo mesh uses. */
export function flatMaterial(): THREE.MeshBasicMaterial {
  shared ??= new THREE.MeshBasicMaterial({ vertexColors: true });
  return shared;
}

let fading: THREE.MeshBasicMaterial | null = null;
/**
 * `flatMaterial()` for a batch that carries a `fade` attribute (one opacity per vertex). It stays an opaque
 * material: nothing is blended or sorted and it costs no draw call. The fragment is written to the transparent
 * canvas with its alpha (premultiplied), and the page then shows the sky's own layers through it.
 */
export function fadeMaterial(): THREE.MeshBasicMaterial {
  if (fading) return fading;
  fading = new THREE.MeshBasicMaterial({ vertexColors: true });
  fading.onBeforeCompile = (sh) => {
    sh.vertexShader =
      'attribute float fade;\nvarying float vFade;\n' +
      sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvFade = fade;');
    sh.fragmentShader =
      'varying float vFade;\n' +
      sh.fragmentShader.replace(/\}\s*$/, '\tgl_FragColor = vec4(gl_FragColor.rgb * vFade, vFade);\n}');
  };
  fading.customProgramCacheKey = () => 'fade';
  return fading;
}

/** Build a mesh from a Geo in one line. */
export function meshOf(g: Geo, material: THREE.Material = flatMaterial()): THREE.Mesh {
  const m = new THREE.Mesh(g.build(), material);
  m.matrixAutoUpdate = false;
  return m;
}

/**
 * Kanagawa's key-line for things that move: the same solid, swollen along its vertex normals. Drawn with its
 * back faces only in the key-line colour behind the real mesh, it leaves a thin dark rim around the
 * silhouette, like the outline block of a woodcut, and it instances as cheaply as the mesh it wraps.
 */
export function inkHull(src: THREE.BufferGeometry, width: number): THREE.BufferGeometry {
  const pos = src.getAttribute('position').array as ArrayLike<number>;
  const n = pos.length / 3;
  const sums = new Map<string, [number, number, number]>();
  const keys: string[] = new Array<string>(n);
  for (let i = 0; i < n; i++)
    keys[i] = `${pos[i * 3]!.toFixed(4)},${pos[i * 3 + 1]!.toFixed(4)},${pos[i * 3 + 2]!.toFixed(4)}`;
  for (let t = 0; t + 2 < n; t += 3) {
    const a = t * 3,
      b = a + 3,
      c = a + 6;
    const ux = pos[b]! - pos[a]!,
      uy = pos[b + 1]! - pos[a + 1]!,
      uz = pos[b + 2]! - pos[a + 2]!;
    const vx = pos[c]! - pos[a]!,
      vy = pos[c + 1]! - pos[a + 1]!,
      vz = pos[c + 2]! - pos[a + 2]!;
    let nx = uy * vz - uz * vy,
      ny = uz * vx - ux * vz,
      nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l;
    ny /= l;
    nz /= l;
    for (let k = 0; k < 3; k++) {
      const key = keys[t + k]!;
      const s = sums.get(key);
      if (s) {
        s[0] += nx;
        s[1] += ny;
        s[2] += nz;
      } else sums.set(key, [nx, ny, nz]);
    }
  }
  const out = new Float32Array(pos.length);
  for (let i = 0; i < n; i++) {
    const s = sums.get(keys[i]!) ?? [0, 0, 0];
    const l = Math.hypot(s[0], s[1], s[2]) || 1;
    out[i * 3] = pos[i * 3]! + (s[0] / l) * width;
    out[i * 3 + 1] = pos[i * 3 + 1]! + (s[1] / l) * width;
    out[i * 3 + 2] = pos[i * 3 + 2]! + (s[2] / l) * width;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
  return g;
}
