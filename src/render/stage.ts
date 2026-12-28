import * as THREE from 'three';
import { BOOSTS, ECONOMY } from '../data/economy';
import { TOWERS, towerStats } from '../data/towers';
import type { Palette, TowerId } from '../data/types';
import type { Bridge, GameMap, Tile } from '../sim/map';
import type { Sim } from '../sim/sim';
import type { Enemy, SimEvent } from '../sim/types';
import { hexToLinear, shiftHex, SIGNAL, type RGB } from './color';
import {
  ASSEMBLE_SECONDS,
  Assembly,
  COLLAPSE_SECONDS,
  LANDED_SECONDS,
  type BlockPose,
  type StagePhase,
} from './fx/assembly';
import { Batch, chunkOf, edgesOf, splitProps, type Chunk } from './fx/batch';
import { QUALITY, TINT, type Ctx, type ViewSettings } from './fx/ctx';
import { bump, clamp01, hash2, inCubic, outCubic, smooth } from './fx/ease';
import './fx/bosses';
import { Effects, K } from './fx/effects';
import { Figures } from './fx/figures';
import { DamageNumbers } from './fx/numbers';
import { lin, ShapePool } from './fx/pool';
import { Sky } from './fx/sky';
import { FX, fxShapes, SOFT, softShapes } from './fx/shapes';
import { Towers, WATER_DROP, type TallRef, type TilePose } from './fx/towers';
import { Geo, fadeMaterial, flatMaterial } from './geo';
import { shadeModel, shadowTint, Sunlight } from './lighting';
import { worldArt } from './art';
import type { Animator, BridgeSpan, WorldArt } from './worlds/types';

export type { ViewSettings } from './fx/ctx';
export type { StagePhase } from './fx/assembly';

/** Where the fixed camera stands: `yaw` is its bearing from +z towards +x, `pitch` its elevation, in radians. */
export interface ViewAngle {
  yaw: number;
  pitch: number;
}
const DEG = Math.PI / 180;
/**
 * The camera's standing places (DECISIONS 37). `iso` is the true isometric every model was drawn for: straight
 * down the diagonal. The islands are longer along x than along z, so on an upright screen, where the island's
 * width is what limits its size, `tall` turns the camera towards the long axis and lifts it a little: the
 * island is narrower and deeper on the screen and the fit can come closer.
 *
 * Two rules bound the choice. Any yaw strictly between 0 and 90 degrees shows the same two faces of every box,
 * so the baked shading holds. And a wall of height h hides the ground behind it for h·cot(pitch)·sin(yaw) tiles
 * along x and h·cot(pitch)·cos(yaw) along z; at `iso` both are exactly h. `tall` keeps both below that (0.99
 * and 0.50), so no cliff or bridge hides more than it did. The second figure is kept just above a half on
 * purpose: the ray to the centre of a tile then passes its +x neighbour's corner, as it does on the diagonal,
 * and the centre of every build tile is still seen and picked (at 65 degrees three tiles in the campaign sat
 * behind their neighbour). The keyboard cursor's four arrows also still map to four different tile directions
 * at this yaw; between about 52 and 62 degrees two of them would share one. A wide screen has no such angle to gain from: there the island's height is the limit, turning the
 * other way narrows it only by letting cliffs hide more along z, so wide screens keep `iso`.
 */
const VIEWS = {
  iso: { yaw: Math.PI / 4, pitch: Math.atan(1 / Math.SQRT2) },
  tall: { yaw: 63 * DEG, pitch: 42 * DEG },
} as const satisfies Record<string, ViewAngle>;
/**
 * Stages whose art is an optical trick that only closes from the exact diagonal (the Impossible Stair's endless
 * stair, tribar and cube). They keep `iso` on every screen and gain only the closer fit. New art says so itself
 * with `WorldArt.diagonalOnly`.
 */
const DIAGONAL_ONLY: ReadonlySet<string> = new Set(['paradox']);
/** A turned view has to earn its place: below this gain in size the island keeps the classic diagonal. */
const VIEW_GAIN = 1;
/** The lowest point the camera frames: the island's underside below it fades out and may run under the bars. */
const FRAME_FLOOR = -0.6;
/**
 * The island's underside starts to dissolve this far below the ground. Every column is gone by its own foot (a
 * short one at the rim sooner than a long one further in), so no column ends on an edge; key-lines are gone
 * within `UNDER_LINES` of the start, the depth of the shortest column.
 */
const UNDER_FROM = -0.5;
const UNDER_LINES = 0.8;
interface Bounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}
/** Camera shake never exceeds this many CSS pixels (§5.4). */
const MAX_SHAKE_PX = 4;
/** Directions (radians from +z towards +x) at which cracks appear on Her base, all on the side the camera sees. */
/** A bank this much higher than the water beside it hides a boat's hull from the camera. */
const BANK_HIDES = 0.3;
const CRACK_DIRS = [0.55, 1.15, 0.2, 1.45, 0.85, 0.05];

interface TileObj {
  id: number;
  x: number;
  z: number;
  road: boolean;
  water: number;
}
/** A bridge deck in the ground batch, with what is needed to see through it when it hides somebody. */
interface BridgeObj {
  id: number;
  y: number;
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  faded: boolean;
  /** View time until which the deck stays see-through, so it does not flicker as a column files past. */
  hold: number;
}
interface PropObj {
  id: number;
  x: number;
  z: number;
}
interface EggObj {
  id: number;
  hint: number;
  x: number;
  z: number;
  shown: boolean;
  k: number;
}

