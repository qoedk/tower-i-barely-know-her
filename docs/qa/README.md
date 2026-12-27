# Tower QA

The [December game review](REVIEW-2026-12-27.md) covers save integrity, gameplay, accessibility, browser
testing, audio, performance and release checks. Its [balance appendix](REVIEW-BALANCE-2026-12-27.md)
compares the seven proposed edits and lists long runs across all stages. See [encrypted drive saves](../CLOUD-SAVES.md)
for player instructions, recovery, file handling and privacy limits.

## Tower audit

`bun run qa:towers` plays every tower at every tier and with each superpower against every kind of enemy on the
Training Ground, then every tower beside a Bell Tower at every Bell tier and power, checks each cell against the
tower's own data and description, and writes [towers.md](towers.md) (the table, failures and suspicious cells
first) and `towers.json`. It exits 1 if anything fails. `tests/sim/tower-matrix.test.ts` runs a subset (Soldier,
Shieldbearer and Flyer; Bell tiers 0 and 4) with the simulation tests. The harness is `tools/qa/harness.ts`, the
checks are `tools/qa/checks.ts`; decision 34 has the reasoning.

This page is written by hand: what the first run found (November 2026, on v1.2.1), what was done about it, and
what was left for the owner to decide.

## Auto-cast (the owner's report: "I don't think auto cast is working")

What it did, measured in the sim and in the built game at phone size (390 × 844):

| Question | Before | Now |
|---|---|---|
| Does a chosen ACTIVE power fire by itself? | Only if the player had switched auto-cast on. It was off in Settings and on every tower. | Yes: on by default, and an existing save is switched over once. |
| Can the switch be found on a phone? | No. It was a 20 px checkbox on the last row of the tower panel, which is at most 40% of the screen high: out of sight until the panel was scrolled. | "Auto: on / off" beside Unleash, in view, finger-sized. The fork says "Fires by itself when ready" or "You fire it" before the choice. |
| When on, does every power fire in a campaign wave? | Yes, once five enemies were alive anywhere (five inside one circle for Arrowstorm); never for a Bell with no other tower. Absolute Zero, Tsunami and Yesterday went off on the first five enemies at the gate, where they do nothing. | For five enemies the power would really affect, a boss or mini-boss, or anyone within six tiles of Her. |
| In the Training Ground? | Archer, Catapult, Frost, Tide and Hourglass fired; Storm, Sun, Arcane and Crane never did (they kill the parade before five are alive). | Every tower fires: one enemy is enough there. |
| For a boss alone? | Only Heaven's Verdict and Unmaking (and not for a mini-boss). | Every power, for a boss or a mini-boss. |
| Aimed powers | Arrowstorm on the first enemy with four neighbours, Mountainfall on the first with a column behind it. | The thickest knot; the head of the longest column in cast range. |
| Cooldown, firing again | Respected; fires again when ready. | The same (tested for every tower over two cooldowns). |
| Auto-cast off | Waits for the player. | The same. |
| Towers not selected; 1×, 2×, 3× | Works: the rule is in the sim, which knows neither. | The same. |
| Silenced, frozen, stunned | Waits, then fires. | The same (tested). |
| ALWAYS-ON powers | Need nothing. | The same. |
| Across a wave boundary, an autosave, reload and Continue; bonus stages | Kept (the switch is in the run snapshot). A change made during a wave is lost with the rest of that wave on reload, as towers built in it are. | The same (tested). |
| The "Auto-cast" setting | Applied to powers chosen afterwards only; said so ("new superpowers"). | Default for new powers, and changing it mid-stage sets every tower already standing; the note says so. |

Tests: `tests/sim/autocast.test.ts` (64 scenarios) and `tests/e2e/autocast.spec.ts` (a phone-sized journey through
the real panel: choose Arrowstorm, close the panel, play a wave, the arrows fall with no tap; switch it off;
reload and Continue; the setting and the one-time switch-over).

## The matrix

490 cells (10 towers × 7 states × 7 enemies), each played with a parade that cannot die and one that can, 441
Bell pairings and 30 descriptions.

**Failing before the fixes: 7 cells, two defects.**

| Tower | State | What it did | What it should do | Fix |
|---|---|---|---|---|
| Frost Obelisk | tier 4 + Absolute Zero, against 6 of 7 enemies | Froze for 2.5 s (bosses 1 s) anybody the Obelisk's own Flash Freeze had caught in the last six seconds, because "a second freeze within 6 s lasts half as long" was applied to the power. Flash Freeze comes every six seconds, so this was nearly everybody near the tower. | "Freezes every enemy on the map for 5 s (bosses 2 s, flat)". | The power's seconds are flat (`src/sim/towers/frost.ts`). A Flash Freeze straight after it is still a short one. |
| Sun Prism | tier 4 + Supernova, the enemy under the beam | Supernova's Burn (40 a second for 5 s) was renewed by the beam's own cooler Burn for as long as the beam stayed, at 40 a second, and cut to 3 s left the moment the beam touched it. | "A Burn of 40 a second for 5 s." | A hotter fire runs its own course; a cooler one takes hold only when it has gone out (`src/sim/towers/sun.ts`). Daybreak's 25 a second likewise no longer lingers for the beam's 3 s after an enemy leaves. |

