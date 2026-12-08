import { FALLBACK_SCENES, type SceneId, type Track } from '../../src/audio/manifest';

/**
 * Music prompts (BRIEF §15.5), filled from each world's Music row in §9. They describe qualities only:
 * no game, studio, artist or band is ever named.
 */
const TEMPLATE =
  'Instrumental ambient underscore for a calm, minimalist puzzle game. {instruments} {scale}, around {tempo} BPM but unhurried and free. ' +
  'Very sparse: single notes and long gaps, soft dynamics, warm and intimate, a quiet room tone. ' +
  'No vocals, no choir, no heavy percussion, no cinematic swells, no catchy melody, no genre clichés. ' +
  'An even texture from the first second to the last, with no intro, build or ending, so that it loops.';

const TENSION = ' Same key and tempo. Slightly darker and fuller, with a low drone and a slow soft pulse underneath. Still restrained.';

const ROWS: Record<SceneId, { instruments: string; scale: string }> = {
  menu: { instruments: 'Soft bell tones and a single plucked string, open and hopeful.', scale: 'D major pentatonic' },
  greece: { instruments: 'A lyre, a soft reed pipe far off, a frame drum like a heartbeat, sea swell.', scale: 'D Dorian' },
  egypt: {
    instruments: 'A long-necked lute, an end-blown reed flute, a sistrum shimmer, a low frame drum. Hot, still and shimmering.',
    scale: 'An E Phrygian drone',
  },
  aztec: {
    instruments: 'Clay flutes and ocarinas, a log drum played softly, seed shakers, rain and water. Humid, close and mysterious, with no war drums.',
    scale: 'A minor pentatonic',
  },
  norse: { instruments: 'A bowed lyre drone, a distant horn call, a soft frame drum, wind. Cold, vast and quiet, with no chanting.', scale: 'D Aeolian' },
  china: {
    instruments: 'A plucked zither with slow slides, a bamboo flute in long tones, soft bronze chime-bells, one distant drum. Mostly silence.',
    scale: 'F major pentatonic',
  },
  japan: {
    instruments: 'Sparse koto, breathy shakuhachi, a taiko felt more than heard, single water drops, a wind chime. Silence is the main instrument.',
    scale: 'The In scale on D (D, E flat, G, A, B flat)',
  },
  kanagawa: {
    instruments: 'Single shamisen notes, a thin bamboo flute, wooden clappers, a small hand drum, the sea. Dry, close and intimate, like paper.',
    scale: 'The Yo scale on A (A, B, D, E, F sharp)',
  },
  // The further shores (decision 44).
  saintmichel: {
    instruments: 'A small pipe organ heard from far down a stone nave, one soft abbey bell, a hurdy-gurdy drone, gulls and a tide going out over sand. Cold stone and wide sky.',
    scale: 'D Dorian',
  },
  venice: {
    instruments: 'A mandolin and a baroque guitar in single notes, a soft harpsichord far off, water lapping on stone, a distant campanile bell. Gentle, bright and watery.',
    scale: 'G major pentatonic',
  },
  faroe: {
    instruments: 'A low wooden whistle, a bowed fiddle drone, a soft frame drum, wind over grass and a waterfall far below. Bare, green and vast.',
    scale: 'E Aeolian',
  },
  india: {
    instruments: 'A sitar in slow single notes over a tanpura drone, a bansuri flute in long breaths, very soft tabla touches, evening birds. Warm, golden and unhurried.',
    scale: 'A C Phrygian drone',
  },
  atlantis: {
    instruments: 'Glass bells and a soft harp heard as if through water, slow whale song far away, a deep warm pad, bubbles. Weightless, blue and very slow.',
    scale: 'F major pentatonic',
  },
  // The cities (.claude/rules/worlds-and-maps.md). The owner raised the cap on 30 Nov for one track per city (docs/SPEND.md).
  copenhagen: {
    instruments: 'A soft harbour bell, a bowed fiddle drone, a small pump organ far off, now and then a single light bicycle bell, water against wooden hulls and rigging in a light wind. Cool, clear and level.',
    scale: 'G Dorian',
  },
  barcelona: {
    instruments: 'A nylon-string guitar in slow single notes, soft hand claps far off, a reed pipe in long tones, a fountain in a tiled square. Warm, dry and bright.',
    scale: 'An E Phrygian drone',
  },
  paris: {
    instruments: 'A musette accordion in long quiet breaths, a muted upright piano in single notes, a soft brushed snare felt more than heard, a river and evening rain. Grey, lamplit and unhurried.',
    scale: 'A Aeolian',
  },
  vienna: {
    instruments: 'A zither in slow single notes over a very slow waltz in three, a string quartet in long quiet chords, a music box far off, a fountain in a palace garden and a tram bell now and then. Gilded, poised and gentle, a ballroom heard from the street.',
    scale: 'D major pentatonic',
  },
  budapest: {
    instruments: 'A hammered dulcimer in soft single notes, a lone fiddle in long low tones, a bowed bass far below, a wide river under an iron bridge and steam over warm water. Dusky, broad and slow.',
    scale: 'B Aeolian',
  },
  milan: {
    instruments: 'A mandolin in slow single notes, a muted grand piano, a soft string pad, footsteps under a glass arcade and a tram on wet stone. Pale marble, elegant and cool.',
    scale: 'F Dorian',
  },
  oslo: {
    instruments: 'A celesta in small single notes, a soft felt piano, a low string pad, sleigh bells very far off, snow falling on a quiet harbour and a tram bell in the distance. Winter dusk, cold air and warm windows.',
    scale: 'D Aeolian',
  },
  hamburg: {
    instruments: 'A soft accordion in long single notes, a muted brass choir far off, a low string pad, ships\' horns across a wide harbour, cranes and water slapping brick. Grey sky, warm windows, broad and slow.',
    scale: 'G Aeolian',
  },
  strasbourg: {
    instruments: 'A music box in small single notes, a soft clarinet, a low string pad, water under covered bridges and a lock gate far off. Half-timbered and gentle.',
    scale: 'F major pentatonic',
  },
  helsingor: {
    instruments: 'A lute in slow single notes, a recorder, a low viol drone, wind over a narrow sea, a ferry\'s horn and gulls. Old stone, grey water and a castle on the point.',
    scale: 'E Dorian',
  },
  tromso: {
    instruments: 'A glass harmonica in long soft notes, a felt piano, a very low string pad, still cold air, a long bridge over dark water and the faint hum of the northern lights. Polar night, wide and hushed.',
    scale: 'A Aeolian',
  },
  capetown: {
    instruments: 'A marimba in soft single notes, a nylon-string guitar, a low warm pad, wind off the mountain, surf on a long beach and gulls over a harbour. Bright, open and unhurried.',
    scale: 'C major pentatonic',
  },
};

export function promptFor(scene: SceneId, role: Track['role']): string {
  const row = ROWS[scene];
  const base = TEMPLATE.replace('{instruments}', row.instruments).replace('{scale}', row.scale).replace('{tempo}', String(FALLBACK_SCENES[scene].tempo));
  return role === 'tension' ? base + TENSION : base;
}

/** A manifest entry with no recording yet: it plays the procedural bed. */
export function blankTrack(scene: SceneId, role: Track['role']): Track {
  const s = FALLBACK_SCENES[scene];
  return {
    id: `${scene}-${role}`, world: scene, role, file: null, source: 'procedural', model: null, prompt: promptFor(scene, role), date: null,
    seconds: role === 'calm' ? 120 : 90, loudness: null, truePeak: null, key: s.key as Track['key'], scale: s.scale, tempo: s.tempo, loopOverlap: 4,
  };
}
