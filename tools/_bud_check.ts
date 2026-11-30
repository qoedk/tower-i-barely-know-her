import { budapest as w } from '../src/data/worlds/budapest';
import { GameMap, mapStats, wideRoad } from '../src/sim/map';
const BAR = { apart: 12, beside: 2 };
function roadShape(points: readonly (readonly [number, number])[]) {
  const tiles: [number, number][] = [];
  let corners = 0, straight = 0, run = 0, last: [number, number] | null = null;
  for (let i = 0; i + 1 < points.length; i++) {
    const [ax, az] = points[i]!, [bx, bz] = points[i + 1]!;
    const dir: [number, number] = [Math.sign(bx - ax), Math.sign(bz - az)];
    const len = Math.abs(bx - ax) + Math.abs(bz - az);
    if (last && (last[0] !== dir[0] || last[1] !== dir[1])) { corners++; run = 0; }
    run += len; straight = Math.max(straight, run); last = dir;
    for (let k = i === 0 ? 0 : 1; k <= len; k++) tiles.push([ax + dir[0] * k, az + dir[1] * k]);
  }
  const seen = new Map<string, number>(); let crossings = 0;
  for (const [i, t] of tiles.entries()) { const key = `${t[0]},${t[1]}`; if (seen.has(key) && i - seen.get(key)! >= BAR.apart) crossings++; seen.set(key, i); }
  let beside = 0, now = 0;
  for (let i = 0; i < tiles.length; i++) { let near = false; for (let j = i + BAR.apart; j < tiles.length && !near; j++) near = Math.max(Math.abs(tiles[i]![0] - tiles[j]![0]), Math.abs(tiles[i]![1] - tiles[j]![1])) <= BAR.beside; now = near ? now + 1 : 0; beside = Math.max(beside, now); }
  return { corners, straight, crossings, beside, length: tiles.length };
}
w.map.terrain.forEach((r, i) => { if (r.length !== 24 || w.map.elevation[i]!.length !== 24) console.log('row', i, r.length, w.map.elevation[i]!.length); });
const map = new GameMap(w.map);
console.log(mapStats(map), 'wide', wideRoad(map));
console.log(roadShape(w.map.routes.park!));
for (const it of w.map.scenery.slice(4)) {
  const t = map.tile(Math.round(it.x), Math.round(it.z));
  if (!t || (t.type !== 'SCENERY' && t.type !== 'WATER')) console.log('prop on', t?.type, it.type, it.x, it.z);
}
const used = new Set(w.map.scenery.map((s) => `${Math.round(s.x)},${Math.round(s.z)}`));
console.log('empty scenery tiles:', map.tiles.filter((t) => t.type === 'SCENERY' && !used.has(`${t.x},${t.z}`)).map((t) => `${t.x},${t.z}`).join(' '));
for (const egg of w.eggs) for (const s of egg.spots) {
  const u = map.tile(Math.round(s.x), Math.round(s.z));
  const ok = !u || u.type === 'SCENERY' || (u.type === 'WATER' && !map.floatable(u.x, u.z, 1));
  let hid = '';
  for (const k of [1, 2]) { const x = Math.round(s.x + k), z = Math.round(s.z + k); if (map.buildable(x, z, 1) || map.floatable(x, z, 1)) hid += ` behind ${x},${z}`; }
  if (!ok || hid || Math.abs((u?.y ?? 0) - s.y) > 0.2) console.log(egg.id, s, u?.type, u?.y, ok, hid);
}
const r = map.groundRoutes[0]!;
console.log('float', map.tiles.filter((t) => t.type === 'WATER' && map.floatable(t.x, t.z, 1)).length);
const passes = (x: number, z: number): number => { const near = r.points.map((p, i) => (Math.hypot(p.x - x, p.z - z) <= 2.5 ? i : -1)).filter((i) => i >= 0); return near.filter((i, k) => k === 0 || i - near[k - 1]! >= 12).length; };
console.log('twice', map.tiles.filter((t) => map.buildable(t.x, t.z, 1) && passes(t.x, t.z) >= 2).map((t) => `${t.x},${t.z}`).join(' '));
console.log(r.points.map((p, i) => `${i}:${p.x},${p.z}${r.deck[i] ? 'd' : ''}`).join(' '));
