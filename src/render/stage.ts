import * as THREE from 'three';
import { TOWERS } from '../data/towers';
import type { Palette, PowerChoice, Role, TowerId } from '../data/types';
import { ROLE_ORDER } from '../data/enemies';
import type { GameMap, Tile } from '../sim/map';
import type { Sim } from '../sim/sim';
import type { Enemy, SimEvent, Tower } from '../sim/types';
import { bossModel, type BossModel } from './bosses';
import { hexToLinear, mixHex, shiftHex, SIGNAL, type RGB } from './color';
import { buildRole, defaultSkin } from './enemies';
import { Geo, flatMaterial, meshOf } from './geo';
import { towerModel } from './towers';
import { worldArt } from './worlds';
import type { Animator, WorldArt } from './worlds/types';

export interface ViewSettings {
  theatre: 'full' | 'petals' | 'minimal';
  reducedMotion: boolean;
  quality: 'low' | 'medium' | 'high';
}

const PITCH = Math.atan(1 / Math.SQRT2);
const YAW = Math.PI / 4;
const UP_PER_Y = Math.cos(PITCH);
const QUALITY = { low: { dpr: 1, particles: 250 }, medium: { dpr: 1.5, particles: 600 }, high: { dpr: 2, particles: 1000 } };
const PETALS = ['#F7CAD0', '#FFE5D9', '#CDE7D8', '#DCEFF5'];

interface TowerView { group: THREE.Group; body: THREE.Mesh; float: THREE.Mesh | null; ring: THREE.Mesh | null; sigil: THREE.Mesh | null; lock: THREE.Mesh | null; key: string; h: number }
interface BossView { group: THREE.Group; model: BossModel; parts: Record<string, THREE.Mesh>; windup: number }
interface Tall { mesh: THREE.Mesh; x: number; z: number; y: number; h: number; w: number; faded: boolean; base: THREE.Material }
interface Ring { mesh: THREE.Mesh; t: number; life: number; r0: number; r1: number }

