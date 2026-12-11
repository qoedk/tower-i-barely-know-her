import { z } from 'zod';
import { NOTE_NAMES, SCALE_IDS, type ScaleId } from './scale';

/**
 * Shape of public/audio/manifest.json (§15.5). The runtime, the tools and the tests all read it through
 * this schema. A track with `file: null` has no recording and plays the procedural bed instead.
 */
export const SCENE_IDS = ['menu', 'greece', 'egypt', 'aztec', 'norse', 'china', 'japan', 'kanagawa', 'saintmichel', 'venice', 'faroe', 'india', 'atlantis', 'copenhagen', 'barcelona', 'paris', 'vienna', 'budapest', 'milan', 'oslo', 'hamburg', 'strasbourg', 'helsingor', 'tromso', 'capetown'] as const;
export type SceneId = (typeof SCENE_IDS)[number];

export const TrackSchema = z.object({
  id: z.string().regex(/^[a-z]+-(calm|tension|theme)$/),
  world: z.enum(SCENE_IDS),
  role: z.enum(['calm', 'tension', 'theme']),
  file: z.string().regex(/^[a-z-]+\.mp3$/).nullable(),
  source: z.enum(['elevenlabs', 'suno', 'procedural']),
  model: z.string().nullable(),
  prompt: z.string().min(20),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  /** Requested length while there is no file, measured length once there is one. */
  seconds: z.number().positive(),
  /** Integrated loudness in LUFS, measured after processing. */
  loudness: z.number().nullable(),
  truePeak: z.number().nullable().optional(),
  key: z.enum(NOTE_NAMES),
  scale: z.enum(SCALE_IDS as [ScaleId, ...ScaleId[]]),
  tempo: z.number().min(30).max(200),
  /** Seconds of equal-power overlap when the bed loops. */
  loopOverlap: z.number().min(0).max(10),
  /** What the analysis in tools/audio/process.ts heard; informative, and `key` follows it when it is confident. */
  measured: z.object({ key: z.string(), fit: z.number(), requestedFit: z.number(), tempo: z.number() }).optional(),
});
export type Track = z.infer<typeof TrackSchema>;

export const ManifestSchema = z.object({ version: z.literal(1), tracks: z.array(TrackSchema) });
export type Manifest = z.infer<typeof ManifestSchema>;

export interface SceneInfo { key: string; scale: ScaleId; tempo: number }

/**
 * Used only if the manifest cannot be fetched at all, so the game still plays in tune. The manifest is the
 * source of truth, and a unit test keeps this table equal to it.
 */
export const FALLBACK_SCENES: Record<SceneId, SceneInfo> = {
  menu: { key: 'D', scale: 'majorPentatonic', tempo: 60 },
  greece: { key: 'D', scale: 'dorian', tempo: 66 },
  egypt: { key: 'E', scale: 'phrygian', tempo: 60 },
  aztec: { key: 'A', scale: 'minorPentatonic', tempo: 72 },
  norse: { key: 'D', scale: 'aeolian', tempo: 58 },
  china: { key: 'F', scale: 'majorPentatonic', tempo: 56 },
  japan: { key: 'D', scale: 'in', tempo: 54 },
  kanagawa: { key: 'A', scale: 'yo', tempo: 60 },
  // The further shores (decision 44).
  saintmichel: { key: 'D', scale: 'dorian', tempo: 56 },
  venice: { key: 'G', scale: 'majorPentatonic', tempo: 60 },
  faroe: { key: 'E', scale: 'aeolian', tempo: 52 },
  india: { key: 'C', scale: 'phrygian', tempo: 58 },
  atlantis: { key: 'F', scale: 'majorPentatonic', tempo: 48 },
  // The cities (.claude/rules/worlds-and-maps.md). Procedural beds only; each world's builder may change its own row.
  copenhagen: { key: 'G', scale: 'dorian', tempo: 58 },
  barcelona: { key: 'E', scale: 'phrygian', tempo: 62 },
  paris: { key: 'A', scale: 'aeolian', tempo: 56 },
  vienna: { key: 'D', scale: 'majorPentatonic', tempo: 57 },
  budapest: { key: 'B', scale: 'aeolian', tempo: 54 },
  milan: { key: 'F', scale: 'dorian', tempo: 60 },
  oslo: { key: 'D', scale: 'aeolian', tempo: 56 },
  // The second cities (decision 55): named and ordered; each world's builder may change its own row.
  hamburg: { key: 'G', scale: 'aeolian', tempo: 58 },
  strasbourg: { key: 'F', scale: 'majorPentatonic', tempo: 56 },
  helsingor: { key: 'E', scale: 'dorian', tempo: 54 },
  tromso: { key: 'A', scale: 'aeolian', tempo: 52 },
  capetown: { key: 'C', scale: 'majorPentatonic', tempo: 62 },
};

/**
 * Scenes outside the campaign (v1.1: the Training Ground; v1.2: the Impossible Stair). They are not in `SCENE_IDS`
 * on purpose: they have no entry in the manifest, no recording and no generation prompt, and only ever play the
 * procedural bed (§15.7).
 */
export const PRACTICE_SCENES = {
  training: { key: 'G', scale: 'hexatonic', tempo: 64 },
  paradox: { key: 'C', scale: 'dorian', tempo: 50 },
  ink: { key: 'A', scale: 'minorPentatonic', tempo: 46 },
  rhodes: { key: 'A', scale: 'hexatonic', tempo: 62 },
  ephesus: { key: 'E', scale: 'dorian', tempo: 52 },
  olympia: { key: 'E', scale: 'phrygian', tempo: 56 },
  babylon: { key: 'D', scale: 'phrygian', tempo: 52 },
  alexandria: { key: 'B', scale: 'phrygian', tempo: 54 },
  halicarnassus: { key: 'B', scale: 'phrygian', tempo: 56 },
} as const satisfies Record<string, SceneInfo>;
/** Anything a bed can be played for: a manifest scene or a practice scene. */
export type BedId = SceneId | keyof typeof PRACTICE_SCENES;
const isPracticeScene = (scene: BedId): scene is keyof typeof PRACTICE_SCENES => Object.hasOwn(PRACTICE_SCENES, scene);

/** Key, scale and tempo for a scene: its calm bed's (or the menu theme's), else the fallback table. */
export function sceneInfo(manifest: Manifest | null, scene: BedId): SceneInfo {
  if (isPracticeScene(scene)) return PRACTICE_SCENES[scene];
  const t = manifest?.tracks.find((x) => x.world === scene && x.role !== 'tension');
  return t ? { key: t.key, scale: t.scale, tempo: t.tempo } : FALLBACK_SCENES[scene];
}

export function trackFor(manifest: Manifest | null, scene: BedId, tension: boolean): Track | null {
  return manifest?.tracks.find((x) => x.world === scene && (tension ? x.role === 'tension' : x.role !== 'tension')) ?? null;
}
