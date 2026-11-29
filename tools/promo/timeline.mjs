// The teaser's edit, shared by the capture, the caption overlay and the assembly.
export const FPS = 30;
export const DURATION = 61;

/** Shots in order: `at` is when the shot starts (seconds), `xf` the dissolve into it (0 is a cut). */
export const CUTS = [
  { id: 'open', at: 0, xf: 0 },
  { id: 'her', at: 7.4, xf: 0.5 },
  { id: 'greece', at: 10.8, xf: 0.4 },
  { id: 'egypt', at: 14.6, xf: 0.3 },
  { id: 'aztec', at: 18.4, xf: 0.3 },
  { id: 'norse', at: 22.4, xf: 0.3 },
  { id: 'china', at: 26.2, xf: 0.3 },
  { id: 'jaguar', at: 29.6, xf: 0 },
  { id: 'japan', at: 31.8, xf: 0 },
  { id: 'kanagawa', at: 35.2, xf: 0.3 },
  { id: 'leak', at: 40.6, xf: 0.4 },
  { id: 'power', at: 44.2, xf: 0 },
  { id: 'win', at: 47.6, xf: 0.4 },
  { id: 'egg', at: 50.6, xf: 0.3 },
  { id: 'end', at: 53.2, xf: 0.6 },
];

/** Frames a shot must have: its own length plus the dissolve into the next one. */
export function framesFor(id) {
  const i = CUTS.findIndex((c) => c.id === id);
  if (i < 0) return 0;
  const next = CUTS[i + 1];
  const end = next ? next.at + next.xf : DURATION;
  return Math.round((end - CUTS[i].at) * FPS) + 2;
}

// Narration: one generated take, cut at its pauses. `src` is [start, end] in the take, `at` where it
// sits in the teaser. With no narration file the teaser is captions only and these are ignored.
export const VOICE = [
  { at: 0.9, src: [0.0, 6.4] }, // I am a small god. Minor, really. I was given one job: watch over her.
  { at: 7.8, src: [6.6, 9.9] }, // She is a tower. We have barely met.
  { at: 11.4, src: [9.95, 14.85] }, // Seven worlds. One road in each, and it always leads to her.
  { at: 18.8, src: [14.95, 20.0] }, // So I build. Ten towers, and every one ends in a choice.
  { at: 26.7, src: [20.15, 23.95] }, // Fourteen bosses come calling. I would rather they didn't.
  { at: 40.9, src: [24.1, 27.55] }, // Sometimes, one gets through. She felt that.
  { at: 44.5, src: [27.75, 29.25] }, // So I answer.
  { at: 48.0, src: [29.4, 32.0] }, // She's still standing. So am I.
  { at: 53.8, src: [32.3, 38.69] }, // Tower... I Barely Know Her. A calm tower defence. Play free, in your browser.
];

/** Captions carry every line, so the teaser reads with the sound off. `k` picks the style. */
export const CAPTIONS = [
  { t: [0.9, 3.9], k: 'line', text: 'I am a small god. Minor, really.' },
  { t: [4.2, 7.3], k: 'line', text: 'I was given one job: watch over her.' },
  { t: [7.9, 10.6], k: 'line', text: 'She is a tower. We have barely met.' },
  { t: [11.3, 14.3], k: 'big', text: 'Seven worlds', sub: 'One road in each. It always leads to her.' },
  { t: [14.8, 18.1], k: 'line', text: 'Roads that cross over themselves.' },
  { t: [18.8, 22.1], k: 'big', text: 'Ten towers', sub: 'So I build.' },
  { t: [22.6, 25.9], k: 'line', text: 'Every one ends in a choice.' },
  { t: [26.6, 29.4], k: 'big', text: 'Fourteen bosses', sub: 'They come calling.' },
  { t: [29.8, 34.9], k: 'line', text: 'I would rather they didn’t.' },
  { t: [35.6, 40.3], k: 'line', text: 'And the sea has opinions.' },
  { t: [40.9, 43.9], k: 'line', text: 'Sometimes, one gets through.' },
  { t: [44.5, 47.3], k: 'line', text: 'So I answer.' },
  { t: [48.0, 50.4], k: 'line', text: 'She’s still standing. So am I.' },
  { t: [50.9, 53.0], k: 'line', text: 'Twenty-one small secrets.' },
];

/** Small place names, lower left. */
export const PLACES = [
  { t: [11.1, 14.4], name: 'Greece', title: 'The Marble Isles' },
  { t: [14.9, 18.2], name: 'Egypt', title: 'The Gilded Delta' },
  { t: [18.7, 22.2], name: 'Aztec', title: 'The Floating Gardens' },
  { t: [22.7, 26.0], name: 'Norse', title: 'The Frostfjord' },
  { t: [26.5, 29.4], name: 'Ancient China', title: 'The Mist Terraces' },
  { t: [32.0, 35.0], name: 'Feudal Japan', title: 'The Castle of Falling Petals' },
  { t: [35.5, 40.4], name: 'Kanagawa', title: 'The Great Wave' },
];

// Sound effects, rendered from the game's own synth by sfx.mjs. Events the capture noted in a shot
// (events.json) are matched here; `first` keeps only the first few of a kind so the mix stays sparse.
export const EVENT_SOUNDS = {
  leak: { id: () => 'world.leak', first: 2, gain: 0.8 },
  powerUsed: { id: (e) => `tower.${e.s}.power`, first: 2, gain: 0.7 },
  egg: { id: () => 'ui.egg', first: 1, gain: 0.9 },
  victory: { id: () => 'ui.victory', first: 1, gain: 0.7 },
  stageEventWarn: { id: () => 'world.eventWarn', first: 1, gain: 0.6 },
  stageEvent: { id: () => 'world.event', first: 1, gain: 0.8 },
};
/** Cues that no event in a shot gives: the bosses are already on the road when their shots begin. */
export const SFX_EXTRA = [
  { at: 3.75, id: 'ui.unlock', gain: 0.5 },
  { at: 26.25, id: 'boss.entrance.big', gain: 0.7 },
  { at: 31.85, id: 'boss.entrance.big', gain: 0.7 },
  { at: 35.25, id: 'boss.entrance.mini', gain: 0.6 },
  { at: 47.7, id: 'ui.victory', gain: 0.7 },
  { at: 48.9, id: 'ui.star', gain: 0.5 },
];
export const SFX_IDS = ['world.leak', 'tower.storm.power', 'tower.sun.power', 'ui.egg', 'ui.victory', 'world.eventWarn', 'world.event', 'ui.unlock', 'boss.entrance.big', 'boss.entrance.mini', 'ui.star'];
export const MUSIC = 'public/audio/menu-theme.mp3';
export const NARRATION = 'tools/promo/assets/narration.mp3';

export const END = { at: 53.2, title: 'Tower… I Barely Know Her!', line: 'A calm tower defence. She is the tower.', cta: 'Play free in your browser', url: 'qoedk.github.io/tower-i-barely-know-her' };