/** Draws one stage. It only reads the simulation; it never changes it (§18.2). */
export class StageView {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
  readonly pal: Palette;
  readonly art: WorldArt;
  private map: GameMap;
  private sky: HTMLDivElement;
  private right = new THREE.Vector3(1, 0, -1).normalize();
  private upV = new THREE.Vector3();
  private fwd = new THREE.Vector3();
  private centre = new THREE.Vector3();
  private halfW = 10;
  private halfH = 6;
  private zoom = 1;
  private panX = 0;
  private panY = 0;
  private punch = 0;
  private shake = 0;
  private time = 0;
  private towers = new Map<number, TowerView>();
  private bosses = new Map<number, BossView>();
  private roleMesh = new Map<Role, THREE.InstancedMesh>();
  private shadows: THREE.InstancedMesh;
  private bars: THREE.InstancedMesh;
  private shots: THREE.InstancedMesh;
  private parts: THREE.InstancedMesh;
  private stains: THREE.InstancedMesh;
  private tiles: THREE.InstancedMesh;
  private tall: Tall[] = [];
  private fadedMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.25, depthWrite: false });
  private ghostMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.6 });
  private rangeRing: THREE.Mesh;
  private ghost: THREE.Group | null = null;
  private ghostKey = '';
  private invalid: THREE.Mesh;
  private rings: Ring[] = [];
  private zoneMeshes = new Map<number, THREE.Mesh>();
  private championMesh: THREE.Mesh | null = null;
  private eggMeshes: THREE.Mesh[] = [];
  private monument!: THREE.Mesh;
  private leakFlash = 0;
  private water: THREE.ShaderMaterial | null = null;
  private dummy = new THREE.Object3D();
  private color = new THREE.Color();
  private tmp = new THREE.Vector3();
  private shotStart = new Map<number, number>();
  private maxParts: number;
  // Particle pool, struct of arrays: no allocation per frame.
  private pp: Float32Array;
  private pv: Float32Array;
  private pc: Float32Array;
  private pl: Float32Array;
  private pm: Float32Array;
  private ps: Float32Array;
  private pk: Uint8Array;
  private pHead = 0;
  private stainT = new Float32Array(60);
  private stainP = new Float32Array(60 * 4);
  private stainHead = 0;
  private hitsThisFrame = 0;
  private placing: TowerId | null = null;
  private petalsUntil = 0;
  private petalAt = { x: 0, z: 0 };
  private animator: Animator | null = null;
  private frameEvents: SimEvent[] = [];
  private grain: HTMLDivElement | null = null;
  private lineMat: THREE.LineBasicMaterial | null = null;
  selected = -1;
  hover: { x: number; z: number } | null = null;
  drawCalls = 0;

  constructor(readonly canvas: HTMLCanvasElement, readonly sim: Sim, public settings: ViewSettings) {
    this.map = sim.map;
    this.pal = sim.world.palette;
    this.art = worldArt(sim.world.id);
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: settings.quality !== 'low', alpha: true, powerPreference: 'high-performance' });
    this.renderer.setClearColor(0x000000, 0);
    this.sky = document.createElement('div');
    this.sky.className = 'sky';
    canvas.parentElement!.insertBefore(this.sky, canvas);
    this.buildSky();
    this.camera.position.set(Math.cos(PITCH) * Math.sin(YAW), Math.sin(PITCH), Math.cos(PITCH) * Math.cos(YAW)).multiplyScalar(80);
    this.camera.lookAt(0, 0, 0);
    this.camera.updateMatrixWorld();
    this.camera.getWorldDirection(this.fwd);
    this.upV.crossVectors(this.right, this.fwd).normalize();
    this.maxParts = QUALITY[settings.quality].particles;
    this.pp = new Float32Array(this.maxParts * 3);
    this.pv = new Float32Array(this.maxParts * 3);
    this.pc = new Float32Array(this.maxParts * 3);
    this.pl = new Float32Array(this.maxParts);
    this.pm = new Float32Array(this.maxParts);
    this.ps = new Float32Array(this.maxParts);
    this.pk = new Uint8Array(this.maxParts);

    if (this.art.outlined) this.lineMat = new THREE.LineBasicMaterial({ color: this.art.outlined });
    this.buildTerrain();
    this.buildScenery();
    const skins = this.art.skins ?? {};
    for (const role of ROLE_ORDER) {
      const m = new THREE.InstancedMesh(buildRole(role, skins[role] ?? defaultSkin(this.pal)).build(), flatMaterial(), 220);
      m.count = 0;
      m.frustumCulled = false;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.scene.add(m);
      this.roleMesh.set(role, m);
    }
    const inst = (geo: THREE.BufferGeometry, mat: THREE.Material, n: number): THREE.InstancedMesh => {
      const m = new THREE.InstancedMesh(geo, mat, n);
      m.count = 0;
      m.frustumCulled = false;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.scene.add(m);
      return m;
    };
    const white = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.shadows = inst(new THREE.CircleGeometry(0.22, 12).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: SIGNAL.ink, transparent: true, opacity: 0.16, depthWrite: false }), 260);
    this.bars = inst(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false }), 440);
    this.bars.renderOrder = 5;
    this.shots = inst(new THREE.BoxGeometry(0.06, 0.06, 0.34), white, 320);
    this.parts = inst(new THREE.TetrahedronGeometry(0.07), white, this.maxParts);
    this.stains = inst(new THREE.CircleGeometry(0.42, 14).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false }), 60);
    this.stains.count = 60;
    this.dummy.scale.setScalar(0);
    this.dummy.updateMatrix();
    for (let i = 0; i < 60; i++) this.stains.setMatrixAt(i, this.dummy.matrix);
    this.dummy.scale.setScalar(1);
    this.tiles = inst(new THREE.PlaneGeometry(0.92, 0.92).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.2, depthWrite: false }), 420);
    this.rangeRing = new THREE.Mesh(
      new THREE.RingGeometry(0.97, 1, 64).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: SIGNAL.ink, transparent: true, opacity: 0.35, depthTest: false }),
    );
    this.rangeRing.visible = false;
    this.rangeRing.renderOrder = 4;
    this.scene.add(this.rangeRing);
    this.invalid = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.92).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: hatch(), transparent: true, depthTest: false }));
    this.invalid.visible = false;
    this.invalid.renderOrder = 4;
    this.scene.add(this.invalid);
    this.buildEggs();
    if (this.art.animate) {
      const group = new THREE.Group();
      this.scene.add(group);
      this.animator = this.art.animate({
        group, pal: this.pal, map: this.map, sim, groundY: (x, z) => this.groundY(x, z),
        eggSpot: (i) => sim.world.eggs[i]!.spots[sim.eggSpot[i]!]!, reducedMotion: settings.reducedMotion,
      });
    }
    if (this.art.grain) {
      this.grain = document.createElement('div');
      this.grain.className = 'grain';
      this.grain.style.backgroundImage = `url(${this.art.grain})`;
      canvas.parentElement!.insertBefore(this.grain, canvas.nextSibling);
    }
    this.resize();
  }

  // ───────────────────────────── construction ─────────────────────────────

  private buildSky(): void {
    const s = this.pal.sky;
    this.sky.style.background = `linear-gradient(${s.join(',')})`;
    for (const shape of this.art.skyShapes ?? []) {
      const d = document.createElement('div');
      d.className = 'sky-shape';
      d.style.cssText = `position:absolute;${shape.css}`;
      if (shape.drift && !this.settings.reducedMotion) d.style.animation = `sky-drift ${shape.drift}s ease-in-out infinite alternate`;
      this.sky.appendChild(d);
    }
  }

  private tileTop(t: Tile): string {
    const p = this.pal;
    const base = t.type === 'PATH' || t.type === 'ENTRANCE' || t.type === 'MONUMENT' ? p.path : t.type === 'HIGH' ? p.high : t.type === 'BLOCKED' ? p.cliff : t.type === 'WATER' ? p.waterDeep : p.ground;
    // A faint checker makes the build grid readable without lines.
    return (t.type === 'BUILD' || t.type === 'HIGH') && (t.x + t.z) % 2 === 0 ? shiftHex(base, -0.022) : base;
  }

  private buildTerrain(): void {
    const g = new Geo();
    const m = this.map;
    const bottom = -2.6;
    g.fadeBelow = -0.4;
    g.fadeDepth = 2.2;
    g.fadeTo = hexToLinear(this.pal.sky[this.pal.sky.length - 1]!);
    const waterTiles: Tile[] = [];
    for (const t of m.tiles) {
      if (t.type === 'VOID') continue;
      const y = t.type === 'BLOCKED' ? t.y + 0.35 : t.type === 'WATER' ? t.y - 0.12 : t.y;
      const top = this.tileTop(t);
      const x0 = t.x - 0.5, x1 = t.x + 0.5, z0 = t.z - 0.5, z1 = t.z + 0.5;
      g.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], top);
      const side = t.type === 'WATER' ? this.pal.waterDeep : this.pal.cliff;
      const hx = this.heightAt(t.x + 1, t.z, bottom), hz = this.heightAt(t.x, t.z + 1, bottom);
      // Only the two faces the fixed camera can see are ever drawn.
      if (hx < y) g.quad([x1, hx, z1], [x1, hx, z0], [x1, y, z0], [x1, y, z1], side);
      if (hz < y) g.quad([x0, hz, z1], [x1, hz, z1], [x1, y, z1], [x0, y, z1], side);
      if (t.type === 'WATER') waterTiles.push(t);
    }
    // Steps where the path climbs.
    for (const r of m.groundRoutes)
      for (let i = 1; i < r.points.length; i++) {
        const a = r.points[i - 1]!, b = r.points[i]!;
        if (a.y === b.y) continue;
        const lo = a.y < b.y ? a : b, hi = a.y < b.y ? b : a, rise = hi.y - lo.y;
        const dx = hi.x - lo.x, dz = hi.z - lo.z;
        for (let s = 0; s < 3; s++)
          g.box(lo.x + dx * (1 / 12 + s / 6), lo.y, lo.z + dz * (1 / 12 + s / 6), dx ? 1 / 6 : 0.9, (rise * (s + 1)) / 4, dz ? 1 / 6 : 0.9, this.pal.path);
      }
    const mesh = meshOf(g);
    this.scene.add(mesh);
    this.outline(mesh);
    if (waterTiles.length) {
      const wg = new Geo();
      for (const t of waterTiles) wg.quad([t.x - 0.5, t.y - 0.1, t.z + 0.5], [t.x + 0.5, t.y - 0.1, t.z + 0.5], [t.x + 0.5, t.y - 0.1, t.z - 0.5], [t.x - 0.5, t.y - 0.1, t.z - 0.5], this.pal.water, true);
      this.water = new THREE.ShaderMaterial({
        uniforms: { t: { value: 0 }, a: { value: new THREE.Color(this.pal.water) }, b: { value: new THREE.Color(shiftHex(this.pal.water, 0.06)) } },
        vertexShader: 'varying vec3 w; void main(){ w = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
        fragmentShader:
          'uniform float t; uniform vec3 a; uniform vec3 b; varying vec3 w; void main(){ float s = fract((w.x - w.z) * 0.45 + sin(w.x * 0.7 + w.z * 0.5) * 0.15 + t * 0.03);' +
          ' float band = smoothstep(0.46, 0.5, s) - smoothstep(0.96, 1.0, s); float hi = step(0.985, fract((w.x + w.z) * 0.31 + t * 0.011)) * step(0.5, fract(w.x * 1.7 - w.z * 0.6));' +
          ' vec3 c = mix(a, b, band); c = mix(c, vec3(1.0), hi * 0.6); gl_FragColor = vec4(c, 1.0);\n#include <colorspace_fragment>\n}',
      });
      this.scene.add(new THREE.Mesh(wg.build(), this.water));
    }
  }

  /** Kanagawa's key-lines: dark lines along every hard edge of a static mesh. */
  private outline(mesh: THREE.Mesh, parent: THREE.Object3D = this.scene): void {
    if (!this.lineMat) return;
    const lines = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, 28), this.lineMat);
    lines.matrixAutoUpdate = mesh.matrixAutoUpdate;
    parent.add(lines);
  }

  private heightAt(x: number, z: number, fallback: number): number {
    const t = this.map.tile(x, z);
    if (!t || t.type === 'VOID') return fallback;
    return t.type === 'BLOCKED' ? t.y + 0.35 : t.type === 'WATER' ? t.y - 0.12 : t.y;
  }

  /** Ground height under a world point (nearest tile). */
  groundY(x: number, z: number): number {
    return this.map.tile(Math.round(x), Math.round(z))?.y ?? 0;
  }

  private addTall(g: Geo, x: number, z: number, y: number): THREE.Mesh {
    const mesh = meshOf(g);
    const bb = mesh.geometry.boundingBox!;
    this.scene.add(mesh);
    this.outline(mesh);
    const h = bb.max.y - y;
    if (h > 1.5) this.tall.push({ mesh, x, z, y, h, w: Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z), faded: false, base: mesh.material as THREE.Material });
    return mesh;
  }

  private buildScenery(): void {
    for (const it of this.map.def.scenery) {
      const g = new Geo();
      const y = this.groundY(it.x, it.z);
      const fn = this.art.scenery[it.type];
      if (fn) fn(g, it, y, this.pal);
      else g.box(it.x, y, it.z, 0.6 * it.scale, 0.6 * it.scale, 0.6 * it.scale, this.pal.cliff);
      if (g.count) this.addTall(g, it.x, it.z, y);
    }
    const mon = this.map.monument;
    const g = new Geo();
    g.at(mon.x, mon.y, mon.z);
    this.art.monument(g, this.pal);
    this.monument = this.addTall(g, mon.x, mon.z, mon.y);
  }

  private buildEggs(): void {
    this.sim.world.eggs.forEach((egg, i) => {
      const spot = egg.spots[this.sim.eggSpot[i]!]!;
      const g = new Geo();
      g.at(spot.x, spot.y, spot.z);
      const fn = this.art.eggs?.[egg.id];
      if (fn) fn(g, this.pal);
      else g.sphere(0, 0.1, 0, 0.1, this.pal.accent, 6);
      const mesh = meshOf(g);
      this.scene.add(mesh);
      this.eggMeshes.push(mesh);
    });
  }

  // ───────────────────────────── camera ─────────────────────────────

  /** Fit the whole island with a margin, leaving room for the HUD bars. */
  resize(): void {
    const w = this.canvas.clientWidth || window.innerWidth, h = this.canvas.clientHeight || window.innerHeight;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, QUALITY[this.settings.quality].dpr));
    this.renderer.setSize(w, h, false);
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    const acc = (x: number, y: number, z: number) => {
      this.tmp.set(x, y, z);
      const sx = this.tmp.dot(this.right), sy = this.tmp.dot(this.upV);
      minX = Math.min(minX, sx); maxX = Math.max(maxX, sx); minY = Math.min(minY, sy); maxY = Math.max(maxY, sy);
    };
    for (const t of this.map.tiles) {
      if (t.type === 'VOID') continue;
      acc(t.x - 0.5, t.y, t.z - 0.5); acc(t.x + 0.5, t.y, t.z - 0.5); acc(t.x - 0.5, t.y, t.z + 0.5); acc(t.x + 0.5, -0.8, t.z + 0.5);
    }
    acc(this.map.monument.x, this.map.monument.y + 3.6, this.map.monument.z);
    const padTop = Math.min(84, h * 0.14), padBottom = Math.min(104, h * 0.2);
    const usableH = Math.max(120, h - padTop - padBottom), usableW = w * 0.94;
    const ww = (maxX - minX) * 1.06, wh = (maxY - minY) * 1.06;
    const unit = Math.min(usableW / ww, usableH / wh); // pixels per world unit
    this.halfW = w / unit / 2;
    this.halfH = h / unit / 2;
    const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2 + (padBottom - padTop) / unit / 2 * -1;
    this.centre.copy(this.right).multiplyScalar(cx).addScaledVector(this.upV, cy);
    this.applyCamera();
  }

  private applyCamera(): void {
    const z = this.zoom * (1 + this.punch);
    const hw = this.halfW / z, hh = this.halfH / z;
    this.panX = Math.max(-this.halfW, Math.min(this.halfW, this.panX));
    this.panY = Math.max(-this.halfH, Math.min(this.halfH, this.panY));
    const sx = this.settings.reducedMotion ? 0 : Math.sin(this.time * 61) * this.shake, sy = this.settings.reducedMotion ? 0 : Math.cos(this.time * 53) * this.shake;
    this.camera.left = -hw; this.camera.right = hw; this.camera.top = hh; this.camera.bottom = -hh;
    this.tmp.copy(this.centre).addScaledVector(this.right, this.panX + sx).addScaledVector(this.upV, this.panY + sy);
    this.camera.position.copy(this.tmp).addScaledVector(this.fwd, -80);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
  }

  /** True when the view is zoomed in past the default fit. */
  get zoomed(): boolean {
    return this.zoom > 1.001;
  }

  zoomBy(f: number): void {
    this.zoom = Math.max(1, Math.min(3.2, this.zoom * f));
    if (this.zoom === 1) this.panX = this.panY = 0;
    this.applyCamera();
  }

  panBy(dxPx: number, dyPx: number): void {
    const unit = (this.canvas.clientWidth / (this.halfW * 2)) * this.zoom;
    this.panX -= dxPx / unit;
    this.panY += dyPx / unit;
    this.applyCamera();
  }

  /** CSS pixel position of a world point, for DOM overlays. */
  toScreen(x: number, y: number, z: number): { x: number; y: number } {
    this.tmp.set(x, y, z).project(this.camera);
    return { x: (this.tmp.x * 0.5 + 0.5) * this.canvas.clientWidth, y: (-this.tmp.y * 0.5 + 0.5) * this.canvas.clientHeight };
  }

  /** The tile under a pointer, testing elevation planes from the top down. */
  pickTile(clientX: number, clientY: number): { x: number; z: number } | null {
    const rect = this.canvas.getBoundingClientRect();
    const nx = ((clientX - rect.left) / rect.width) * 2 - 1, ny = -(((clientY - rect.top) / rect.height) * 2 - 1);
    const o = this.tmp.set(nx, ny, -1).unproject(this.camera);
    const ox = o.x, oy = o.y, oz = o.z;
    for (let level = 8; level >= 0; level--) {
      const y = level * 0.5, k = (y - oy) / this.fwd.y;
      const x = Math.round(ox + this.fwd.x * k), z = Math.round(oz + this.fwd.z * k);
      const t = this.map.tile(x, z);
      if (t && t.type !== 'VOID' && t.y === y) return { x, z };
    }
    return null;
  }

  /** Index of a visible easter egg within a few pixels of the pointer, or -1. */
  pickEgg(clientX: number, clientY: number): number {
    const rect = this.canvas.getBoundingClientRect();
    for (let i = 0; i < this.eggMeshes.length; i++) {
      if (this.sim.eggsFound[i] || !this.eggMeshes[i]!.visible) continue;
      const s = this.sim.world.eggs[i]!.spots[this.sim.eggSpot[i]!]!;
      const p = this.toScreen(s.x, s.y + 0.12, s.z);
      if (Math.hypot(p.x - (clientX - rect.left), p.y - (clientY - rect.top)) < Math.max(18, 14 * this.zoom)) return i;
    }
    return -1;
  }

  /** Screen position of an egg (tests and the Treasure Nose shimmer). */
  eggScreen(i: number): { x: number; y: number; visible: boolean } {
    const s = this.sim.world.eggs[i]!.spots[this.sim.eggSpot[i]!]!;
    return { ...this.toScreen(s.x, s.y + 0.12, s.z), visible: this.eggMeshes[i]!.visible };
  }

  // ───────────────────────────── placement aids ─────────────────────────────

  /** Show or hide the placement ghost and buildable-tile tint. */
  setPlacing(id: TowerId | null): void {
    this.placing = id;
    let n = 0;
    if (id) {
      const fp = TOWERS[id].footprint;
      for (const t of this.map.tiles) {
        if ((t.type !== 'BUILD' && t.type !== 'HIGH') || this.sim.towerAt(t.x, t.z) >= 0 || n >= 420) continue;
        if (fp === 2 && !(this.sim.canPlace(id, t.x, t.z) || this.sim.canPlace(id, t.x - 1, t.z) || this.sim.canPlace(id, t.x, t.z - 1) || this.sim.canPlace(id, t.x - 1, t.z - 1))) continue;
        this.dummy.position.set(t.x, t.y + 0.015, t.z);
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.scale.setScalar(1);
        this.dummy.updateMatrix();
        this.tiles.setMatrixAt(n++, this.dummy.matrix);
      }
    }
    this.tiles.count = n;
    this.tiles.instanceMatrix.needsUpdate = true;
    if (!id && this.ghost) {
      this.scene.remove(this.ghost);
      this.ghost = null;
      this.ghostKey = '';
    }
    this.invalid.visible = false;
  }

  private makeTowerGroup(id: TowerId, tier: number, power: PowerChoice | null, mat?: THREE.Material): { group: THREE.Group; body: THREE.Mesh; float: THREE.Mesh | null; h: number } {
    const body = new Geo(), float = new Geo();
    towerModel(id)({ body, float, tier, power, pal: this.pal });
    const group = new THREE.Group();
    const bm = meshOf(body, mat);
    group.add(bm);
    if (!mat) this.outline(bm, group);
    let fm: THREE.Mesh | null = null;
    if (float.count) {
      fm = new THREE.Mesh(float.build(), mat ?? flatMaterial());
      group.add(fm);
    }
    return { group, body: bm, float: fm, h: bm.geometry.boundingBox!.max.y };
  }

  private updateAids(): void {
    const sim = this.sim;
    let ringAt: { x: number; y: number; z: number; r: number } | null = null;
    if (this.placing && this.hover) {
      const def = TOWERS[this.placing], off = (def.footprint - 1) / 2;
      const { x, z } = this.hover;
      const ok = sim.canPlace(this.placing, x, z);
      const y = this.groundY(x, z);
      if (this.ghostKey !== this.placing) {
        if (this.ghost) this.scene.remove(this.ghost);
        this.ghost = this.makeTowerGroup(this.placing, 0, null, this.ghostMat).group;
        this.scene.add(this.ghost);
        this.ghostKey = this.placing;
      }
      this.ghost!.visible = ok;
      this.ghost!.position.set(x + off, y, z + off);
      this.invalid.visible = !ok;
      this.invalid.position.set(x + off, y + 0.03, z + off);
      this.invalid.scale.setScalar(def.footprint);
      if (ok) {
        const high = this.map.tile(x, z)?.type === 'HIGH';
        ringAt = { x: x + off, y, z: z + off, r: (def.base.range ?? def.base.aura ?? 0) * (high ? 1.15 : 1) * (1 + sim.boost('keenSight')) };
      }
    } else if (this.selected >= 0) {
      const t = sim.tower(this.selected);
      if (t) ringAt = { x: t.cx, y: this.groundY(t.x, t.z), z: t.cz, r: sim.towerRange(t, t.stats.range ?? t.stats.aura ?? 0) };
    }
    this.rangeRing.visible = !!ringAt && ringAt.r > 0;
    if (ringAt) {
      this.rangeRing.position.set(ringAt.x, ringAt.y + 0.05, ringAt.z);
      this.rangeRing.scale.setScalar(ringAt.r);
    }
    // Occlusion fade: tall things in front of the hovered tile go translucent while hovering or placing.
    const h = this.hover;
    const hs = h ? this.toScreen(h.x, this.groundY(h.x, h.z), h.z) : null;
    const px = this.canvas.clientWidth / (this.camera.right - this.camera.left);
    for (const o of this.tall) {
      let fade = false;
      if (h && hs && o.x + o.z > h.x + h.z + 0.5) {
        const b = this.toScreen(o.x, o.y, o.z);
        fade = Math.abs(hs.x - b.x) < (o.w * 0.75 + 0.5) * px && hs.y < b.y + 0.3 * px && hs.y > b.y - (o.h * UP_PER_Y + 0.6) * px;
      }
      if (fade !== o.faded) {
        o.faded = fade;
        o.mesh.material = fade ? this.fadedMat : o.base;
      }
    }
  }

  // ───────────────────────────── effects ─────────────────────────────

  private spawnPart(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, size: number, c: RGB, kind = 0): void {
    const i = this.pHead;
    this.pHead = (this.pHead + 1) % this.maxParts;
    this.pp.set([x, y, z], i * 3);
    this.pv.set([vx, vy, vz], i * 3);
    this.pc.set(c, i * 3);
    this.pl[i] = life;
    this.pm[i] = life;
    this.ps[i] = size;
    this.pk[i] = kind;
  }

  private burst(x: number, y: number, z: number, n: number, hex: string, speed: number, life: number, size: number, kind = 0, up = 1): void {
    const c = hexToLinear(hex);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = speed * (0.4 + Math.random() * 0.8);
      this.spawnPart(x, y, z, Math.cos(a) * s, (0.6 + Math.random()) * speed * up, Math.sin(a) * s, life * (0.7 + Math.random() * 0.6), size * (0.7 + Math.random() * 0.6), c, kind);
    }
  }

  private ring(x: number, y: number, z: number, r0: number, r1: number, life: number, hex: string, opacity = 0.5): void {
    let r = this.rings.find((q) => q.t >= q.life);
    if (!r) {
      if (this.rings.length >= 24) return;
      const mesh = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }));
      this.scene.add(mesh);
      r = { mesh, t: 0, life: 0, r0: 0, r1: 0 };
      this.rings.push(r);
    }
    r.t = 0; r.life = life; r.r0 = r0; r.r1 = r1;
    r.mesh.position.set(x, y + 0.06, z);
    (r.mesh.material as THREE.MeshBasicMaterial).color.set(hex);
    (r.mesh.material as THREE.MeshBasicMaterial).opacity = opacity;
    r.mesh.userData.o = opacity;
    r.mesh.visible = true;
  }

  private stain(x: number, y: number, z: number, size: number): void {
    if (this.settings.theatre === 'minimal') return;
    const i = this.stainHead;
    this.stainHead = (this.stainHead + 1) % 60;
    this.stainT[i] = 8;
    this.stainP.set([x, y + 0.02, z, size], i * 4);
  }

  private get blood(): string {
    return this.settings.theatre === 'full' ? SIGNAL.vermilion : PETALS[Math.floor(Math.random() * PETALS.length)]!;
  }

  /** React to what the simulation reported this frame. */
  handle(events: SimEvent[]): void {
    this.frameEvents = this.frameEvents.length ? this.frameEvents.concat(events) : events;
    const minimal = this.settings.theatre === 'minimal';
    for (const e of events) {
      const y = this.groundY(e.x, e.z);
      switch (e.type) {
        case 'hit':
          if (!minimal && this.hitsThisFrame++ < 6) this.burst(e.x, y + 0.4, e.z, 2, this.blood, 1.6, 0.35, 0.5);
          break;
        case 'enemyDied': {
          const big = e.s === 'brute';
          this.burst(e.x, y + 0.3, e.z, big ? 9 : 5, this.pal.enemy, 2.2, 0.6, big ? 1.6 : 1, 1);
          if (!minimal) this.burst(e.x, y + 0.4, e.z, 6 + Math.floor(Math.random() * 8), this.blood, 2.6, 0.7, 1, 2);
          this.stain(e.x, y, e.z, big ? 1.5 : 0.8);
          if (big) this.shake = Math.max(this.shake, 0.02);
          break;
        }
        case 'bossDied':
          this.burst(e.x, y + 1, e.z, 40, this.pal.enemy, 4, 1.6, 2.4, 1);
          if (!minimal) this.burst(e.x, y + 1, e.z, 30, this.blood, 4, 1.4, 1.4, 2);
          this.stain(e.x, y, e.z, 3.4);
          this.petalsUntil = this.time + 5;
          this.petalAt = { x: e.x, z: e.z };
          this.shake = Math.max(this.shake, 0.035);
          break;
        case 'bossEnter':
          if (!this.settings.reducedMotion) this.punch = e.v ? 0.06 : 0.02;
          this.sky.classList.toggle('dark', !!e.v);
          break;
        case 'leak':
          this.leakFlash = 0.5;
          this.ring(this.map.monument.x, this.map.monument.y, this.map.monument.z, 0.4, 1.6, 0.6, SIGNAL.vermilion, 0.6);
          break;
        case 'towerPlaced':
          this.ring(e.x, y, e.z, 0.2, 0.8, 0.35, this.pal.cliff, 0.5);
          break;
        case 'towerUpgraded':
        case 'powerChosen':
          this.burst(e.x, y + 1, e.z, 10, e.type === 'powerChosen' ? (e.s === 'active' ? SIGNAL.gold : SIGNAL.starlight) : this.pal.accent, 1.4, 0.8, 0.7);
          break;
        case 'fire':
          if (e.s === 'frost') this.ring(e.x, y, e.z, 0.3, e.x2, 0.5, '#A9D6E5', e.v ? 0.8 : 0.4);
          break;
        case 'coins':
          if (e.x || e.z) this.burst(e.x, y + 0.6, e.z, 1, SIGNAL.gold, 0.3, 0.9, 0.7, 0, 3);
          break;
        case 'egg':
          this.burst(e.x, y + 0.4, e.z, 14, SIGNAL.starlight, 1.2, 1, 0.6);
          break;
        case 'spell':
          this.ring(e.x, y, e.z, 0.3, e.s === 'gust' ? 2.5 : e.s === 'fallingStar' ? 1.8 : 9, 0.6, SIGNAL.starlight, 0.7);
          break;
        case 'fx':
          this.fx(e, y);
          break;
      }
    }
  }

  private fx(e: SimEvent, y: number): void {
    switch (e.s) {
      case 'stoneImpact':
        this.ring(e.x, y, e.z, 0.2, e.v, 0.4, this.pal.cliff, 0.6);
        this.burst(e.x, y + 0.1, e.z, 8, this.pal.cliff, 2, 0.5, 1, 1);
        this.shake = Math.max(this.shake, 0.012);
        break;
      case 'fragment': this.burst(e.x, y + 0.1, e.z, 3, this.pal.cliff, 1.4, 0.4, 0.8, 1); break;
      case 'arrowstormHit': this.burst(e.x, y + 0.1, e.z, 1, this.pal.cliff, 0.6, 0.3, 0.6); break;
      case 'arrowstorm': this.ring(e.x, y, e.z, e.v * 0.9, e.v, 6, SIGNAL.gold, 0.5); break;
      case 'absoluteZero': this.ring(e.x, y, e.z, 0.5, 30, 1.2, '#DCEFF5', 0.8); break;
      case 'mountainfall': this.shake = 0.03; break;
      case 'hexBurst': this.ring(e.x, y, e.z, 0.1, 1, 0.4, '#7B5EA7', 0.7); break;
      case 'championHit': this.ring(e.x, y, e.z, 0.1, 1.2, 0.3, this.pal.accent, 0.6); break;
      case 'swept': this.burst(e.x, y + 0.2, e.z, 8, this.pal.water, 2, 0.6, 0.9); break;
      case 'chain':
      case 'zap': {
        // A bolt drawn as a short-lived jagged line of bright shards from (x, z) to (x2, z2).
        const c = hexToLinear('#CFE4FF');
        const y2 = this.groundY(e.x2, e.z2), n = Math.max(3, Math.ceil(Math.hypot(e.x2 - e.x, e.z2 - e.z) * 3));
        for (let i = 0; i <= n; i++) {
          const f = i / n, j = i === 0 || i === n ? 0 : 0.16;
          this.spawnPart(e.x + (e.x2 - e.x) * f + (Math.random() - 0.5) * j, y + 0.9 + (y2 - y) * f + (Math.random() - 0.5) * j, e.z + (e.z2 - e.z) * f + (Math.random() - 0.5) * j, 0, 0, 0, 0.16, 0.75, c, 3);
        }
        break;
      }
      case 'parry': this.burst(e.x, y + 0.6, e.z, 3, '#DFE3E6', 2, 0.3, 0.6); break;
      default: if (e.x2 > 0) this.ring(e.x, y, e.z, 0.2, e.x2, 0.5, this.pal.accent, 0.5);
    }
  }

  // ───────────────────────────── per-frame sync ─────────────────────────────

  private syncTowers(): void {
    const sim = this.sim;
    const seen = new Set<number>();
    for (const t of sim.towers) {
      seen.add(t.id);
      const key = `${t.def}:${t.tier}:${t.power ?? ''}`;
      let v = this.towers.get(t.id);
      if (!v || v.key !== key) {
        if (v) this.dropTower(t.id, v);
        v = this.makeTowerView(t, key);
        this.towers.set(t.id, v);
      }
      if (v.float) {
        v.float.position.y = this.settings.reducedMotion ? 0 : Math.sin(this.time * 1.3 + t.id) * 0.04;
        v.float.rotation.y = this.time * 0.5 + t.id;
      }
      if (v.ring) {
        const f = t.powerMax > 0 ? 1 - t.powerCd / t.powerMax : 1;
        v.ring.geometry.setDrawRange(0, Math.floor(f * 48) * 6);
        if (!this.settings.reducedMotion && Math.random() < 0.03) this.spawnPart(t.cx + (Math.random() - 0.5) * 0.6, v.group.position.y + v.h + 0.2, t.cz + (Math.random() - 0.5) * 0.6, 0, -0.25, 0, 1.8, 0.4, hexToLinear(SIGNAL.gold), 3);
      }
      if (v.sigil) v.sigil.rotation.y = this.time * 0.25;
      const disabled = sim.tick < t.disabledUntil;
      if (v.lock) v.lock.visible = disabled;
      else if (disabled) {
        v.lock = new THREE.Mesh(new THREE.BoxGeometry(0.9, v.h + 0.2, 0.9), new THREE.MeshBasicMaterial({ color: t.disabledKind === 'frozen' ? 0xdceff5 : 0xe6c388, transparent: true, opacity: 0.45, depthWrite: false }));
        v.lock.position.y = (v.h + 0.2) / 2;
        v.group.add(v.lock);
      }
    }
    for (const [id, v] of this.towers) if (!seen.has(id)) { this.dropTower(id, v); this.towers.delete(id); }
  }

  private makeTowerView(t: Tower, key: string): TowerView {
    const { group, body, float, h } = this.makeTowerGroup(t.def, t.tier, t.power);
    const y = this.groundY(t.x, t.z);
    group.position.set(t.cx, y, t.cz);
    const fp = TOWERS[t.def].footprint;
    let ring: THREE.Mesh | null = null, sigil: THREE.Mesh | null = null;
    if (t.power === 'active') {
      // The gold ring fills clockwise as the cooldown recharges: draw range grows with it.
      const geo = new THREE.RingGeometry(0.5 * fp + 0.02, 0.5 * fp + 0.1, 48, 1, Math.PI / 2, -Math.PI * 2).rotateX(-Math.PI / 2);
      ring = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: SIGNAL.gold, side: THREE.DoubleSide }));
      ring.position.y = 0.03;
      group.add(ring);
    } else if (t.power === 'alwaysOn') {
      const g = new Geo();
      g.disc(0, 0, 0, 0.5 * fp + 0.12, SIGNAL.starlight, 6, 0.5 * fp + 0.04);
      for (let i = 0; i < 3; i++) g.push().rotY((i * Math.PI * 2) / 3).box(0.5 * fp + 0.08, 0, 0, 0.12, 0.01, 0.12, SIGNAL.starlight).pop();
      sigil = new THREE.Mesh(g.build(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.85 }));
      sigil.position.y = 0.03;
      group.add(sigil);
      const halo = new THREE.Mesh(new THREE.SphereGeometry(0.5 * fp + 0.25, 14, 10), new THREE.MeshBasicMaterial({ color: SIGNAL.starlight, transparent: true, opacity: 0.14, depthWrite: false }));
      halo.position.y = h * 0.6;
      halo.scale.y = 1.4;
      group.add(halo);
    }
    this.scene.add(group);
    if (h > 1.5) this.tall.push({ mesh: body, x: t.cx, z: t.cz, y, h, w: fp, faded: false, base: body.material as THREE.Material });
    return { group, body, float, ring, sigil, lock: null, key, h };
  }

  private dropTower(_id: number, v: TowerView): void {
    this.scene.remove(v.group);
    this.tall = this.tall.filter((o) => o.mesh !== v.body);
    v.group.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
  }

  private syncEnemies(): void {
    const sim = this.sim, d = this.dummy;
    const counts = new Map<Role, number>();
    let nShadow = 0, nBar = 0;
    const seenBoss = new Set<number>();
    const barRight = this.right, px = (this.camera.right - this.camera.left) / this.canvas.clientWidth;
    const pos = { x: 0, y: 0, z: 0 };
    const bar = (e: Enemy, top: number, width: number) => {
      if (e.hp >= e.maxHp || nBar >= 438) return;
      const f = Math.max(0, e.hp / e.maxHp), hgt = 3.5 * px;
      d.rotation.copy(this.camera.rotation);
      d.position.set(e.x, e.y + top, e.z);
      d.scale.set(width, hgt, 1);
      d.updateMatrix();
      this.bars.setMatrixAt(nBar, d.matrix);
      this.bars.setColorAt(nBar++, this.color.set(SIGNAL.ink));
      d.position.addScaledVector(barRight, (-width * (1 - f)) / 2).addScaledVector(this.fwd, -0.01);
      d.scale.set(width * f, hgt, 1);
      d.updateMatrix();
      this.bars.setMatrixAt(nBar, d.matrix);
      this.bars.setColorAt(nBar++, this.color.set(SIGNAL.vermilion));
    };
    for (const e of sim.enemies) {
      if (e.dead) continue;
      sim.map.posAt(e.route, e.dist + 0.08, pos);
      const ang = Math.atan2(pos.x - e.x, pos.z - e.z);
      const frozen = sim.tick < e.frozenUntil;
      const walk = frozen ? 0 : e.dist * Math.PI * 2;
      if (e.boss) {
        seenBoss.add(e.id);
        let b = this.bosses.get(e.id);
        if (!b) {
          const model = bossModel(e.boss.id, this.pal, e.kind === 'boss');
          const group = new THREE.Group();
          const parts: Record<string, THREE.Mesh> = {};
          for (const [name, p] of Object.entries(model.parts)) {
            const m = new THREE.Mesh(p.geo.build(), flatMaterial());
            m.position.set(p.x, p.y, p.z);
            group.add(m);
            parts[name] = m;
          }
          this.scene.add(group);
          b = { group, model, parts, windup: 0 };
          this.bosses.set(e.id, b);
        }
        const winding = e.abilities.some((a) => a.windupUntil > sim.tick) ? 1 : 0;
        b.windup += (winding - b.windup) * 0.15;
        b.group.position.set(e.x, e.y + (this.settings.reducedMotion ? 0 : Math.abs(Math.sin(walk * 0.5)) * 0.05), e.z);
        b.group.rotation.y = ang;
        b.model.pose?.(b.parts, (this.time * 0.5) % 1, b.windup);
      } else {
        const role = e.kind as Role, mesh = this.roleMesh.get(role)!;
        const i = counts.get(role) ?? 0;
        if (i < 220) {
          const bob = this.settings.reducedMotion ? 0 : e.flying ? Math.sin(this.time * 3 + e.id) * 0.08 : Math.abs(Math.sin(walk)) * (role === 'brute' ? 0.04 : 0.06);
          d.position.set(e.x, e.y + bob, e.z);
          d.rotation.set(0, ang, e.flying || frozen ? 0 : Math.sin(walk) * 0.08);
          d.scale.setScalar(1);
          d.updateMatrix();
          mesh.setMatrixAt(i, d.matrix);
          mesh.setColorAt(i, frozen ? this.color.setRGB(0.75, 0.92, 1.25) : sim.tick < e.burnUntil ? this.color.setRGB(1.25, 0.85, 0.7) : sim.tick < e.soakedUntil ? this.color.setRGB(0.8, 0.9, 1.1) : this.color.setRGB(1, 1, 1));
          counts.set(role, i + 1);
        }
        bar(e, role === 'brute' ? 1.45 : role === 'flyer' ? 0.8 : 0.95, role === 'brute' ? 0.7 : 0.44);
      }
      if (nShadow < 260) {
        const gy = e.flying ? this.groundY(e.x, e.z) : e.y;
        d.position.set(e.x, gy + 0.02, e.z);
        d.rotation.set(0, 0, 0);
        d.scale.setScalar(e.boss ? (e.kind === 'boss' ? 4 : 2.6) : e.kind === 'brute' ? 2 : e.flying ? 0.8 : 1);
        d.updateMatrix();
        this.shadows.setMatrixAt(nShadow++, d.matrix);
      }
    }
    for (const role of ROLE_ORDER) {
      const m = this.roleMesh.get(role)!;
      m.count = counts.get(role) ?? 0;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    for (const [id, b] of this.bosses)
      if (!seenBoss.has(id)) {
        this.scene.remove(b.group);
        this.bosses.delete(id);
        this.sky.classList.remove('dark');
      }
    this.shadows.count = nShadow;
    this.shadows.instanceMatrix.needsUpdate = true;
    this.bars.count = nBar;
    this.bars.instanceMatrix.needsUpdate = true;
    if (this.bars.instanceColor) this.bars.instanceColor.needsUpdate = true;
  }

  private syncShots(): void {
    const d = this.dummy;
    let n = 0;
    for (const p of this.sim.projectiles) {
      if (p.dead || n >= 320) continue;
      const left = Math.hypot(p.tx - p.x, p.tz - p.z);
      let start = this.shotStart.get(p.id);
      if (start === undefined) { start = Math.max(left, 0.01); this.shotStart.set(p.id, start); }
      const f = 1 - Math.min(1, left / start);
      const gy = this.groundY(p.tx, p.tz);
      const arc = p.kind === 'stone' ? Math.sin(f * Math.PI) * 2.2 : Math.sin(f * Math.PI) * 0.3;
      d.position.set(p.x, gy + 0.5 + (1 - f) * 0.9 + arc, p.z);
      d.rotation.set(0, Math.atan2(p.tx - p.x, p.tz - p.z), 0);
      d.scale.setScalar(p.kind === 'stone' ? 3.2 : p.kind === 'orb' ? 2.2 : 1);
      if (p.kind === 'stone' || p.kind === 'orb') d.scale.z = p.kind === 'orb' ? 0.4 : 0.6;
      if (p.kind === 'crane') {
        // A folded paper bird: wide, flat and flapping.
        d.scale.set(4.5, 0.5, 0.7);
        d.rotation.z = Math.sin(this.time * 18 + p.id) * 0.5;
      }
      d.updateMatrix();
      this.shots.setMatrixAt(n, d.matrix);
      this.shots.setColorAt(n++, this.color.set(p.kind === 'stone' ? this.pal.cliff : p.kind === 'orb' ? '#8E6BBF' : p.kind === 'crane' ? '#F6EFE2' : shiftHex(this.pal.cliff, -0.3)));
    }
    if (this.shotStart.size > 600) this.shotStart.clear();
    this.shots.count = n;
    this.shots.instanceMatrix.needsUpdate = true;
    if (this.shots.instanceColor) this.shots.instanceColor.needsUpdate = true;
  }

  private syncZones(): void {
    const seen = new Set<number>();
    for (const zn of this.sim.zones) {
      seen.add(zn.id);
      let m = this.zoneMeshes.get(zn.id);
      if (!m) {
        const g = new Geo();
        if (zn.kind === 'boulder') g.sphere(0, 0.45, 0, 0.5, this.pal.cliff, 8);
        else {
          for (let i = 0; i < 7; i++) {
            const a = i * 2.4, r = (0.2 + (i % 3) * 0.3) * zn.r;
            g.box(Math.cos(a) * r, 0, Math.sin(a) * r, 0.2, 0.08 + (i % 2) * 0.08, 0.2, zn.kind === 'rubble' ? this.pal.cliff : shiftHex(this.pal.cliff, -0.25));
          }
        }
        m = new THREE.Mesh(g.build(), flatMaterial());
        this.scene.add(m);
        this.zoneMeshes.set(zn.id, m);
      }
      m.position.set(zn.x, this.groundY(zn.x, zn.z), zn.z);
      if (zn.kind === 'boulder') m.rotation.z -= 0.12;
    }
    for (const [id, m] of this.zoneMeshes)
      if (!seen.has(id)) {
        this.scene.remove(m);
        m.geometry.dispose();
        this.zoneMeshes.delete(id);
      }
    const c = this.sim.champion;
    if (c && !this.championMesh) {
      const g = new Geo();
      if (this.art.champion) this.art.champion(g, this.pal);
      else {
        g.box(-0.1, 0, 0, 0.12, 0.4, 0.14, this.pal.cliff).box(0.1, 0, 0, 0.12, 0.4, 0.14, this.pal.cliff);
        g.box(0, 0.4, 0, 0.42, 0.55, 0.26, this.pal.accent).sphere(0, 1.12, 0, 0.15, this.pal.high, 6).cone(0, 1.22, 0, 0.16, 0.3, this.pal.accent, 6);
        g.box(0.3, 0.1, 0.1, 0.05, 1.5, 0.05, this.pal.cliff);
      }
      this.championMesh = new THREE.Mesh(g.build(), flatMaterial());
      this.scene.add(this.championMesh);
    }
    if (this.championMesh) {
      this.championMesh.visible = !!c;
      if (c) this.championMesh.position.set(c.x, c.y, c.z);
    }
  }

  private updateParticles(dt: number): void {
    const d = this.dummy;
    let n = 0;
    for (let i = 0; i < this.maxParts; i++) {
      if (this.pl[i]! <= 0) continue;
      this.pl[i]! -= dt;
      const k = this.pk[i]!, j = i * 3;
      // Kinds: 0 shard, 1 body piece, 2 ribbon, 3 falling mote (no gravity).
      if (k !== 3) this.pv[j + 1]! -= (k === 2 ? 5 : 9) * dt;
      this.pp[j]! += this.pv[j]! * dt;
      this.pp[j + 1]! += this.pv[j + 1]! * dt;
      this.pp[j + 2]! += this.pv[j + 2]! * dt;
      const f = Math.max(0, this.pl[i]! / this.pm[i]!);
      d.position.set(this.pp[j]!, this.pp[j + 1]!, this.pp[j + 2]!);
      d.rotation.set(this.pl[i]! * 6 + i, this.pl[i]! * 4, i);
      const s = this.ps[i]! * (k === 1 ? 1.6 : 1) * Math.min(1, f * 2.5);
      if (k === 2) d.scale.set(s * 2.6, s * 0.25, s * 0.9);
      else d.scale.setScalar(s);
      d.updateMatrix();
      this.parts.setMatrixAt(n, d.matrix);
      this.parts.setColorAt(n++, this.color.setRGB(this.pc[j]!, this.pc[j + 1]!, this.pc[j + 2]!));
    }
    this.parts.count = n;
    this.parts.instanceMatrix.needsUpdate = true;
    if (this.parts.instanceColor) this.parts.instanceColor.needsUpdate = true;
    const stainHex = this.settings.theatre === 'full' ? mixHex(SIGNAL.vermilion, SIGNAL.ink, 0.35) : PETALS[0]!;
    for (let i = 0; i < 60; i++) {
      if (this.stainT[i]! <= 0) continue;
      this.stainT[i]! -= dt;
      const f = Math.max(0, this.stainT[i]! / 8), grow = Math.min(1, (8 - this.stainT[i]!) * 2.5);
      d.position.set(this.stainP[i * 4]!, this.stainP[i * 4 + 1]!, this.stainP[i * 4 + 2]!);
      d.rotation.set(0, i, 0);
      d.scale.setScalar(this.stainT[i]! <= 0 ? 0 : this.stainP[i * 4 + 3]! * grow * (0.6 + f * 0.4));
      d.updateMatrix();
      this.stains.setMatrixAt(i, d.matrix);
      this.stains.setColorAt(i, this.color.set(mixHex(this.pal.path, stainHex, f)));
    }
    this.stains.instanceMatrix.needsUpdate = true;
    if (this.stains.instanceColor) this.stains.instanceColor.needsUpdate = true;
    for (const r of this.rings) {
      if (r.t >= r.life) { r.mesh.visible = false; continue; }
      r.t += dt;
      const f = Math.min(1, r.t / r.life), e = 1 - (1 - f) * (1 - f);
      r.mesh.scale.setScalar(r.r0 + (r.r1 - r.r0) * e);
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = (r.mesh.userData.o as number) * (1 - f);
    }
  }

  /** Draw one frame. `dt` is real seconds since the last frame. */
  render(dt: number): void {
    this.time += dt;
    this.hitsThisFrame = 0;
    this.punch *= Math.pow(0.02, dt);
    this.shake *= Math.pow(0.001, dt);
    if (this.punch > 0.0005 || this.shake > 0.0005) this.applyCamera();
    if (this.water) this.water.uniforms.t!.value = this.settings.reducedMotion ? 0 : this.time;
    this.syncTowers();
    this.syncEnemies();
    this.syncShots();
    this.syncZones();
    if (this.time < this.petalsUntil && this.settings.theatre !== 'minimal' && Math.random() < 0.5) {
      const c = hexToLinear(this.pal.accent);
      this.spawnPart(this.petalAt.x + (Math.random() - 0.5) * 8, 7, this.petalAt.z + (Math.random() - 0.5) * 8, 0.2, -1.2, 0.1, 5, 0.8, c, 3);
    }
    this.animator?.(this.time, dt, this.frameEvents);
    if (this.frameEvents.length) this.frameEvents = [];
    this.updateParticles(dt);
    this.updateAids();
    if (this.leakFlash > 0) {
      this.leakFlash -= dt;
      this.monument.material = this.leakFlash > 0 && Math.floor(this.leakFlash * 5) % 2 === 0 ? this.leakMat : this.tall.find((o) => o.mesh === this.monument)?.base ?? flatMaterial();
    }
    this.sim.world.eggs.forEach((egg, i) => {
      const m = this.eggMeshes[i]!;
      const cycle = egg.cycle;
      m.visible = !cycle || (this.time + i * 2.3) % (cycle[0] + cycle[1]) < cycle[0];
    });
    this.renderer.render(this.scene, this.camera);
    this.drawCalls = this.renderer.info.render.calls;
  }

  private leakMat = new THREE.MeshBasicMaterial({ color: SIGNAL.vermilion });

  dispose(): void {
    this.sky.remove();
    this.grain?.remove();
    this.scene.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose();
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) if (m !== flatMaterial()) m.dispose();
      }
    });
    this.renderer.dispose();
  }
}

/** Vermilion diagonal hatch for invalid tiles: a pattern as well as a colour (§14.6). */
function hatch(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  g.strokeStyle = SIGNAL.vermilion;
  g.lineWidth = 6;
  for (let i = -64; i < 128; i += 18) {
    g.beginPath();
    g.moveTo(i, 64);
    g.lineTo(i + 64, 0);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
