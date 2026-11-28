import type { Palette } from '../../data/types';
import { Geo } from '../geo';

/**
 * A boss model: a few named parts the animator can move. Local space faces +z, feet at y = 0, about
 * 1.2 (mini-boss) to 2.2 (boss) units tall. `pose` is called every frame with phase 0..1 of the idle loop
 * and the wind-up amount 0..1 of an ability, and positions the parts (signature idle and attack, §5.5).
 */
export interface BossPart {
  geo: Geo;
  x: number;
  y: number;
  z: number;
}
export interface BossModel {
  parts: Record<string, BossPart>;
  pose?(
    parts: Record<
      string,
      { position: { x: number; y: number; z: number }; rotation: { x: number; y: number; z: number } }
    >,
    idle: number,
    windup: number,
  ): void;
}
export type BossBuilder = (pal: Palette, big: boolean) => BossModel;

/** Generic blocky giant used until a boss has its own builder. */
const generic: BossBuilder = (pal, big) => {
  const k = big ? 1.8 : 1.1;
  const body = new Geo(),
    head = new Geo(),
    armL = new Geo(),
    armR = new Geo();
  body
    .box(-0.2 * k, 0, 0, 0.22 * k, 0.45 * k, 0.26 * k, pal.enemyTrim)
    .box(0.2 * k, 0, 0, 0.22 * k, 0.45 * k, 0.26 * k, pal.enemyTrim);
  body.box(0, 0.45 * k, 0, 0.8 * k, 0.6 * k, 0.5 * k, pal.enemy);
  head
    .box(0, 0, 0, 0.36 * k, 0.32 * k, 0.34 * k, pal.enemy)
    .pyramid(0, 0.32 * k, 0, 0.4 * k, 0.2 * k, 0.38 * k, pal.enemyTrim);
  armL.box(0, -0.5 * k, 0, 0.2 * k, 0.55 * k, 0.22 * k, pal.enemy);
  armR.box(0, -0.5 * k, 0, 0.2 * k, 0.55 * k, 0.22 * k, pal.enemy);
  return {
    parts: {
      body: { geo: body, x: 0, y: 0, z: 0 },
      head: { geo: head, x: 0, y: 1.05 * k, z: 0.02 },
      armL: { geo: armL, x: -0.52 * k, y: 1.02 * k, z: 0 },
      armR: { geo: armR, x: 0.52 * k, y: 1.02 * k, z: 0 },
    },
    pose(p, idle, windup) {
      const s = Math.sin(idle * Math.PI * 2);
      p.head!.position.y = 1.05 * k + s * 0.02 * k;
      p.armL!.rotation.x = s * 0.25 - windup * 1.6;
      p.armR!.rotation.x = -s * 0.25 - windup * 1.6;
    },
  };
};

const BUILDERS: Record<string, BossBuilder> = {};

/** Register a boss builder under its BossDef id. */
export function registerBoss(id: string, b: BossBuilder): void {
  BUILDERS[id] = b;
}

export function bossModel(id: string, pal: Palette, big: boolean): BossModel {
  return (BUILDERS[id] ?? generic)(pal, big);
}