Everything else did what its data says: damage by family and defence (§6.5, with the Archer's armour pierce and
Sunder), range with the 3% a tier, intervals, every status with its strength and duration, control resistance on
Brutes and bodies, ground-only towers leaving Flyers alone, chain lengths, fragments, pierce, bounces, pushes,
sweeps, rubble, and each superpower's numbers. No description quotes a number the data does not hold.

**Suspicious, not changed** (see towers.md for the cells):

- **A tier 4 Tide Engine holds Soldiers and Shieldbearers in front of it for ever.** Twin Channels pushes back
  3 tiles twice every 5 s; a Soldier under Undertow walks 5.6 tiles in that time. In the parade that cannot die
  nobody got past in 45 s. In play they die there, but so does anything else without control resistance that is
  slower than about 1.5 tiles a second. A recommendation, not a defect: the data says exactly this.
- **High Tide deals less than no superpower to a parade that is already held** (it holds them further back, out
  of half the waves). Its job is the sweep, which the real parade shows.
- **Hourglass Entropy and Yesterday**: one kill fewer than the step below against Runners or Soldiers in one
  parade. Timing, not a rule.
- **Toll and the Sun Prism**: see Bell, below.

## Bell

For each of the nine other towers at each of its seven states, one Bell beside it at each of the Bell's seven
states (441 pairings):

- **Attack rate and range** are exactly what the Bell's data lends at that tier (×1.10, ×1.15, then ×1.30 with
  Harmony; range ×1.10 from Resonance on) for every tower, tier and power, measured from the sim and from the gaps
  between shots. The Sun Prism's beam and its ramp, the Crane Loft's launches and rests and the Tide Engine's
  cycle all take the rate.
- **Harmony's +15% damage** shows on the hits of every tower that deals hits.
- **Toll** (Bell tier 4): the stun is 0.6 s less control resistance, and the next hit of each tower in the aura is
  doubled once.
- **Grand Peal**: ×2 attack rate for its 8 s on top of the aura, and every ACTIVE cooldown ticks twice a tick
  while it lasts (checked for all nine towers; an Hourglass with Slow Hour adds its own 15%).
- **Two Bells do not stack; a Bell out of reach lends nothing; the aura ends the tick the Bell is sold, silenced
  or frozen.** With an Hourglass's Slow Hour the stronger rate applies, never the sum.
- **Takings**: 10, 10, 20, 20, 20 coins a wave by tier, 40 with Harmony, from at most three Bells.
- **Failures: none.**

**Balance.** Before and after the two fixes and the Paper Wards rule, Competent bot on Medium, 10 seeds a world
(`bun run balance --smoke`): 10 of 10 wins in all eight stages both times. Median lives: Greece 15 → 15 (every
run identical), Egypt 14 → 14, Aztec 18 → 18, Norse 16 → 16, China 14 → 15, **Japan 8 → 14**, Kanagawa 14 → 14,
the Stair 13 → 12. Japan fears Frost, and its bot builds take Absolute Zero, which now lasts its full time. The
balance report's Japan row was measured with the halved freeze.

Recommendations (nothing changed):

- **Toll's "next hit is a ×2 critical" does nothing for a Sun Prism**: its beam is continuous damage, which
  criticals skip; only Supernova's strike can be doubled. Either say so on the card or let a toll double the
  beam for a moment.
- **Burn and Bleed take no Harmony bonus** (nor Heavy Hitters): they are dealt by the enemy's status with no
  tower behind them, so a Sun Prism or Crane Loft gets less from Harmony than its 15% suggests.
- **The Bell's aura does not shorten cooldowns** (§7.7 does not say it should; only Grand Peal and Slow Hour do).
- **The ×2 of a toll critical is written in `sim.ts`**, the one tower number not in `src/data`.
- **A weak Bell seldom buys a slow tower a shot in one pass**: +10% or +15% rate gave a Catapult, Arcane Shrine
  or Hourglass no extra shot against one Soldier parade (the table shows ×1.00 there). True over a wave, invisible
  in one pass.

## Paper Wards with several lofts

Before decision 34 every Crane Loft with Paper Wards dealt its own 60 a second beside Her, so two lofts gave 120
and three 180, while the view drew two great cranes whatever the number. Now: two great cranes for the first
loft, one more for each further loft, 30 a second a crane (60, 90, 120, 150 for one to four lofts); a disabled
loft rests its crane; a Bell changes nothing about the count. The table is at the end of towers.md.

## Requests to other owners

1. **`src/render/fx/towers.ts`, to draw the right number of great cranes.** The sim exposes the count as
   `greatCranes(sim)` (`src/sim/towers/crane.ts`):

   ```diff
   +import { greatCranes } from '../../sim/towers/crane';
   ...
   -    let wards = false;
   ...
   -        wards ||= t.def === 'crane';
   ...
   -    if (wards) {
   -      // Paper Wards: two great cranes keep watch around Her.
   +    const great = greatCranes(sim);
   +    if (great > 0) {
   +      // Paper Wards: two great cranes for the first loft with the power, one more for each further loft.
          const m = ctx.map.monument,
            paper = lin(TINT.paper);
   -      for (let i = 0; i < 2; i++) {
   -        const a = (still ? 0.6 : time * 0.7) + i * Math.PI;
   +      for (let i = 0; i < great; i++) {
   +        const a = (still ? 0.6 : time * 0.7) + (i * 2 * Math.PI) / great;
   ```
