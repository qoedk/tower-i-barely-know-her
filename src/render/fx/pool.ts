import * as THREE from 'three';
import { hexToLinear, type RGB } from '../color';
import { SOFT } from './shapes';
import { inkHull, type Geo } from '../geo';

const VERT = `
attribute vec4 iTint;
varying vec4 vC;
void main() {
  // A shadow shares the disc draw. Its centre has full opacity and its rim fades to zero.
  float a = iTint.a < 0.0 ? -iTint.a * max(0.0, 1.0 - dot(position.xz, position.xz)) : iTint.a;
  vC = vec4(color * iTint.rgb, a);
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
}`;
const FRAG = `
varying vec4 vC;
void main() {
  gl_FragColor = vC;
  #include <colorspace_fragment>
}`;

const cache = new Map<string, RGB>();
/** Linear RGB of a hex colour, cached: effects ask for the same few colours every frame. */
export function lin(hex: string): RGB {
  let c = cache.get(hex);
  if (!c) {
    c = hexToLinear(hex);
    cache.set(hex, c);
  }
  return c;
}

interface Sub {
  mesh: THREE.InstancedMesh;
  mat: Float32Array;
  tint: Float32Array;
  attr: THREE.InstancedBufferAttribute;
  n: number;
}

/**
 * Instanced drawing for many different small shapes: arrows, stones, cranes, sparks, ribbons, rings and status
 * glyphs. Each shape is one instanced mesh on a shared material, and a shape nobody asked for this frame costs
 * no draw call, so the whole of the effects layer is a handful of calls however busy the stage is.
 * Filled afresh every frame: begin(), put() for each thing on screen, end().
 */
export class ShapePool {
  readonly group = new THREE.Group();
  private subs: Sub[] = [];
  private material: THREE.ShaderMaterial;
  private hulls: { hull: THREE.InstancedMesh; of: THREE.InstancedMesh }[] = [];
  private inkMat: THREE.MeshBasicMaterial | null = null;

  constructor(
    shapes: Geo[],
    readonly capacity: number,
    soft: boolean,
    order = 0,
    /** Kanagawa: these shapes (projectiles and solid debris) get a key-line rim in this colour. */
    ink?: { colour: string; shapes: number[]; width: number },
  ) {
    this.material = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      vertexColors: true,
      side: THREE.DoubleSide,
      transparent: soft,
      depthWrite: !soft,
    });
    shapes.forEach((g, i) => {
      const geo = g.build();
      if (soft && i === SOFT.disc) {
        // Geo emits a triangle fan as separate triples. Share the centre and each rim vertex
        // so a crowd's shadows transform 33 vertices per disc instead of 96.
        const indices: number[] = [];
        for (let j = 0; j < g.count; j += 3) indices.push(0, j + 1, (j + 3) % g.count + 1);
        geo.setIndex(indices);
      }
      const tint = new Float32Array(capacity * 4);
      const attr = new THREE.InstancedBufferAttribute(tint, 4).setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute('iTint', attr);
      const mesh = new THREE.InstancedMesh(geo, this.material, capacity);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.count = 0;
      // Translucent shapes are drawn in the order they were listed: ground marks first, glows last.
      mesh.renderOrder = order + (soft ? i * 0.01 : 0);
      this.group.add(mesh);
      this.subs.push({ mesh, mat: mesh.instanceMatrix.array as Float32Array, tint, attr, n: 0 });
      if (ink?.shapes.includes(i)) {
        this.inkMat ??= new THREE.MeshBasicMaterial({ color: ink.colour, side: THREE.BackSide });
        const hull = new THREE.InstancedMesh(inkHull(geo, ink.width), this.inkMat, capacity);
        hull.instanceMatrix = mesh.instanceMatrix;
        hull.frustumCulled = false;
        hull.count = 0;
        this.group.add(hull);
        this.hulls.push({ hull, of: mesh });
      }
    });
  }

  begin(): void {
    for (const s of this.subs) s.n = 0;
  }

  /** Add one instance of `shape` with the given matrix, a linear RGB tint and an opacity. */
  put(shape: number, m: THREE.Matrix4, c: RGB, alpha = 1): void {
    const s = this.subs[shape]!,
      i = s.n;
    if (i >= this.capacity) return;
    s.mat.set(m.elements, i * 16);
    const j = i * 4;
    s.tint[j] = c[0];
    s.tint[j + 1] = c[1];
    s.tint[j + 2] = c[2];
    s.tint[j + 3] = alpha;
    s.n = i + 1;
  }

  /** Negative opacity selects radial falloff without another instance attribute or draw call. */
  shadow(m: THREE.Matrix4, c: RGB, opacity: number): void {
    this.put(SOFT.disc, m, c, -opacity);
  }

  end(): void {
    for (const s of this.subs) {
      s.mesh.count = s.n;
      // Only the instances in use are uploaded.
      s.mesh.instanceMatrix.clearUpdateRanges();
      s.attr.clearUpdateRanges();
      if (!s.n) continue;
      s.mesh.instanceMatrix.addUpdateRange(0, s.n * 16);
      s.attr.addUpdateRange(0, s.n * 4);
      s.mesh.instanceMatrix.needsUpdate = true;
      s.attr.needsUpdate = true;
    }
    for (const h of this.hulls) h.hull.count = h.of.count;
  }

  dispose(): void {
    for (const s of this.subs) s.mesh.geometry.dispose();
    for (const h of this.hulls) h.hull.geometry.dispose();
    this.inkMat?.dispose();
    this.material.dispose();
  }
}
