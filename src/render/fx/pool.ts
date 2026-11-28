import * as THREE from 'three';
import { hexToLinear, type RGB } from '../color';
import type { Geo } from '../geo';

const VERT = `
attribute float shape;
attribute float iShape;
attribute vec4 iTint;
varying vec4 vC;
void main() {
  // Every instance carries the whole shape set; the shapes it did not ask for collapse to a point.
  float on = 1.0 - step(0.5, abs(shape - iShape));
  vC = vec4(color * iTint.rgb, iTint.a);
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position * on, 1.0);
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

/**
 * One instanced draw call for many different small shapes. The shapes are merged into a single geometry and
 * each instance picks one by index, so arrows, stones, cranes, sparks, ribbons and status glyphs all share a
 * call. Filled afresh every frame: begin(), put() for each thing on screen, end().
 */
export class ShapePool {
  readonly mesh: THREE.InstancedMesh;
  private mat: Float32Array;
  private tint: Float32Array;
  private pick: Float32Array;
  private tintAttr: THREE.InstancedBufferAttribute;
  private pickAttr: THREE.InstancedBufferAttribute;
  private n = 0;

  constructor(shapes: Geo[], readonly capacity: number, soft: boolean) {
    const pos: number[] = [], col: number[] = [], idx: number[] = [];
    shapes.forEach((g, i) => {
      const raw = g.raw();
      for (const v of raw.pos) pos.push(v);
      for (const v of raw.col) col.push(v);
      for (let k = 0; k < g.count; k++) idx.push(i);
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setAttribute('shape', new THREE.Float32BufferAttribute(idx, 1));
    this.tint = new Float32Array(capacity * 4);
    this.pick = new Float32Array(capacity);
    this.tintAttr = new THREE.InstancedBufferAttribute(this.tint, 4).setUsage(THREE.DynamicDrawUsage);
    this.pickAttr = new THREE.InstancedBufferAttribute(this.pick, 1).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('iTint', this.tintAttr);
    geo.setAttribute('iShape', this.pickAttr);
    const material = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, vertexColors: true, side: THREE.DoubleSide,
      transparent: soft, depthWrite: !soft,
    });
    this.mesh = new THREE.InstancedMesh(geo, material, capacity);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mat = this.mesh.instanceMatrix.array as Float32Array;
  }

  begin(): void {
    this.n = 0;
  }

  get full(): boolean { return this.n >= this.capacity; }

  /** Add one instance of `shape` with the given matrix, a linear RGB tint and an opacity. */
  put(shape: number, m: THREE.Matrix4, c: RGB, alpha = 1): void {
    const i = this.n;
    if (i >= this.capacity) return;
    this.mat.set(m.elements, i * 16);
    const j = i * 4;
    this.tint[j] = c[0];
    this.tint[j + 1] = c[1];
    this.tint[j + 2] = c[2];
    this.tint[j + 3] = alpha;
    this.pick[i] = shape;
    this.n = i + 1;
  }

  end(): void {
    this.mesh.count = this.n;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.tintAttr.needsUpdate = true;
    this.pickAttr.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}