/** Draws one stage. It only reads the simulation; it never changes it (§18.2). */
export class StageView implements Ctx {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
  readonly pal: Palette;
  readonly art: WorldArt;
  readonly map: GameMap;
  readonly fx: ShapePool;
  readonly soft: ShapePool;
  time = 0;
  dyn = 1;
  private sky: HTMLDivElement;
  private skyfx: Sky;
  private veil: HTMLDivElement;
  private grain: HTMLDivElement | null = null;
  private right = new THREE.Vector3(1, 0, -1).normalize();
  private angle: ViewAngle = VIEWS.iso;
  private locked: ViewAngle | null = null;
  /** Screen height of one unit of world height, in world units. */
  private upPerY = Math.cos(VIEWS.iso.pitch);
  /** How far the island has stepped aside for a panel, in CSS pixels (right and down positive), and where it is going. */
  private aside = { x: 0, y: 0, tx: 0, ty: 0 };
  /** The last fit: pixels per world unit and the framed centre, for `restBox`. */
  private fit = { unit: 1, cx: 0, cy: 0, w: 1, h: 1 };
  /** The share of the tier's resolution in use (see `setResolutionScale`). */
  private resScale = 1;
  /** Rows in the tower tray of a compact layout (the session says; see `pads`). */
  private trayRows: 1 | 2 = 2;
  /** When the last frame was drawn (performance.now()), for easing that must not depend on the frame rate. */
  private asideAt = 0;
  /** A point `k` below something is seen through it at (+k·leanX, +k·leanZ): the way the view leans. */
  private leanX = 1;
  private leanZ = 1;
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
  private intro = 1;
  private unitPerPx = 0.02;
  private fxs: Effects;
  private figures: Figures;
  private towers: Towers;
  private numbers: DamageNumbers | null = null;
  private ground: Batch;
  private waterBatch: Batch | null = null;
  private water: THREE.ShaderMaterial | null = null;
  private fadedMat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.25,
    depthWrite: false,
  });
  private ghostMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.6 });
  private lineMat: THREE.LineBasicMaterial | null = null;
  private tiles: TileObj[] = [];
  private tileAt = new Map<number, TileObj>();
  /** Ground-batch ids of the banks now see-through because a boat floats behind them, and the set being built. */
  private banks = new Set<number>();
  private banksNext = new Set<number>();
  private props: PropObj[] = [];
  private eggs: EggObj[] = [];
  private eggSeconds = 0;
  private tall: TallRef[] = [];
  private bridges: BridgeObj[] = [];
  /** Where every walking enemy stood last frame (x, y, z triples): tells a deck from the road beneath it. */
  private walkers: number[] = [];
  private monId = -1;
  private crackR: number[] = [];
  private mist: RGB;
  /** Everything built on the island, which the camera must frame, and its bounds as each view sees them. */
  private framed: Chunk[] = [];
  private bounds = new Map<ViewAngle, Bounds>();
  private assembly: Assembly;
  private asmStart = 0;
  private asmPrev = 0;
  private asmDone: Promise<void> = Promise.resolve();
  private asmResolve: (() => void) | null = null;
  private asmTimer = 0;
  private bp: BlockPose = { dy: 0, s: 1, sy: 1, spin: 0, mist: 0 };
  private tilePose = (x: number, z: number, out: TilePose): void => {
    if (this.assembly.phase === 'ready') {
      out.dy = 0;
      out.s = 1;
      return;
    }
    this.assembly.prop(x, z, this.bp);
    out.dy = this.bp.dy;
    out.s = this.bp.s;
  };
  private ripple: { t: number; x: number; z: number } | null = null;
  private rangeRing: THREE.Mesh;
  private ringK = 0;
  private ringR = 0;
  private ghost: THREE.Group | null = null;
  private ghostKey = '';
  private ghostK = 0;
  private invalid: THREE.Mesh;
  private buildable: number[] = [];
  /** Open water the tower in hand could float on as its water form (decision 39): x, y, z per tile, like `buildable`. */
  private floatable: number[] = [];
  /** The tower in hand may only go on water (Shift with its number, or a right-click on its button). */
  private waterOnly = false;
  private championMesh: THREE.Mesh | null = null;
  private leakFlash = 0;
  private d = new THREE.Object3D();
  private tmp = new THREE.Vector3();
  private placing: TowerId | null = null;
  private animator: Animator | null = null;
  private animGroup: THREE.Group | null = null;
  private frameEvents: SimEvent[] = [];
  private disposed = false;
  selected = -1;
  hover: { x: number; z: number } | null = null;
  drawCalls = 0;

  constructor(
    readonly canvas: HTMLCanvasElement,
    readonly sim: Sim,
    public settings: ViewSettings,
    private readonly paused: () => boolean = () => false,
  ) {
    this.map = sim.map;
    this.pal = sim.world.palette;
    this.art = worldArt(sim.world.id);
    this.mist = hexToLinear(this.pal.sky[this.pal.sky.length - 1]!);
    this.renderer = rendererFor(canvas, settings.quality !== 'low');
    this.renderer.setClearColor(0x000000, 0);
    this.skyfx = new Sky(canvas, this.pal, this.art.skyShapes ?? [], settings);
    this.sky = this.skyfx.el;
    // The curtain that closes in for a boss entrance (§5.7): a soft vignette over the stage, under the interface.
    this.veil = document.createElement('div');
    this.veil.setAttribute('aria-hidden', 'true');
    this.veil.style.cssText = `position:fixed;inset:0;pointer-events:none;opacity:0;transition:opacity 1.2s ease;background:radial-gradient(ellipse at center, transparent 52%, ${SIGNAL.ink}66 100%);`;
    canvas.parentElement!.insertBefore(this.veil, canvas.nextSibling);
    this.stand(VIEWS.iso);

    if (this.art.outlined) {
      // Key-lines below the island's rim thin out with the underside they are drawn on (see Geo.fadeBelow).
      this.lineMat = new THREE.LineBasicMaterial({ color: this.art.outlined });
      this.lineMat.onBeforeCompile = (sh) => {
        sh.vertexShader =
          'varying float vUnder;\n' +
          sh.vertexShader.replace(
            '#include <begin_vertex>',
            '#include <begin_vertex>\n\tvUnder = (modelMatrix * vec4(transformed, 1.0)).y;',
          );
        sh.fragmentShader =
          'varying float vUnder;\n' +
          sh.fragmentShader.replace(
            /\}\s*$/,
            `\tfloat under = 1.0 - smoothstep(0.0, 1.0, (${UNDER_FROM.toFixed(2)} - vUnder) / ${UNDER_LINES.toFixed(2)});\n\tgl_FragColor = vec4(gl_FragColor.rgb * under, under);\n}`,
          );
      };
    }
    this.ground = new Batch(this.scene, fadeMaterial(), this.fadedMat, this.lineMat, true);
    const mon = this.map.monument;
    let reach = 1;
    for (const t of this.map.tiles)
      if (t.type !== 'VOID') reach = Math.max(reach, Math.hypot(t.x - mon.x, t.z - mon.z));
    this.assembly = new Assembly(mon.x, mon.z, reach);
    const tint = shadowTint(sim.world.id);
    const sun = tint && new Sunlight(this.map.width, this.map.depth, tint, settings.quality);
    // Scenery needs deck heights. Terrain in turn needs the silhouettes of the scenery.
    for (const b of this.map.bridges) this.buildBridge(b);
    this.buildScenery(sun);
    this.buildTerrain(sun);
    this.buildEggs();
    this.ground.build();

    this.soft = new ShapePool(softShapes(), 1600, true, 1);
    this.fx = new ShapePool(
      fxShapes(),
      QUALITY[settings.quality].particles + 400,
      false,
      0,
      this.art.outlined
        ? {
            colour: this.art.outlined,
            shapes: [FX.arrow, FX.stone, FX.orb, FX.craneBody, FX.chunk, FX.shield],
            width: 0.012,
          }
        : undefined,
    );
    this.scene.add(this.soft.group, this.fx.group);
    this.fxs = new Effects(this);
    this.towers = new Towers(this, this.scene, flatMaterial(), this.fadedMat, this.lineMat, this.fxs);
    this.figures = new Figures(this, this.scene, this.art.skins ?? {}, this.fxs);
    this.figures.lineMat = this.lineMat;
    if (this.art.outlined) this.figures.ink(this.art.outlined);

    this.rangeRing = new THREE.Mesh(
      ringGeometry(),
      new THREE.MeshBasicMaterial({ color: SIGNAL.ink, transparent: true, opacity: 0.35, depthTest: false, side: THREE.DoubleSide }),
    );
    this.rangeRing.visible = false;
    this.rangeRing.frustumCulled = false;
    this.rangeRing.renderOrder = 4;
    this.scene.add(this.rangeRing);
    this.invalid = new THREE.Mesh(
      new THREE.PlaneGeometry(0.92, 0.92).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ map: hatch(), transparent: true, depthTest: false }),
    );
    this.invalid.visible = false;
    this.invalid.renderOrder = 4;
    this.scene.add(this.invalid);
    if (this.art.animate) {
      this.animGroup = new THREE.Group();
      this.scene.add(this.animGroup);
      this.animator = this.art.animate({
        group: this.animGroup,
        pal: this.pal,
        map: this.map,
        sim,
        groundY: (x, z) => this.groundY(x, z),
        curiositiesActive: () => this.curiositiesActive,
        eggSpot: (i) => sim.world.eggs[i]!.spots[sim.eggSpot[i]!]!,
        reducedMotion: settings.reducedMotion,
        view: () => this.angle,
      });
    }
    if (this.art.grain) {
      this.grain = document.createElement('div');
      this.grain.className = 'grain';
      this.grain.style.backgroundImage = `url(${this.art.grain})`;
      canvas.parentElement!.insertBefore(this.grain, canvas.nextSibling);
    }
    this.resize();
    // Until the stage flow calls assemble() itself, every stage opens with the assembly.
    void this.assemble();
  }

  // ───────────────────────────── construction ─────────────────────────────

  private tileTop(t: Tile): string {
    const p = this.pal;
    const base =
      t.type === 'PATH' || t.type === 'ENTRANCE' || t.type === 'MONUMENT'
        ? p.path
        : t.type === 'HIGH'
          ? p.high
          : t.type === 'BLOCKED'
            ? p.cliff
            : t.type === 'WATER'
              ? p.waterDeep
              : p.ground;
    // A faint checker makes the build grid readable without lines.
    return (t.type === 'BUILD' || t.type === 'HIGH') && (t.x + t.z) % 2 === 0 ? shiftHex(base, -0.022) : base;
  }

  /** Tone for the cast shade at the foot of a cliff or under a deck: the surface's own colour, deepened. */
  private shade(t: Tile, amount: number): string {
    return shiftHex(this.tileTop(t), t.type === 'WATER' ? -amount * 0.5 : -amount);
  }

  /** Height of a tile's top surface, or NaN where there is no island. */
  private topOf(x: number, z: number): number {
    const t = this.map.tile(x, z);
    if (!t || t.type === 'VOID') return NaN;
    return t.type === 'BLOCKED' ? t.y + 0.35 : t.type === 'WATER' ? t.y - 0.12 : t.y;
  }

  /**
   * How deep a tile's column reaches. Columns at the rim are short and those further in hang lower, so the
   * underside steps down towards the middle like an inverted hill before it dissolves into the mist (§5.2).
   */
  private bottomOf(x: number, z: number): number {
    let rim = 4;
    search: for (let r = 1; r <= 3; r++)
      for (let dx = -r; dx <= r; dx++)
        for (let dz = -r; dz <= r; dz++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
          const t = this.map.tile(x + dx, z + dz);
          if (!t || t.type === 'VOID') {
            rim = r;
            break search;
          }
        }
    return -(0.75 + 0.62 * rim + hash2(x, z) * 0.3);
  }

  /** Every tile is its own column in the ground batch so that it can rise, ripple and fall on its own. */
  private buildTerrain(sun: Sunlight | undefined): void {
    const m = this.map,
      pal = this.pal;
    const geos = new Map<Tile, Geo>();
    const lip = shiftHex(pal.cliff, 0.03);
    for (const t of m.tiles) {
      if (t.type === 'VOID') continue;
      const g = new Geo();
      const y = this.topOf(t.x, t.z),
        b = this.bottomOf(t.x, t.z);
      g.fadeBelow = UNDER_FROM;
      g.fadeDepth = Math.max(0.3, UNDER_FROM - b - 0.04);
      g.fadeTo = this.mist;
      geos.set(t, g);
      const x0 = t.x - 0.5,
        x1 = t.x + 0.5,
        z0 = t.z - 0.5,
        z1 = t.z + 0.5;
      if (sun && t.type !== 'WATER') sun.surface(g, x0, y, z0, this.tileTop(t));
      else g.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], this.tileTop(t));
      // Relief has to read from one fixed camera with no real light, so the shade is drawn on: a band along
      // the foot of any wall that rises behind this tile, and a patch under a bridge deck.
      if (t.type !== 'WATER') {
        const e = 0.004,
          band = 0.16;
        const hx = this.topOf(t.x - 1, t.z),
          hz = this.topOf(t.x, t.z - 1);
        if (hx - y >= 0.45)
          g.quad([x0, y + e, z1], [x0 + band, y + e, z1], [x0 + band, y + e, z0], [x0, y + e, z0], this.shade(t, 0.07));
        if (hz - y >= 0.45)
          g.quad([x0, y + e, z0 + band], [x1, y + e, z0 + band], [x1, y + e, z0], [x0, y + e, z0], this.shade(t, 0.07));
        if (m.bridgeOver(t.x, t.z))
          g.quad([x0 + 0.06, y + 2 * e, z1 - 0.06], [x1 - 0.06, y + 2 * e, z1 - 0.06], [x1 - 0.06, y + 2 * e, z0 + 0.06], [x0 + 0.06, y + 2 * e, z0 + 0.06], this.shade(t, 0.09));
      }
      const side = t.type === 'WATER' ? pal.waterDeep : pal.cliff;
      const wallStart = g.count;
      // Only the two faces the fixed camera can see are ever drawn. A paler lip along the top edge of a
      // cliff face gives the paper-cut layering without any extra detail.
      const wall = (px: boolean, lo: number, hi: number, top: boolean): void => {
        if (hi - lo < 0.001) return;
        const face = (a: number, c: number, hex: string) =>
          px
            ? g.quad([x1, a, z1], [x1, a, z0], [x1, c, z0], [x1, c, z1], hex)
            : g.quad([x0, a, z1], [x1, a, z1], [x1, c, z1], [x0, c, z1], hex);
        if (top && side === pal.cliff && hi - lo > 0.3) {
          face(hi - 0.1, hi, lip);
          // A tall face is laid in courses that deepen towards its foot, so height reads at a glance.
          let c = hi - 0.1;
          for (let i = 0; c - lo > 0.001; i++) {
            const n = i < 4 ? Math.max(lo, hi - 0.5 * (i + 1)) : lo;
            face(n, c, i ? shiftHex(side, -0.02 * Math.min(i, 4)) : side);
            c = n;
          }
        } else face(lo, hi, side);
      };
      for (const px of [true, false]) {
        const nx = t.x + (px ? 1 : 0),
          nz = t.z + (px ? 0 : 1);
        const hn = this.topOf(nx, nz);
        if (Number.isNaN(hn)) wall(px, b, y, true);
        else {
          if (hn < y) wall(px, hn, y, true);
          const bn = this.bottomOf(nx, nz);
          if (b < bn) wall(px, b, bn, false);
        }
      }
      if (sun && t.type !== 'WATER') sun.walls(g, wallStart, y);
    }
    // Steps where the path climbs: a flight the full width of the road on the lower tile's half of the step,
    // a tread every eighth of a unit, so a full-unit rise gets a visibly longer stair than a half-unit one. Decks carry their own slope.
    const flights = new Set<string>();
    for (const r of m.groundRoutes)
      for (let i = 1; i < r.points.length; i++) {
        const a = r.points[i - 1]!,
          b = r.points[i]!;
        // No flight across a door or a seam: the two ends are not neighbours.
        if (a.y === b.y || r.deck[i - 1] || r.deck[i] || r.portal[i - 1]! >= 0) continue;
        const lo = a.y < b.y ? a : b,
          hi = a.y < b.y ? b : a,
          rise = hi.y - lo.y;
        const dx = hi.x - lo.x,
          dz = hi.z - lo.z;
        const key = `${lo.x},${lo.z},${hi.x},${hi.z}`;
        const tile = m.tile(Math.round(lo.x), Math.round(lo.z));
        const g = tile && geos.get(tile);
        if (!g || flights.has(key)) continue;
        flights.add(key);
        const n = Math.max(3, Math.round(rise * 6)),
          run = 0.5 / n;
        const tread = shiftHex(pal.path, 0.03);
        for (let s = 0; s < n; s++)
          g.box(
            lo.x + dx * run * (s + 0.5),
            lo.y,
            lo.z + dz * run * (s + 0.5),
            dx ? run : 1,
            (rise * (s + 1)) / (n + 1),
            dz ? run : 1,
            pal.path,
            false,
            tread,
          );
      }
    const byKey = new Map<number, TileObj>();
    const all: number[] = [];
    for (const [t, g] of geos) {
      const chunk = chunkOf(g, false);
      this.frame(chunk);
      const obj: TileObj = {
        id: this.ground.add(chunk, 0, 0, 0, t.x, this.topOf(t.x, t.z), t.z),
        x: t.x,
        z: t.z,
        road: t.type === 'PATH' || t.type === 'ENTRANCE' || t.type === 'MONUMENT',
        water: -1,
      };
      this.tiles.push(obj);
      byKey.set(t.x * 1000 + t.z, obj);
      this.tileAt.set(t.x * 1000 + t.z, obj);
      if (this.lineMat) {
        // A plain copy of the column for finding key-lines: no lip, no stepped underside, so that neighbouring
        // faces share whole edges and only true corners and steps are inked.
        const y = this.topOf(t.x, t.z),
          x0 = t.x - 0.5,
          x1 = t.x + 0.5,
          z0 = t.z - 0.5,
          z1 = t.z + 0.5;
        all.push(x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z1, x1, y, z0, x0, y, z0);
        const hx = this.topOf(t.x + 1, t.z),
          hz = this.topOf(t.x, t.z + 1);
        const lx = Number.isNaN(hx) ? -9 : hx,
          lz = Number.isNaN(hz) ? -9 : hz;
        if (lx < y) all.push(x1, lx, z1, x1, lx, z0, x1, y, z0, x1, lx, z1, x1, y, z0, x1, y, z1);
        if (lz < y) all.push(x0, lz, z1, x1, lz, z1, x1, y, z1, x0, lz, z1, x1, y, z1, x0, y, z1);
      }
    }
    if (this.lineMat) {
      // Kanagawa's key-lines are found on the island as a whole (so flat ground carries no grid) and each
      // line is then given to the tallest column that touches it, which is the one whose edge it is.
      const lines = edgesOf(new Float32Array(all));
      for (let i = 0; i < lines.length; i += 6) {
        const mx = (lines[i]! + lines[i + 3]!) / 2,
          mz = (lines[i + 2]! + lines[i + 5]!) / 2;
        let best: TileObj | null = null,
          bestY = -Infinity;
        for (const ex of [-0.01, 0.01])
          for (const ez of [-0.01, 0.01]) {
            const tx = Math.round(mx + ex),
              tz = Math.round(mz + ez),
              o = byKey.get(tx * 1000 + tz),
              h = this.topOf(tx, tz);
            if (o && h > bestY) {
              best = o;
              bestY = h;
            }
          }
        if (!best || (lines[i + 1]! < -8 && lines[i + 4]! < -8)) continue;
        // Lines down the rim stop where the column does.
        const floor = this.bottomOf(best.x, best.z);
        this.ground.addLine(
          best.id,
          lines[i]!,
          Math.max(floor, lines[i + 1]!),
          lines[i + 2]!,
          lines[i + 3]!,
          Math.max(floor, lines[i + 4]!),
          lines[i + 5]!,
        );
      }
    }
    this.buildWater(byKey);
  }

  /**
   * A bridge is one object in the ground batch: it is laid from above like a road tile, after both of its
   * ends have landed, and falls with them. The world may draw it its own way (WorldArt.bridge).
   */
  private buildBridge(b: Bridge): void {
    const m = this.map,
      first = b.tiles[0]!,
      last = b.tiles[b.tiles.length - 1]!;
    const span: BridgeSpan = {
      along: b.dx ? 'x' : 'z',
      style: b.style,
      x0: first.x,
      z0: first.z,
      y0: first.y,
      x1: last.x,
      z1: last.z,
      y1: last.y,
      tiles: b.tiles.map((t) => {
        const under = m.tile(t.x, t.z)!;
        return { x: t.x, z: t.z, y: t.y, ground: this.topOf(t.x, t.z), under: under.type };
      }),
    };
    const g = new Geo();
    if (this.art.bridge) this.art.bridge(g, span, this.pal);
    else defaultBridge(g, span, this.pal);
    const chunk = chunkOf(g, !!this.lineMat);
    shadeModel(chunk, shadowTint(this.sim.world.id));
    this.frame(chunk);
    // The end further from Her lands later, so the deck is never laid before its far abutment.
    const mon = m.monument;
    const far = Math.hypot(b.ax - mon.x, b.az - mon.z) > Math.hypot(b.bx - mon.x, b.bz - mon.z);
    const id = this.ground.add(chunk, 0, 0, 0, (first.x + last.x) / 2, (first.y + last.y) / 2, (first.z + last.z) / 2);
    this.tiles.push({ id, x: far ? b.ax : b.bx, z: far ? b.az : b.bz, road: true, water: -1 });
    this.bridges.push({
      id,
      y: Math.min(first.y, last.y),
      x0: Math.min(first.x, last.x) - 0.5,
      x1: Math.max(first.x, last.x) + 0.5,
      z0: Math.min(first.z, last.z) - 0.5,
      z1: Math.max(first.z, last.z) + 0.5,
      faded: false,
      hold: 0,
    });
  }

  /**
   * Water: a flat surface with two-tone drifting bands and the odd highlight strip, a line of foam where it
   * meets the land, and stepped pale ribbons where it pours off the rim (§5.3). The vertex colour channels
   * carry data for the shader: red marks a falling face, green the shore, blue the depth of a fall.
   */
  private buildWater(byKey: Map<number, TileObj>): void {
    const m = this.map,
      tiles = m.tiles.filter((t) => t.type === 'WATER');
    if (!tiles.length) return;
    const pal = this.pal;
    this.water = new THREE.ShaderMaterial({
      vertexColors: true,
      uniforms: {
        t: { value: 0 },
        a: { value: new THREE.Color(pal.water) },
        b: { value: new THREE.Color(shiftHex(pal.water, 0.06)) },
        mist: { value: new THREE.Color(pal.sky[pal.sky.length - 1]!) },
      },
      vertexShader:
        'varying vec3 w; varying vec3 k; void main(){ w = position; k = color; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `uniform float t; uniform vec3 a; uniform vec3 b; uniform vec3 mist; varying vec3 w; varying vec3 k;
        void main(){
          vec3 c;
          float al = 1.0;
          if (k.r > 0.5) {
            float s = fract(w.y * 0.55 + t * 0.16 + floor((w.x - w.z) * 2.0 + 0.5) * 0.41);
            // Stepped pale ribbons (§5.3): the fall keeps the water's own hue and only its narrow ribbons catch light,
            // so a dark fjord pours dark water rather than a white wall.
            float ribbon = smoothstep(0.38, 0.44, s) - smoothstep(0.62, 0.68, s);
            c = pow(b, vec3(0.82 - 0.24 * ribbon));
            // The fall thins out as it drops, like the island's underside: the sky shows through the end of it.
            al = 1.0 - smoothstep(0.1, 1.0, k.b);
            c = mix(c, mist, (1.0 - al) * 0.45);
          } else {
            float s = fract((w.x - w.z) * 0.45 + sin(w.x * 0.7 + w.z * 0.5) * 0.15 + t * 0.03);
            float band = smoothstep(0.46, 0.5, s) - smoothstep(0.96, 1.0, s);
            float hi = step(0.985, fract((w.x + w.z) * 0.31 + t * 0.011)) * step(0.5, fract(w.x * 1.7 - w.z * 0.6));
            c = mix(a, b, band);
            c = mix(c, vec3(1.0), hi * 0.6);
            float foam = smoothstep(0.78, 0.84, k.g + 0.05 * sin(t * 0.6 + (w.x - w.z) * 2.6));
            c = mix(c, vec3(1.0), foam * 0.7);
          }
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
          gl_FragColor = vec4(gl_FragColor.rgb * al, al);
        }`,
    });
    this.waterBatch = new Batch(this.scene, this.water, null, null);
    const land = (x: number, z: number): number => {
      const t = m.tile(x, z);
      return t && t.type !== 'VOID' && t.type !== 'WATER' ? 1 : 0;
    };
    for (const t of tiles) {
      const pos: number[] = [],
        col: number[] = [];
      const y = t.y - 0.1,
        x0 = t.x - 0.5,
        x1 = t.x + 0.5,
        z0 = t.z - 0.5,
        z1 = t.z + 0.5;
      const v = (x: number, yy: number, z: number, r: number, g: number, b: number) => {
        pos.push(x, yy, z);
        col.push(r, g, b);
      };
      const xm = land(t.x - 1, t.z),
        xp = land(t.x + 1, t.z),
        zm = land(t.x, t.z - 1),
        zp = land(t.x, t.z + 1);
      const c01 = Math.max(xm, zp),
        c11 = Math.max(xp, zp),
        c10 = Math.max(xp, zm),
        c00 = Math.max(xm, zm);
      v(x0, y, z1, 0, c01, 0);
      v(x1, y, z1, 0, c11, 0);
      v(x1, y, z0, 0, c10, 0);
      v(x0, y, z1, 0, c01, 0);
      v(x1, y, z0, 0, c10, 0);
      v(x0, y, z0, 0, c00, 0);
      // Falls on the two visible faces: off the rim into the void, or down a step to lower water.
      for (const px of [true, false]) {
        const n = m.tile(t.x + (px ? 1 : 0), t.z + (px ? 0 : 1));
        let lo: number, deep: number;
        if (!n || n.type === 'VOID') {
          lo = y - 2;
          deep = 1;
        } else if (n.type === 'WATER' && n.y < t.y) {
          lo = n.y - 0.1;
          deep = 0;
        } else continue;
        const e = 0.004;
        if (px) {
          v(x1 + e, lo, z1, 1, 0, deep);
          v(x1 + e, lo, z0, 1, 0, deep);
          v(x1 + e, y, z0, 1, 0, 0);
          v(x1 + e, lo, z1, 1, 0, deep);
          v(x1 + e, y, z0, 1, 0, 0);
          v(x1 + e, y, z1, 1, 0, 0);
        } else {
          v(x0, lo, z1 + e, 1, 0, deep);
          v(x1, lo, z1 + e, 1, 0, deep);
          v(x1, y, z1 + e, 1, 0, 0);
          v(x0, lo, z1 + e, 1, 0, deep);
          v(x1, y, z1 + e, 1, 0, 0);
          v(x0, y, z1 + e, 1, 0, 0);
        }
      }
      const chunk: Chunk = {
        pos: new Float32Array(pos),
        col: new Float32Array(col),
        lines: null,
        minY: y - 2,
        maxY: y,
        width: 1,
        cx: t.x,
        cz: t.z,
      };
      const obj = byKey.get(t.x * 1000 + t.z);
      const id = this.waterBatch.add(chunk, 0, 0, 0, t.x, this.topOf(t.x, t.z), t.z);
      if (obj) obj.water = id;
    }
    this.waterBatch.build();
  }

  /** Take a chunk into what the camera frames. The real geometry is measured, so a taller monument still fits. */
  private frame(chunk: Chunk): void {
    this.framed.push(chunk);
    this.bounds.clear();
  }

  /**
   * Bounds of everything framed as a camera at `a` sees it, in world units along its right and up vectors. The
   * real silhouette is measured vertex by vertex, not the map's rectangle, and the underside below
   * `FRAME_FLOOR` is left out.
   */
  private boundsFor(a: ViewAngle): Bounds {
    let b = this.bounds.get(a);
    if (b) return b;
    b = { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity };
    const sy = Math.sin(a.yaw),
      cy = Math.cos(a.yaw),
      sp = Math.sin(a.pitch),
      cp = Math.cos(a.pitch);
    // right = (cy, 0, -sy); up = (-sp·sy, cp, -sp·cy)
    for (const chunk of this.framed) {
      const p = chunk.pos;
      for (let i = 0; i < p.length; i += 3) {
        const x = p[i]!,
          y = Math.max(p[i + 1]!, FRAME_FLOOR),
          z = p[i + 2]!;
        const u = x * cy - z * sy,
          v = y * cp - (x * sy + z * cy) * sp;
        if (u < b.minX) b.minX = u;
        if (u > b.maxX) b.maxX = u;
        if (v < b.minY) b.minY = v;
        if (v > b.maxY) b.maxY = v;
      }
    }
    this.bounds.set(a, b);
    return b;
  }

  /**
   * Height of the surface an effect at a world point belongs on (nearest tile). Under a bridge there are two
   * candidates: over ground nobody walks on it is the deck; where the road passes beneath, whichever level
   * the nearest walking enemy was on a frame ago, since nearly every effect happens to an enemy.
   */
  groundY(x: number, z: number): number {
    const tx = Math.round(x),
      tz = Math.round(z);
    const t = this.map.tile(tx, tz),
      ground = t?.y ?? 0;
    if (!this.bridges.length) return ground;
    const deck = this.map.deckY(tx, tz);
    if (Number.isNaN(deck)) return ground;
    if (t?.type !== 'PATH') return deck;
    const w = this.walkers;
    let best = 0.64,
      y = ground;
    for (let i = 0; i < w.length; i += 3) {
      const d = (w[i]! - x) ** 2 + (w[i + 2]! - z) ** 2;
      if (d < best) {
        best = d;
        y = w[i + 1]!;
      }
    }
    return Math.abs(y - deck) < Math.abs(y - ground) ? deck : ground;
  }

  /** The level something that lies on the road itself belongs on: the ground, or the deck where no road runs below. */
  private roadY(x: number, z: number): number {
    const tx = Math.round(x),
      tz = Math.round(z);
    const t = this.map.tile(tx, tz),
      deck = this.map.deckY(tx, tz);
    return Number.isNaN(deck) || t?.type === 'PATH' ? (t?.y ?? 0) : deck;
  }

  /**
   * A deck goes see-through while it hides a boss, or the tile being hovered for a placement, from the fixed
   * camera. Ordinary enemies pass behind a thin deck in a moment; fading for each of them would make the
   * bridge flicker all wave long, which is worse than the moment out of sight.
   */
  private updateBridges(dt: number): void {
    const w = this.walkers,
      h = this.hover;
    w.length = 0;
    for (const e of this.sim.enemies) if (!e.dead && !e.flying) w.push(e.x, e.y, e.z);
    for (const b of this.bridges) {
      let hide = false;
      // A point `k` below the deck is seen through the deck `k` further along the way the view leans.
      for (const e of this.sim.enemies) {
        if (!e.boss || e.dead || e.flying) continue;
        const k = b.y - (e.y + 0.6);
        if (k < 0.4) continue;
        const px = e.x + k * this.leanX,
          pz = e.z + k * this.leanZ;
        hide ||= px > b.x0 - 0.4 && px < b.x1 + 0.4 && pz > b.z0 - 0.4 && pz < b.z1 + 0.4;
      }
      if (!hide && h && this.placing) {
        const k = b.y - this.roadY(h.x, h.z);
        const hx = h.x + k * this.leanX,
          hz = h.z + k * this.leanZ;
        hide = k > 0.4 && hx > b.x0 - 0.5 && hx < b.x1 + 0.5 && hz > b.z0 - 0.5 && hz < b.z1 + 0.5;
      }
      if (hide) b.hold = this.time + 0.5;
      else if (dt > 0 && this.time < b.hold) hide = true;
      if (hide !== b.faded) {
        b.faded = hide;
        this.ground.fade(b.id, hide);
      }
    }
  }

  towerTop(id: number): number {
    return this.towers.top(id);
  }

  kick(amount: number): void {
    this.shake = Math.max(this.shake, Math.min(amount, this.unitPerPx * MAX_SHAKE_PX));
  }

  /** Scenery, however many props a world has, is merged into the ground batch: no draw call per prop. */
  private buildScenery(sun: Sunlight | undefined): void {
    for (const it of this.map.def.scenery) {
      const g = new Geo();
      const y = this.groundY(it.x, it.z);
      const fn = this.art.scenery[it.type];
      if (fn) fn(g, it, y, this.pal);
      else g.box(it.x, y, it.z, 0.6 * it.scale, 0.6 * it.scale, 0.6 * it.scale, this.pal.cliff);
      // One item may hold a single prop or a whole baked list of them; either way each prop becomes its own
      // object in the batch, standing on its own spot.
      for (const chunk of splitProps(g, !!this.lineMat)) {
        shadeModel(chunk, sun?.tint);
        sun?.cast(chunk);
        this.frame(chunk);
        const px = chunk.cx,
          pz = chunk.cz,
          id = this.ground.add(chunk, 0, 0, 0, px, chunk.minY, pz);
        this.props.push({ id, x: px, z: pz });
        const h = chunk.maxY - chunk.minY;
        if (h > 1.5)
          this.tall.push({
            batch: this.ground,
            id,
            also: null,
            alsoId: -1,
            x: px,
            z: pz,
            y: chunk.minY,
            h,
            w: chunk.width,
            faded: false,
          });
      }
    }
    const mon = this.map.monument;
    const g = new Geo();
    g.at(mon.x, mon.y, mon.z);
    this.art.monument(g, this.pal);
    const chunk = chunkOf(g, !!this.lineMat);
    shadeModel(chunk, sun?.tint);
    sun?.cast(chunk);
    this.frame(chunk);
    this.monId = this.ground.add(chunk, 0, 0, 0, mon.x, mon.y, mon.z);
    this.tall.push({
      batch: this.ground,
      id: this.monId,
      also: null,
      alsoId: -1,
      x: mon.x,
      z: mon.z,
      y: mon.y,
      h: chunk.maxY - mon.y,
      w: chunk.width,
      faded: false,
    });
    // How far Her base reaches in each crack direction, so that cracks sit on its surface whatever its shape.
    for (const a of CRACK_DIRS) {
      const sx = Math.sin(a),
        sz = Math.cos(a);
      let r = 0.2;
      for (let i = 0; i < chunk.pos.length; i += 3)
        if (chunk.pos[i + 1]! - mon.y < 0.26)
          r = Math.max(r, (chunk.pos[i]! - mon.x) * sx + (chunk.pos[i + 2]! - mon.z) * sz);
      this.crackR.push(r);
    }
  }

  private buildEggs(): void {
    this.sim.world.eggs.forEach((egg, i) => {
      const spot = egg.spots[this.sim.eggSpot[i]!]!;
      const g = new Geo();
      g.at(spot.x, spot.y, spot.z);
      const fn = this.art.eggs?.[egg.id];
      if (fn) fn(g, this.pal);
      else g.sphere(0, 0.1, 0, 0.1, this.pal.accent, 6);
      // Batch the occasional glint with the island. Even when all three show they cost no new draw call.
      const star = new Geo().at(spot.x, spot.y + 0.43, spot.z);
      star.box(0, 0, 0, 0.025, 0.24, 0.025, this.pal.high).box(0, 0.1, 0, 0.15, 0.025, 0.025, this.pal.high);
      this.eggs.push({
        hint: this.ground.add(chunkOf(star, false), 0, 0, 0, spot.x, spot.y + 0.54, spot.z),
        id: this.ground.add(chunkOf(g, false), 0, 0, 0, spot.x, spot.y, spot.z),
        x: spot.x,
        z: spot.z,
        shown: false,
        k: 0,
      });
    });
  }

  // ───────────────────────────── assembly and collapse ─────────────────────────────

  /** Where the stage is in its life: assembling, ready to play, collapsing or gone. */
  get phase(): StagePhase {
    return this.assembly.phase;
  }

  /**
   * Build the island block by block: tiles ripple outward from Her tile, props pop in as their tile lands,
   * and Her is set down last. Resolves when it is done; at once under reduced motion. Input is never blocked.
   */
  assemble(): Promise<void> {
    const a = this.assembly;
    if (a.phase === 'assembling') return this.asmDone;
    if (a.phase === 'ready' || this.disposed) return Promise.resolve();
    return this.begin('assembling', ASSEMBLE_SECONDS);
  }

  /** Let the island fall away into the void, rim first. Resolves when nothing is left; at once under reduced motion. */
  collapse(): Promise<void> {
    const a = this.assembly;
    if (a.phase === 'collapsing') return this.asmDone;
    if (a.phase === 'gone' || a.phase === 'hidden' || this.disposed) return Promise.resolve();
    if (a.phase === 'assembling') this.finish();
    this.setPlacing(null);
    this.hover = null;
    this.selected = -1;
    this.figures.hideBosses();
    if (this.animGroup) this.animGroup.visible = false;
    if (this.championMesh) this.championMesh.visible = false;
    return this.begin('collapsing', COLLAPSE_SECONDS);
  }

  private begin(phase: 'assembling' | 'collapsing', seconds: number): Promise<void> {
    const a = this.assembly;
    a.phase = phase;
    a.t = 0;
    this.asmPrev = 0;
    this.asmStart = performance.now();
    if (this.settings.reducedMotion) {
      this.finish();
      return Promise.resolve();
    }
    if (this.animGroup && phase === 'assembling') this.animGroup.visible = false;
    this.asmDone = new Promise<void>((resolve) => {
      this.asmResolve = resolve;
    });
    // The promise must not depend on frames being drawn (a hidden tab draws none).
    this.asmTimer = window.setTimeout(() => this.finish(), seconds * 1000 + 80);
    this.applyTransition();
    return this.asmDone;
  }

  private finish(): void {
    const a = this.assembly;
    if (a.phase !== 'assembling' && a.phase !== 'collapsing') return;
    window.clearTimeout(this.asmTimer);
    a.phase = a.phase === 'assembling' ? 'ready' : 'gone';
    this.dyn = a.phase === 'ready' ? 1 : 0;
    this.intro = 1;
    if (this.animGroup) this.animGroup.visible = a.phase === 'ready';
    if (!this.disposed) {
      this.applyTransition();
      this.applyCamera();
    }
    const done = this.asmResolve;
    this.asmResolve = null;
    done?.();
  }

  /** Pose every block for the current moment of the transition. */
  private applyTransition(): void {
    const a = this.assembly,
      bp = this.bp,
      g = this.ground,
      mist = this.mist;
    for (const t of this.tiles) {
      a.tile(t.x, t.z, t.road, bp);
      g.pose(t.id, bp.dy, bp.s, bp.sy, bp.spin);
      g.tint(t.id, mist[0], mist[1], mist[2], bp.mist * 0.9);
      if (t.water >= 0) this.waterBatch!.pose(t.water, bp.dy, bp.s, bp.sy, bp.spin);
    }
    for (const p of this.props) {
      a.prop(p.x, p.z, bp);
      g.pose(p.id, bp.dy, bp.s, bp.sy, bp.spin);
    }
    a.her(bp);
    g.pose(this.monId, bp.dy, bp.s, bp.sy, bp.spin);
    if (a.phase === 'collapsing') this.dyn = 1 - smooth(clamp01(a.t / 0.25));
    if (a.phase === 'assembling') {
      this.intro = 1 - 0.05 * (1 - outCubic(clamp01(a.t / ASSEMBLE_SECONDS)));
      if (this.animGroup && a.t >= LANDED_SECONDS) this.animGroup.visible = true;
      if (a.herLanded(this.asmPrev)) {
        const m = this.map.monument;
        this.fxs.ring(m.x, m.y, m.z, 0.5, 1.5, 0.6, TINT.dust, 0.5);
        this.fxs.burst(m.x, m.y + 0.05, m.z, 8, TINT.dust, 1.2, 0.5, 0.8, K.chunk, 0.4);
      }
    } else if (a.phase === 'collapsing') this.intro = 1 - 0.04 * inCubic(clamp01(a.t / COLLAPSE_SECONDS));
    this.asmPrev = a.t;
  }

  // ───────────────────────────── camera ─────────────────────────────

  /** Put the camera at an angle. Everything that reads the camera does so through these vectors or its matrices. */
  private stand(a: ViewAngle): void {
    this.angle = a;
    const cp = Math.cos(a.pitch);
    this.camera.position.set(cp * Math.sin(a.yaw), Math.sin(a.pitch), cp * Math.cos(a.yaw)).multiplyScalar(80);
    this.camera.up.set(0, 1, 0);
    this.camera.lookAt(0, 0, 0);
    this.camera.updateMatrixWorld();
    this.camera.getWorldDirection(this.fwd);
    this.right.set(Math.cos(a.yaw), 0, -Math.sin(a.yaw));
    this.upV.crossVectors(this.right, this.fwd).normalize();
    this.upPerY = cp;
    this.leanX = this.fwd.x / this.fwd.y;
    this.leanZ = this.fwd.z / this.fwd.y;
  }

  /** The camera's angles in degrees, and which of the standing places it is (tests and tools). */
  get viewAngle(): { yaw: number; pitch: number; name: string } {
    const name = (Object.keys(VIEWS) as (keyof typeof VIEWS)[]).find((k) => VIEWS[k] === this.angle) ?? 'custom';
    return { yaw: this.angle.yaw / DEG, pitch: this.angle.pitch / DEG, name };
  }

  /** Tests and tools: hold the camera at an angle in degrees (yaw strictly between 0 and 90), or let it choose again. */
  lockView(yaw?: number, pitch?: number): void {
    this.locked =
      yaw === undefined
        ? null
        : {
            yaw: Math.max(1, Math.min(89, yaw)) * DEG,
            pitch: Math.max(15, Math.min(75, pitch ?? VIEWS.iso.pitch / DEG)) * DEG,
          };
    this.resize();
  }

  /**
   * The bands of the window that the interface keeps: `top` and `bottom` bound the free area the island is
   * framed in, and `foot` is the height of the bars along the bottom (what the sky's `--foot` reports).
   */
  private pads(w: number, h: number): { top: number; bottom: number; left: number; right: number; foot: number } {
    const upright = w <= 620 && h > w;
    const safe = safeInsets();
    const side = Math.max(8, w * 0.022);
    // A phone on its side (decision 41): the bars stand down the two sides (148 and 116 px wide, 8 px in and
    // 8 px clear: screens.css), the wave card lies between them along the top, and nothing is along the bottom.
    // The island is framed between the columns and may be as tall as the screen nearly is.
    if (h <= 500 && w > h && !this.sim.practice)
      return { top: 60 + safe.top, bottom: 10 + safe.bottom, left: 164 + safe.left, right: 132 + safe.right, foot: 8 + safe.bottom };
    // The top bar and the tower bar keep their height on a phone, so the margins never shrink below them. The
    // top margin also clears the banner that hangs under the wave card (lower still where the bar wraps on a
    // narrow portrait screen), so the monument's crown is never behind it.
    const top = (upright ? 158 : h <= 500 ? Math.min(96, h * 0.24) : w <= 900 ? 100 : 126) + safe.top;
    // An upright phone has two bars at the bottom, about 207 px together: the island is framed in the free
    // area above them (its fading underside may run beneath). A practice stage keeps its tour card above
    // the bars as well, so the island stands higher still.
    // The bars stand clear of a notch, the iOS home bar or an Android gesture bar, so the margins grow by the same.
    // Between a phone and a desktop the Favour bar lies above the towers (screens.css), 142 px together.
    const stacked = w > 620 && w <= 960 && h > 500;
    // An upright phone's tray is one row while few towers are won (decision 43), 60 px shorter than two.
    const foot = (upright ? Math.min(this.trayRows === 1 ? 147 : 207, h * 0.32) : stacked ? 150 : Math.min(100, Math.max(84, h * 0.19))) + safe.bottom;
    return {
      top,
      bottom: upright && this.sim.practice ? Math.min(330, h * 0.4) : upright ? foot - 7 : foot,
      left: Math.max(side, safe.left),
      right: Math.max(side, safe.right),
      foot,
    };
  }

  /** Pixels per world unit and the framed centre for a camera at `a` in a `w` by `h` window. */
  private layout(a: ViewAngle, w: number, h: number): { unit: number; cx: number; cy: number } {
    const { minX, maxX, minY, maxY } = this.boundsFor(a);
    const { top: padTop, bottom: padBottom, left: padLeft, right: padRight } = this.pads(w, h);
    const usableH = Math.max(120, h - padTop - padBottom),
      usableW = Math.max(120, w - padLeft - padRight);
    const ww = (maxX - minX) * 1.02,
      wh = (maxY - minY) * 1.04;
    const unit = Math.min(usableW / ww, usableH / wh); // pixels per world unit
    return {
      unit,
      cx: (minX + maxX) / 2 + (padRight - padLeft) / unit / 2,
      cy: (minY + maxY) / 2 + ((padBottom - padTop) / unit / 2) * -1,
    };
  }

  /**
   * Device pixels drawn per CSS pixel in a `w` by `h` window: what the screen has, up to the quality tier's cap
   * and its budget of pixels, times the share the session has asked for while frames are slow. Never less than
   * one device pixel per CSS pixel (or the screen's own, if that is less): slowness costs sharpness on a dense
   * screen, it never makes a plain one blurry.
   */
  private pixelRatio(w: number, h: number): number {
    const q = QUALITY[this.settings.quality],
      device = window.devicePixelRatio || 1,
      floor = Math.min(1, device);
    const full = Math.max(floor, Math.min(device, q.dpr, Math.sqrt(q.pixels / Math.max(1, w * h))));
    return Math.max(floor, full * this.resScale);
  }

  /** The tower tray has this many rows on a compact layout; the island is framed above it. */
  setTrayRows(rows: 1 | 2): void {
    if (rows === this.trayRows) return;
    this.trayRows = rows;
    this.resize();
  }

  /** Draw at a share (0.5 to 1) of the tier's resolution: the session lowers it when frames come slowly. */
  setResolutionScale(k: number): void {
    const next = Math.max(0.5, Math.min(1, k));
    if (next === this.resScale) return;
    this.resScale = next;
    const w = this.canvas.clientWidth || window.innerWidth,
      h = this.canvas.clientHeight || window.innerHeight;
    const dpr = this.pixelRatio(w, h);
    if (Math.abs(dpr - this.renderer.getPixelRatio()) < 0.01) return;
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
  }

  /** Device pixels drawn per CSS pixel right now, and the share of the tier's resolution in use. */
  get resolution(): { dpr: number; scale: number } {
    return { dpr: this.renderer.getPixelRatio(), scale: this.resScale };
  }

  /**
   * Fit the whole island as large as the free area between the bars allows. An upright screen has its own
   * camera angle (see `VIEWS`), used when it shows the island larger than the classic diagonal does.
   */
  resize(): void {
    const w = this.canvas.clientWidth || window.innerWidth,
      h = this.canvas.clientHeight || window.innerHeight;
    this.renderer.setPixelRatio(this.pixelRatio(w, h));
    this.renderer.setSize(w, h, false);
    this.skyfx.resize(w, h, this.pads(w, h).foot);
    let a: ViewAngle = this.locked ?? VIEWS.iso,
      fit = this.layout(a, w, h);
    if (!this.locked && !this.art.diagonalOnly && !DIAGONAL_ONLY.has(this.sim.world.id)) {
      const t = h > w ? this.layout(VIEWS.tall, w, h) : fit;
      if (t !== fit && t.unit >= fit.unit * VIEW_GAIN) {
        a = VIEWS.tall;
        fit = t;
      }
    }
    if (a !== this.angle) this.stand(a);
    this.fit = { ...fit, w, h };
    this.halfW = w / fit.unit / 2;
    this.halfH = h / fit.unit / 2;
    this.centre.copy(this.right).multiplyScalar(fit.cx).addScaledVector(this.upV, fit.cy);
    this.applyCamera();
  }

  private applyCamera(): void {
    const z = this.zoom * (1 + this.punch) * this.intro;
    const hw = this.halfW / z,
      hh = this.halfH / z;
    this.panX = Math.max(-this.halfW, Math.min(this.halfW, this.panX));
    this.panY = Math.max(-this.halfH, Math.min(this.halfH, this.panY));
    this.unitPerPx = (hw * 2) / Math.max(1, this.canvas.clientWidth || window.innerWidth);
    const still = this.settings.reducedMotion;
    // Two slow sines rather than noise: the view sways and settles, it never rattles.
    const sx = still ? 0 : Math.sin(this.time * 31) * this.shake,
      sy = still ? 0 : Math.cos(this.time * 27) * this.shake;
    this.camera.left = -hw;
    this.camera.right = hw;
    this.camera.top = hh;
    this.camera.bottom = -hh;
    const perPx = this.unitPerPx;
    this.tmp
      .copy(this.centre)
      .addScaledVector(this.right, this.panX + sx - this.aside.x * perPx)
      .addScaledVector(this.upV, this.panY + sy + this.aside.y * perPx);
    this.camera.position.copy(this.tmp).addScaledVector(this.fwd, -80);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
  }

  /**
   * Ask the island to step aside by so many CSS pixels (right and down positive) while a panel lies over part of
   * it, or back with (0, 0). It eases there over about a third of a second; reduced motion goes at once.
   */
  stepAside(dx: number, dy: number): void {
    this.aside.tx = dx;
    this.aside.ty = dy;
  }

  /** How far the island stands aside at this moment, in CSS pixels. */
  get asideNow(): { x: number; y: number } {
    return { x: this.aside.x, y: this.aside.y };
  }

  /**
   * Where the island is framed at rest (no zoom, no pan, not stepped aside), and the free area between the bars
   * it was framed in, both in CSS pixels.
   */
  restBox(): { island: { left: number; top: number; right: number; bottom: number }; free: { left: number; top: number; right: number; bottom: number } } {
    const { unit, cx, cy, w, h } = this.fit;
    const b = this.boundsFor(this.angle),
      p = this.pads(w, h);
    return {
      island: {
        left: w / 2 + (b.minX - cx) * unit,
        right: w / 2 + (b.maxX - cx) * unit,
        top: h / 2 - (b.maxY - cy) * unit,
        bottom: h / 2 - (b.minY - cy) * unit,
      },
      free: { left: p.left, top: p.top, right: w - p.right, bottom: h - p.bottom },
    };
  }

  /** True when the view is zoomed in past the default fit. */
  get zoomed(): boolean {
    return this.zoom > 1.001;
  }

  /**
   * Zoom by a factor. Given a point on the screen (CSS pixels), whatever is drawn there stays there: the middle
   * of a pinch, or the mouse over a wheel.
   */
  zoomBy(f: number, px?: number, py?: number): void {
    const z0 = this.zoom;
    this.zoom = Math.max(1, Math.min(3.2, this.zoom * f));
    if (px !== undefined && py !== undefined && this.zoom !== z0) {
      const w = this.canvas.clientWidth || window.innerWidth,
        h = this.canvas.clientHeight || window.innerHeight;
      const unit = (w / (this.halfW * 2)) * z0,
        keep = 1 - z0 / this.zoom;
      this.panX += ((px - w / 2) / unit) * keep;
      this.panY -= ((py - h / 2) / unit) * keep;
    }
    if (this.zoom === 1) this.panX = this.panY = 0;
    this.applyCamera();
  }

  /** Screenshots and tests: centre the view on a world point at a given zoom (1 is the whole island). */
  focus(x: number, y: number, z: number, zoom: number): void {
    this.zoom = Math.max(1, Math.min(8, zoom));
    this.tmp.set(x, y, z);
    this.panX = this.tmp.dot(this.right) - this.centre.dot(this.right);
    this.panY = this.tmp.dot(this.upV) - this.centre.dot(this.upV);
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
    return {
      x: (this.tmp.x * 0.5 + 0.5) * this.canvas.clientWidth,
      y: (-this.tmp.y * 0.5 + 0.5) * this.canvas.clientHeight,
    };
  }

  /**
   * The tile under a pointer, testing elevation planes from the top down. Bridge decks are not tiles: a
   * pointer over a deck picks the ground seen through it, so decks never block a placement.
   */
  pickTile(clientX: number, clientY: number): { x: number; z: number } | null {
    const rect = this.canvas.getBoundingClientRect();
    const nx = ((clientX - rect.left) / rect.width) * 2 - 1,
      ny = -(((clientY - rect.top) / rect.height) * 2 - 1);
    const o = this.tmp.set(nx, ny, -1).unproject(this.camera);
    const ox = o.x,
      oy = o.y,
      oz = o.z;
    for (let level = 8; level >= 0; level--) {
      // A ray aimed at the exact centre of a tile crosses every half level on a tile corner, where rounding
      // would pick any of four columns. Sampling a hair further along the ray settles it on the column the
      // ray is entering, which is the one the eye sees.
      const y = level * 0.5,
        k = (y - oy) / this.fwd.y + 1e-3;
      const x = Math.round(ox + this.fwd.x * k),
        z = Math.round(oz + this.fwd.z * k);
      const t = this.map.tile(x, z);
      // At or above this level means the ray has met the column: its top, or on tall ground its near wall.
      if (t && t.type !== 'VOID' && t.y >= y - 2e-3) return { x, z };
    }
    return null;
  }

  private get curiositiesActive(): boolean {
    return this.sim.canFindEggs && !this.paused();
  }

  /** Index of a visible easter egg within a few pixels of the pointer, or -1. */
  pickEgg(clientX: number, clientY: number): number {
    if (!this.curiositiesActive) return -1;
    const rect = this.canvas.getBoundingClientRect();
    for (let i = 0; i < this.eggs.length; i++) {
      if (this.sim.eggsFound[i] || !this.eggs[i]!.shown) continue;
      const s = this.sim.world.eggs[i]!.spots[this.sim.eggSpot[i]!]!;
      const p = this.toScreen(s.x, s.y + 0.12, s.z);
      if (Math.hypot(p.x - (clientX - rect.left), p.y - (clientY - rect.top)) < Math.max(18, 14 * this.zoom))
        return i;
    }
    return -1;
  }

  /** The living enemy drawn nearest a pointer, within reach of a fingertip, or null (practice stages). */
  pickEnemy(clientX: number, clientY: number): Enemy | null {
    const rect = this.canvas.getBoundingClientRect();
    const px = clientX - rect.left,
      py = clientY - rect.top;
    let best: Enemy | null = null,
      bd = Math.max(24, 20 * this.zoom);
    for (const e of this.sim.enemies) {
      if (e.dead) continue;
      const p = this.toScreen(e.x, e.y + (e.kind === 'brute' ? 0.6 : 0.35), e.z);
      const d = Math.hypot(p.x - px, p.y - py);
      if (d < bd) {
        bd = d;
        best = e;
      }
    }
    return best;
  }

  /** Screen position of an egg (tests and the Treasure Nose shimmer). */
  eggScreen(i: number): { x: number; y: number; visible: boolean } {
    const s = this.sim.world.eggs[i]!.spots[this.sim.eggSpot[i]!]!;
    return { ...this.toScreen(s.x, s.y + 0.12, s.z), visible: this.curiositiesActive && this.eggs[i]!.shown };
  }

  // ───────────────────────────── placement aids ─────────────────────────────

  /** Show or hide the placement ghost and buildable-tile tint. */
  setPlacing(id: TowerId | null, waterOnly = false): void {
    this.placing = id;
    this.waterOnly = !!id && waterOnly;
    this.buildable.length = 0;
    this.floatable.length = 0;
    if (id) {
      const fp = TOWERS[id].footprint,
        floats = !!TOWERS[id].water;
      for (const t of this.map.tiles) {
        // The tile decides (decision 39): land takes the tower itself, open water its water form if it has one.
        const land = this.map.buildable(t.x, t.z, 1);
        if (
          (land ? this.waterOnly : !floats || !this.map.floatable(t.x, t.z, 1)) ||
          this.sim.towerAt(t.x, t.z) >= 0 ||
          this.buildable.length + this.floatable.length >= 420 * 3
        )
          continue;
        const want = land ? 'land' : 'water';
        if (
          fp === 2 &&
          !(
            this.sim.siteFor(id, t.x, t.z) === want ||
            this.sim.siteFor(id, t.x - 1, t.z) === want ||
            this.sim.siteFor(id, t.x, t.z - 1) === want ||
            this.sim.siteFor(id, t.x - 1, t.z - 1) === want
          )
        )
          continue;
        if (land) this.buildable.push(t.x, t.y + 0.015, t.z);
        else this.floatable.push(t.x, t.y - WATER_DROP + 0.06, t.z);
      }
    }
    if (!id && this.ghost) {
      this.dropGhost();
      this.ghostKey = '';
    }
    this.invalid.visible = false;
  }

  private dropGhost(): void {
    if (!this.ghost) return;
    this.scene.remove(this.ghost);
    this.ghost.traverse((o) => {
      if (o instanceof THREE.Mesh) o.geometry.dispose();
    });
    this.ghost = null;
  }

  /**
   * A pond that lies below its banks hides whatever floats in it from the fixed camera. The bank tiles between a
   * water form (or the ghost of one) and the camera go see-through for as long as it is there (decision 39), the
   * way a bridge deck does for a boss.
   */
  private updateBanks(): void {
    const want = this.banksNext;
    want.clear();
    for (const t of this.sim.towers) if (t.water) this.banksOf(t.x, t.z, TOWERS[t.def].footprint, want);
    const h = this.hover;
    if (this.placing && h && this.sim.siteFor(this.placing, h.x, h.z) === 'water') this.banksOf(h.x, h.z, TOWERS[this.placing].footprint, want);
    for (const id of this.banks) if (!want.has(id)) this.ground.fade(id, false);
    for (const id of want) if (!this.banks.has(id)) this.ground.fade(id, true);
    this.banksNext = this.banks;
    this.banks = want;
  }

  /** The tiles on the camera's side of a footprint on water that stand well above that water. */
  private banksOf(x: number, z: number, fp: number, out: Set<number>): void {
    const water = this.topOf(x, z);
    const nx = this.leanX >= 0 ? x + fp : x - 1,
      nz = this.leanZ >= 0 ? z + fp : z - 1;
    const add = (tx: number, tz: number): void => {
      const tl = this.map.tile(tx, tz);
      if (!tl || tl.type === 'WATER' || tl.type === 'VOID' || this.topOf(tx, tz) - water < BANK_HIDES) return;
      const o = this.tileAt.get(tx * 1000 + tz);
      if (o) out.add(o.id);
    };
    for (let i = 0; i < fp; i++) {
      add(nx, z + i);
      add(x + i, nz);
    }
    add(nx, nz);
  }

  private updateAids(dt: number): void {
    const sim = this.sim,
      ease = 1 - Math.pow(0.00002, dt || 1 / 60),
      still = this.settings.reducedMotion;
    let ringAt: { x: number; y: number; z: number; r: number } | null = null;
    if (this.placing && this.hover) {
      const def = TOWERS[this.placing],
        off = (def.footprint - 1) / 2;
      const { x, z } = this.hover;
      // The ghost is what would be built: over water, the tower's water form riding at the water's level.
      const site = sim.siteFor(this.placing, x, z),
        afloat = site === 'water';
      const ok = site !== null && (afloat || !this.waterOnly);
      const y = this.groundY(x, z) - (afloat ? WATER_DROP : 0);
      const key = afloat ? `${this.placing}:w` : this.placing;
      if (this.ghostKey !== key) {
        this.dropGhost();
        this.ghost = this.towers.ghost(this.placing, this.ghostMat, afloat);
        this.ghost.position.set(x + off, y, z + off);
        this.scene.add(this.ghost);
        this.ghostKey = key;
        this.ghostK = 0;
      }
      // The ghost glides between tiles and settles in with a small rise; it never snaps.
      const gh = this.ghost!;
      this.ghostK += (1 - this.ghostK) * ease;
      gh.visible = ok;
      if (still || !ok) gh.position.set(x + off, y, z + off);
      else
        gh.position.set(
          gh.position.x + (x + off - gh.position.x) * ease,
          gh.position.y + (y - gh.position.y) * ease,
          gh.position.z + (z + off - gh.position.z) * ease,
        );
      gh.scale.setScalar(still ? 1 : 0.85 + 0.15 * this.ghostK);
      this.invalid.visible = !ok;
      this.invalid.position.set(x + off, y + 0.03, z + off);
      this.invalid.scale.setScalar(def.footprint);
      if (ok) {
        const high = this.map.tile(x, z)?.type === 'HIGH',
          base = towerStats(def, 0, afloat);
        ringAt = {
          x: gh.position.x,
          y: gh.position.y,
          z: gh.position.z,
          r: (base.range ?? base.aura ?? 0) * (high ? 1.15 : 1) * (1 + sim.boost('keenSight')),
        };
      }
    } else if (this.selected >= 0) {
      const t = sim.tower(this.selected);
      if (t)
        ringAt = {
          x: t.cx,
          y: this.groundY(t.x, t.z),
          z: t.cz,
          r: sim.towerRange(t, t.stats.range ?? t.stats.aura ?? 0),
        };
    }
    // The range ring opens out from the tower and its radius eases when an upgrade changes it.
    const show = !!ringAt && ringAt.r > 0 && this.assembly.phase === 'ready';
    if (show && ringAt) {
      if (!this.rangeRing.visible) {
        this.ringK = still ? 1 : 0;
        this.ringR = ringAt.r;
      }
      this.ringK += (1 - this.ringK) * ease;
      this.ringR += (ringAt.r - this.ringR) * ease;
      this.drapeRing(ringAt.x, ringAt.y, ringAt.z, this.ringR * (0.8 + 0.2 * this.ringK));
      (this.rangeRing.material as THREE.MeshBasicMaterial).opacity = 0.35 * this.ringK;
    }
    this.rangeRing.visible = show;
    // Occlusion fade: tall things in front of the hovered tile go translucent while hovering or placing.
    const h = this.hover;
    const hs = h ? this.toScreen(h.x, this.groundY(h.x, h.z), h.z) : null;
    const px = this.canvas.clientWidth / (this.camera.right - this.camera.left);
    // Nearer the camera along the ground, whichever way it has been turned.
    const nearX = Math.sin(this.angle.yaw),
      nearZ = Math.cos(this.angle.yaw);
    for (const list of [this.tall, this.towers.tall])
      for (const o of list) {
        let fade = false;
        if (h && hs && (o.x - h.x) * nearX + (o.z - h.z) * nearZ > 0.35) {
          const b = this.toScreen(o.x, o.y, o.z);
          fade =
            Math.abs(hs.x - b.x) < (o.w * 0.75 + 0.5) * px &&
            hs.y < b.y + 0.3 * px &&
            hs.y > b.y - (o.h * this.upPerY + 0.6) * px;
        }
        if (fade !== o.faded) {
          o.faded = fade;
          o.batch.fade(o.id, fade);
          o.also?.fade(o.alsoId, fade);
        }
      }
  }

  // ───────────────────────────── events ─────────────────────────────

  /** React to what the simulation reported this frame. */
  handle(events: SimEvent[]): void {
    this.frameEvents = this.frameEvents.length ? this.frameEvents.concat(events) : events;
    this.fxs.handle(events);
    this.figures.handle(events);
    this.towers.handle(events);
    const still = this.settings.reducedMotion;
    for (const e of events) {
      switch (e.type) {
        case 'hit':
          if (this.settings.damageNumbers && e.v >= 1) {
            this.numbers ??= new DamageNumbers(this.canvas);
            const p = this.toScreen(e.x, this.groundY(e.x, e.z) + 1.1, e.z);
            this.numbers.show(e.id, e.v, p.x, p.y, this.time, still);
          }
          break;
        case 'bossEnter':
          // The camera eases a little closer and back; the sky dims and a soft curtain closes in for a boss.
          if (!still) this.punch = e.v ? 0.06 : 0.02;
          this.sky.classList.toggle('dark', !!e.v);
          if (e.v) this.veil.style.opacity = '1';
          if (!still) this.ripple = { t: 0, x: e.x, z: e.z };
          break;
        case 'leak':
          this.leakFlash = 0.7;
          break;
        case 'defeat':
          this.veil.style.opacity = '0';
          break;
      }
    }
  }

  // ───────────────────────────── per-frame ─────────────────────────────

  /**
   * Lay the range ring on the ground: each short arc takes the height of the tile beneath it, so on a raised
   * tile the ring steps down the terraces with the land instead of floating out level with the tower's base.
   * Past the rim it keeps the base height.
   */
  private drapeRing(cx: number, cy: number, cz: number, r: number): void {
    const pos = this.rangeRing.geometry.getAttribute('position') as THREE.BufferAttribute,
      a = pos.array as Float32Array;
    for (let i = 0; i < RING_SEGMENTS; i++) {
      const a0 = (i / RING_SEGMENTS) * Math.PI * 2,
        a1 = ((i + 1) / RING_SEGMENTS) * Math.PI * 2,
        am = (a0 + a1) / 2;
      const top = this.topOf(Math.round(cx + Math.cos(am) * r), Math.round(cz + Math.sin(am) * r));
      const y = (Number.isNaN(top) ? cy : top) + 0.05;
      let o = i * 12;
      for (const [ang, k] of [[a0, 0.97], [a1, 0.97], [a0, 1], [a1, 1]] as const) {
        a[o++] = cx + Math.cos(ang) * r * k;
        a[o++] = y;
        a[o++] = cz + Math.sin(ang) * r * k;
      }
    }
    pos.needsUpdate = true;
  }

  /**
   * While a door tile is hovered or under the keyboard cursor, a faint dotted line runs to its twin, so which
   * door leads where never has to be read from the marks alone. The dots walk towards the way out.
   */
  private drawDoorHint(): void {
    const h = this.hover,
      door = h ? this.map.doorAt(h.x, h.z) : undefined;
    if (!door) return;
    const p = door.portal,
      d = this.d,
      ink = lin(SIGNAL.ink);
    const dx = p.bx - p.ax,
      dz = p.bz - p.az,
      len = Math.hypot(dx, dz),
      n = Math.max(2, Math.round(len * 2.2));
    const march = this.settings.reducedMotion ? 0 : (this.time * 0.8) % 1;
    d.rotation.set(0, 0, 0);
    for (let i = 0; i < n; i++) {
      const u = (i + march) / n,
        x = p.ax + dx * u,
        z = p.az + dz * u;
      // Lifted a little over whatever lies between the two doors, so the line is one arc and never dives into a wall.
      d.position.set(x, Math.max(this.groundY(x, z), p.ay + (p.by - p.ay) * u) + 0.08 + Math.sin(Math.PI * u) * 0.5, z);
      d.scale.setScalar((0.07 + 0.05 * Math.sin(Math.PI * u)) * this.dyn);
      d.updateMatrix();
      this.soft.put(SOFT.disc, d.matrix, ink, 0.55);
    }
    for (const [x, y, z] of [[p.ax, p.ay, p.az], [p.bx, p.by, p.bz]] as const) {
      d.position.set(x, y + 0.05, z);
      d.scale.setScalar(0.62 * this.dyn);
      d.updateMatrix();
      this.soft.put(SOFT.ringThin, d.matrix, ink, 0.6);
    }
    d.scale.setScalar(1);
  }

  /** Rubble, boulders and any other lingering area, drawn from the shared pools. */
  private drawZones(): void {
    const d = this.d,
      fx = this.fx,
      cliff = lin(this.pal.cliff),
      dark = lin(shiftHex(this.pal.cliff, -0.25));
    for (const zn of this.sim.zones) {
      const y = this.roadY(zn.x, zn.z);
      if (zn.kind === 'boulder') {
        d.position.set(zn.x, y + 0.5, zn.z);
        d.rotation.set(0, 0, -(zn.x + zn.z) * 2);
        d.scale.setScalar(3 * this.dyn);
        d.updateMatrix();
        fx.put(FX.stone, d.matrix, cliff);
        continue;
      }
      const rubble = zn.kind === 'rubble';
      if (!rubble) {
        d.position.set(zn.x, y + 0.03, zn.z);
        d.rotation.set(0, 0, 0);
        d.scale.setScalar(zn.r * this.dyn);
        d.updateMatrix();
        this.soft.put(SOFT.disc, d.matrix, dark, 0.3);
      }
      for (let i = 0; i < 7; i++) {
        const a = i * 2.4 + zn.id,
          r = (0.2 + (i % 3) * 0.3) * zn.r;
        d.position.set(zn.x + Math.cos(a) * r, y + 0.05, zn.z + Math.sin(a) * r);
        d.rotation.set(0, a, 0);
        d.scale.set(2 * this.dyn, (0.9 + (i % 2) * 0.9) * this.dyn, 2 * this.dyn);
        d.updateMatrix();
        fx.put(FX.chunk, d.matrix, rubble ? cliff : dark);
      }
    }
    d.rotation.set(0, 0, 0);
  }

  private drawChampion(): void {
    const c = this.sim.champion;
    if (c && !this.championMesh) {
      const g = new Geo();
      if (this.art.champion) this.art.champion(g, this.pal);
      else {
        g.box(-0.1, 0, 0, 0.12, 0.4, 0.14, this.pal.cliff).box(0.1, 0, 0, 0.12, 0.4, 0.14, this.pal.cliff);
        g.box(0, 0.4, 0, 0.42, 0.55, 0.26, this.pal.accent)
          .sphere(0, 1.12, 0, 0.15, this.pal.high, 6)
          .cone(0, 1.22, 0, 0.16, 0.3, this.pal.accent, 6);
        g.box(0.3, 0.1, 0.1, 0.05, 1.5, 0.05, this.pal.cliff);
      }
      shadeModel(g, shadowTint(this.sim.world.id));
      this.championMesh = new THREE.Mesh(g.build(), flatMaterial());
      this.scene.add(this.championMesh);
    }
    if (this.championMesh) {
      this.championMesh.visible = !!c && this.assembly.phase === 'ready';
      if (c) this.championMesh.position.set(c.x, c.y, c.z);
    }
  }

  /** Cracks spread over Her base as lives fall past 75%, 50% and 25% (§5.7). */
  private drawCracks(): void {
    const sim = this.sim,
      f = sim.maxLives > 0 ? sim.lives / sim.maxLives : 1;
    const level = f <= 0.25 ? 3 : f <= 0.5 ? 2 : f <= 0.75 ? 1 : 0;
    if (!level || this.assembly.phase !== 'ready') return;
    const m = this.map.monument,
      d = this.d,
      c = lin(shiftHex(this.pal.cliff, -0.42));
    for (let i = 0; i < level * 2; i++) {
      const a = CRACK_DIRS[i]!,
        r = this.crackR[i]! + 0.008;
      d.position.set(m.x + Math.sin(a) * r, m.y + 0.01, m.z + Math.cos(a) * r);
      d.rotation.set(0, a, 0);
      d.scale.setScalar(1 + (i % 3) * 0.3);
      d.updateMatrix();
      this.fx.put(FX.crack, d.matrix, c);
    }
    d.rotation.set(0, 0, 0);
  }

  private updateEggs(dt: number): void {
    const active = this.curiositiesActive;
    if (active) this.eggSeconds += dt;
    const hint = this.sim.config.boosts.treasureNose === BOOSTS.treasureNose.values.length ||
      (this.sim.config.difficulty === 'superEasy' && this.eggSeconds >= ECONOMY.eggHintSeconds);
    const bp = this.bp,
      ready = this.assembly.phase === 'ready',
      ease = 1 - Math.pow(0.0005, dt || 1 / 60);
    this.sim.world.eggs.forEach((egg, i) => {
      const o = this.eggs[i]!,
        cycle = egg.cycle;
      o.shown = active && (!cycle || (this.time + i * 2.3) % (cycle[0] + cycle[1]) < cycle[0]);
      // Hide at once on pause, even in the middle of a fade.
      o.k = !active || this.settings.reducedMotion ? (o.shown ? 1 : 0) : o.k + ((o.shown ? 1 : 0) - o.k) * ease;
      const glint = hint && ready && o.shown && !this.sim.eggsFound[i]
        ? (this.settings.reducedMotion ? 0.65 : Math.pow(Math.max(0, Math.sin(this.eggSeconds * 1.4 + i * 2)), 8)) : 0;
      this.ground.pose(o.hint, 0, glint, glint);
      let s = o.k < 0.01 ? 0 : o.k > 0.99 ? 1 : o.k,
        dy = 0;
      if (!ready) {
        this.assembly.prop(o.x, o.z, bp);
        s *= bp.s;
        dy = bp.dy;
      }
      this.ground.pose(o.id, dy, s, s);
    });
  }

  /** The path ripples outward from where a boss steps onto it (§5.7). */
  private updateRipple(dt: number): void {
    const r = this.ripple;
    if (!r || this.assembly.phase !== 'ready') return;
    r.t += dt;
    const done = r.t > 3.2;
    for (const t of this.tiles) {
      if (!t.road) continue;
      const dist = Math.hypot(t.x - r.x, t.z - r.z);
      const u = (r.t * 7 - dist) / 1.6;
      this.ground.pose(t.id, done ? 0 : 0.1 * bump(u) * Math.max(0, 1 - dist / 16), 1, 1);
    }
    if (done) this.ripple = null;
  }

  /** Draw one frame. `dt` is seconds of game time since the last frame (0 while paused). */
  render(dt: number): void {
    if (this.disposed) return;
    this.time += dt;
    const a = this.assembly;
    if (a.phase === 'assembling' || a.phase === 'collapsing') {
      // The transition runs on the wall clock so that it takes the same time paused or at triple speed.
      a.t = (performance.now() - this.asmStart) / 1000;
      if (a.t >= (a.phase === 'assembling' ? ASSEMBLE_SECONDS : COLLAPSE_SECONDS)) this.finish();
      else {
        this.applyTransition();
        this.applyCamera();
      }
    }
    this.punch *= Math.pow(0.02, dt);
    this.shake *= Math.pow(0.001, dt);
    // Stepping aside runs by the frame, not by `dt`, so that it still moves while the stage is paused.
    const sd = this.aside;
    const moving = sd.x !== sd.tx || sd.y !== sd.ty;
    if (moving) {
      // By the clock, not by the frame: about a third of a second however slowly frames come, so that a tap
      // made half a second after a panel closes finds the island where it belongs on any machine.
      const nowMs = performance.now(),
        frames = Math.min(30, Math.max(1, (nowMs - this.asideAt) / 16.7));
      const k = this.settings.reducedMotion ? 1 : 1 - Math.pow(0.72, frames);
      sd.x += (sd.tx - sd.x) * k;
      sd.y += (sd.ty - sd.y) * k;
      if (Math.abs(sd.tx - sd.x) < 0.3) sd.x = sd.tx;
      if (Math.abs(sd.ty - sd.y) < 0.3) sd.y = sd.ty;
    }
    this.asideAt = performance.now();
    if (moving || this.punch > 0.0005 || this.shake > 0.0005) this.applyCamera();
    if (this.water) this.water.uniforms.t!.value = this.settings.reducedMotion ? 0 : this.time;

    const d = this.d,
      soft = this.soft,
      fx = this.fx;
    soft.begin();
    fx.begin();
    if (a.phase !== 'gone' && a.phase !== 'hidden') {
      if (this.buildable.length) {
        const white: RGB = [1, 1, 1],
          breathe = 0.2 + 0.05 * this.fxs.pulse(2.4);
        d.rotation.set(0, 0, 0);
        d.scale.setScalar(0.92);
        for (let i = 0; i < this.buildable.length; i += 3) {
          d.position.set(this.buildable[i]!, this.buildable[i + 1]!, this.buildable[i + 2]!);
          d.updateMatrix();
          soft.put(SOFT.quad, d.matrix, white, breathe);
        }
        d.scale.setScalar(1);
      }
      if (this.floatable.length) {
        // Open water that would take the tower's water form: a round buoy-mark on the water where land shows a square, so
        // the two are told apart by shape as well as by where they lie.
        const pale: RGB = [1, 1, 1],
          breathe = 0.5 + 0.1 * this.fxs.pulse(2.4);
        d.rotation.set(0, 0, 0);
        d.scale.setScalar(0.34);
        for (let i = 0; i < this.floatable.length; i += 3) {
          d.position.set(this.floatable[i]!, this.floatable[i + 1]!, this.floatable[i + 2]!);
          d.updateMatrix();
          soft.put(SOFT.buoy, d.matrix, pale, breathe);
        }
        d.scale.setScalar(1);
      }
      this.fxs.drawDecals(dt);
      this.towers.sync(dt, this.tilePose);
      this.figures.sync(dt);
      this.drawZones();
      if (this.map.portals.length) this.drawDoorHint();
      this.fxs.drawShots();
      this.fxs.drawAir(dt);
      this.drawCracks();
    }
    soft.end();
    fx.end();
    if (this.figures.bossGone) {
      this.figures.bossGone = false;
      this.sky.classList.remove('dark');
      this.veil.style.opacity = '0';
    }
    // The sky's layers follow the camera by a few pixels each, the far ones least (the boss punch included,
    // the opening zoom not: the sky holds its place while the island is built and while it falls away).
    this.skyfx.update(this.panX / this.unitPerPx, this.panY / this.unitPerPx, this.zoom * (1 + this.punch));
    this.drawChampion();
    this.animator?.(this.time, dt, this.frameEvents);
    if (this.frameEvents.length) this.frameEvents = [];
    this.updateAids(dt);
    this.updateBanks();
    if (this.bridges.length) this.updateBridges(dt);
    this.updateRipple(dt);
    this.updateEggs(dt);
    if (this.leakFlash > 0) {
      // Her whole figure flushes vermilion and eases back; no blinking.
      this.leakFlash = Math.max(0, this.leakFlash - dt);
      const v = lin(SIGNAL.vermilion),
        k = this.leakFlash / 0.7;
      this.ground.tint(this.monId, v[0], v[1], v[2], 0.6 * k * k);
    }
    this.ground.flush();
    this.waterBatch?.flush();
    this.renderer.render(this.scene, this.camera);
    this.drawCalls = this.renderer.info.render.calls;
  }

  dispose(): void {
    this.disposed = true;
    this.finish();
    window.clearTimeout(this.asmTimer);
    this.asmResolve?.();
    this.skyfx.dispose();
    this.veil.remove();
    this.grain?.remove();
    this.numbers?.dispose();
    this.scene.traverse((o) => {
      // Points too: Norse's snowfall is one, and its geometry used to be left on the graphics card.
      if (o instanceof THREE.Mesh || o instanceof THREE.LineSegments || o instanceof THREE.Points) {
        o.geometry.dispose();
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) if (m !== flatMaterial()) m.dispose();
      }
    });
    this.figures.dispose();
    this.fadedMat.dispose();
    this.ghostMat.dispose();
    // The renderer belongs to the canvas, not to this stage (see rendererFor): give back what this stage's
    // draw lists hold and leave an empty frame behind.
    this.renderer.renderLists.dispose();
    this.renderer.clear();
  }
}

const RENDERERS = new WeakMap<HTMLCanvasElement, THREE.WebGLRenderer>();

/**
 * One renderer per canvas for the life of the page. A canvas only ever has one GL context, so a renderer
 * built for each stage shared it anyway: each new one inherited the last one's pixel-store flags (the browser
 * warned about them on its first 3D texture), and the old ones were never collected, about 150 kB a stage.
 * Antialiasing is fixed when the context is first made, as it always was.
 */
function rendererFor(canvas: HTMLCanvasElement, antialias: boolean): THREE.WebGLRenderer {
  let r = RENDERERS.get(canvas);
  if (!r) {
    r = new THREE.WebGLRenderer({ canvas, antialias, alpha: true, powerPreference: 'high-performance' });
    RENDERERS.set(canvas, r);
    // A phone takes the graphics context away when memory runs short or the page has been in the background a
    // long while. three.js stops drawing and rebuilds everything when it comes back; the game needs to know so
    // that nothing marches on unseen in between.
    canvas.addEventListener('webglcontextlost', () => tellPicture(true));
    canvas.addEventListener('webglcontextrestored', () => tellPicture(false));
  }
  return r;
}

let probe: HTMLDivElement | null = null;
/**
 * The safe-area insets in CSS pixels beyond the 8 px every bar keeps anyway (0 on a plain rectangle of a screen).
 * CSS knows them as `env()` values only, so a hidden element carries them as padding and is read back.
 */
function safeInsets(): { top: number; right: number; bottom: number; left: number } {
  if (!probe) {
    probe = document.createElement('div');
    probe.style.cssText =
      'position:fixed;visibility:hidden;pointer-events:none;width:0;height:0;' +
      'padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)';
    document.body.appendChild(probe);
  }
  const cs = getComputedStyle(probe);
  const over = (v: string): number => Math.max(0, (parseFloat(v) || 0) - 8);
  return { top: over(cs.paddingTop), right: over(cs.paddingRight), bottom: over(cs.paddingBottom), left: over(cs.paddingLeft) };
}

const pictureListeners = new Set<(lost: boolean) => void>();
let pictureGone = false;
function tellPicture(lost: boolean): void {
  pictureGone = lost;
  for (const fn of [...pictureListeners]) fn(lost);
}
/** True while the browser has taken the WebGL context away. */
export const pictureLost = (): boolean => pictureGone;
/** Hear when the WebGL context is lost (`true`) and when it is back (`false`). Returns the way to stop listening. */
export function onPicture(fn: (lost: boolean) => void): () => void {
  pictureListeners.add(fn);
  return () => pictureListeners.delete(fn);
}

/**
 * The plain bridge every world gets unless it draws its own: a thin deck exactly as wide as the road and as
 * bare (no kerb, so road, stair and deck read as one ribbon), corbelled out from each abutment, with a slim
 * pier wherever the ground below is neither road nor water. Thin on purpose: from the fixed camera a deck
 * hides whatever lies up-screen of it.
 */
export function defaultBridge(g: Geo, span: BridgeSpan, pal: Palette): void {
  const x = span.along === 'x',
    n = span.tiles.length;
  for (const t of span.tiles) g.box(t.x, t.y - 0.14, t.z, 1, 0.14, 1, shiftHex(pal.cliff, 0.03), true, pal.path);
  span.tiles.forEach((t, i) => {
    // Corbels step out from the abutment under each end of the deck.
    for (const end of [0, n - 1]) {
      if (i !== end) continue;
      const dir = (end === 0 ? -1 : 1) * (n === 1 ? 0 : 1),
        sides = n === 1 ? [-1, 1] : [dir];
      for (const sd of sides)
        for (let k = 0; k < 3; k++) {
          const len = 0.36 - k * 0.11,
            off = sd * (0.5 - len / 2);
          g.box(t.x + (x ? off : 0), t.y - 0.14 - 0.1 * (k + 1), t.z + (x ? 0 : off), x ? len : 0.7, 0.1, x ? 0.7 : len, pal.cliff, true);
        }
    }
    const open = t.under === 'PATH' || t.under === 'ENTRANCE' || t.under === 'WATER' || t.under === 'VOID';
    if (!open && !Number.isNaN(t.ground) && i % 2 === (n > 2 ? 0 : 1))
      g.box(t.x, t.ground, t.z, 0.2, t.y - 0.14 - t.ground, 0.2, pal.cliff);
  });
}

const RING_SEGMENTS = 96;
/** The range ring: separate short arcs, four vertices each, positioned in world space by `drapeRing`. */
function ringGeometry(): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry(),
    index: number[] = [];
  for (let i = 0; i < RING_SEGMENTS; i++) index.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3);
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(RING_SEGMENTS * 12), 3));
  g.setIndex(index);
  return g;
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
