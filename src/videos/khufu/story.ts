// KhufuShort timeline: 9 narration beats timed to the Zeno voiceover
// (~/stickman-3d/khufu/voice/zeno_words.json, 61.84 s, 1855 frames).
// Camera grammar (same as the bridge): continuous slow push-ins, symmetric
// smootherstep glides, hard cuts on beats, no hand-held float. Shots change
// every <= 3 s. No captions/labels in the video.
export const FPS = 30;
export const TOTAL = 1855;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 4;

// ---------------- Giza world layout (ground y = 0, metres) ----------------
export const PYRAMID: V3 = [0, 0, -70]; // centre of the pyramid base
export const PYR_BASE = 110; // base side (m)
export const PYR_H = 60; // height under construction (flat top)
export const RAMP_TOP: V3 = [0, 30, -15]; // top of the construction ramp (south face)
export const RAMP_BOT: V3 = [0, 0, 25]; // foot of the ramp
export const DAIS: V3 = [20, 0, 8]; // Khufu's viewing dais
export const TOWN: V3 = [70, 0, 45]; // centre of the workers' town
export const OBELISK: V3 = [35, 0, -5];
export const STATUE: V3 = [25, 0, 10]; // large Khufu statue (beat 9)
export const NILE_X = -80; // river bank (water is x < NILE_X)

// ---------------- shots ----------------
export type Light = "day" | "golden";
export type Scene = "pyramid" | "ramp" | "nile" | "town" | "dais" | "golden" | "statue";
export type ShotDef = { id: number; a: number; b: number; light: Light; scene: Scene };
export const SHOTS: ShotDef[] = [
  // beat 1 — hook: the pyramid under construction (f3–319)
  { id: 1, a: 0, b: 130, light: "day", scene: "pyramid" },
  { id: 2, a: 130, b: 230, light: "day", scene: "ramp" },
  { id: 3, a: 230, b: 320, light: "day", scene: "pyramid" },
  // beat 2 — Khufu wants a tomb to make him a god (f320–504)
  { id: 4, a: 320, b: 410, light: "day", scene: "dais" },
  { id: 5, a: 410, b: 505, light: "day", scene: "dais" },
  // beat 3 — he orders a mountain (f505–769)
  { id: 6, a: 505, b: 600, light: "day", scene: "ramp" },
  { id: 7, a: 600, b: 690, light: "day", scene: "pyramid" },
  { id: 8, a: 690, b: 770, light: "day", scene: "ramp" },
  // beat 4 — granite from the south, floated down the Nile (f770–929)
  { id: 9, a: 770, b: 850, light: "day", scene: "nile" },
  { id: 10, a: 850, b: 930, light: "day", scene: "nile" },
  // beat 5 — everyone gets it wrong: whips, chains, slaves (f930–1075)
  { id: 11, a: 930, b: 1000, light: "day", scene: "ramp" },
  { id: 12, a: 1000, b: 1076, light: "day", scene: "ramp" },
  // beat 6 — archaeologists dug up the truth: the workers' town (f1076–1353)
  { id: 13, a: 1076, b: 1170, light: "day", scene: "town" },
  { id: 14, a: 1170, b: 1260, light: "day", scene: "town" },
  { id: 15, a: 1260, b: 1354, light: "day", scene: "town" },
  // beat 7 — twenty thousand paid craftsmen (f1354–1596)
  { id: 16, a: 1354, b: 1440, light: "day", scene: "town" },
  { id: 17, a: 1440, b: 1520, light: "day", scene: "town" },
  { id: 18, a: 1520, b: 1597, light: "day", scene: "town" },
  // beat 8 — the tallest structure on Earth for nearly four thousand years (f1597–1738, golden)
  { id: 19, a: 1597, b: 1670, light: "golden", scene: "golden" },
  { id: 20, a: 1670, b: 1739, light: "golden", scene: "golden" },
  // beat 9 — Khufu wanted to live forever (f1739–1855)
  { id: 21, a: 1739, b: TOTAL, light: "golden", scene: "statue" },
];
/** crossfades (frames) at place/time changes */
export const XFADE: Record<number, number> = { 4: 8, 9: 8, 13: 8, 19: 8, 21: 8 };

export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
/** layers to draw at frame f: base shot, plus the next shot fading in during a crossfade */
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(f).id, alpha: 1 }];
};

// ---------------- camera ----------------
// Same grammar as the bridge: symmetric smootherstep glides, push-ins on holds,
// hard cuts on beats, rolls of 4-8 deg over >= 18 f on emphasis beats.
export type Cam = { pos: V3; look: V3; fov: number; roll: number };
type Shot = Partial<Cam> & { pos: V3; look: V3 };
type Key = { f: number; dur?: number; cut?: boolean; s: (f: number) => Shot };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
const mix = (a: Cam, b: Cam, k: number): Cam => ({
  pos: a.pos.map((v, i) => v + (b.pos[i] - v) * k) as V3, look: a.look.map((v, i) => v + (b.look[i] - v) * k) as V3,
  fov: a.fov + (b.fov - a.fov) * k, roll: a.roll + (b.roll - a.roll) * k,
});
const full = (c: Shot): Cam => ({ fov: 40, roll: 0, ...c });
const run = (keys: Key[], f: number) => {
  let cur = full(keys[0].s(f));
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i];
    if (f < k.f) break;
    cur = k.cut ? full(k.s(f)) : mix(cur, full(k.s(f)), glide((f - k.f) / (k.dur ?? 24)));
  }
  return cur;
};
/** push-in factor since f0: the subject grows ~rate per frame; `punch` raises it (with 8 f soft edges) for the first n frames */
const pushK = (f: number, f0: number, rate: number, punch = 0, n = 35) => {
  const x = Math.max(0, f - f0);
  let s = rate * x;
  if (punch > rate) for (let i = 0; i < Math.min(x, n); i++) s += (punch - rate) * Math.max(0, Math.min(1, (i + 0.5) / 8, (n - i - 0.5) / 8));
  return Math.exp(-s);
};
/** dolly push: camera slides toward the look point by factor k */
const dolly = (pos: V3, look: V3, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos: [look[0] + (pos[0] - look[0]) * k, look[1] + (pos[1] - look[1]) * k, look[2] + (pos[2] - look[2]) * k], look, ...rest });
/** zoom push (camera stays put): tan(fov/2) shrinks by k */
const zoom = (pos: V3, look: V3, fov: number, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos, look, fov: (360 / Math.PI) * Math.atan(Math.tan((fov * Math.PI) / 360) * k), ...rest });
/** a roll-only move on top of an existing framing */
const rolled = (s: (f: number) => Shot, roll: number) => (f: number): Shot => ({ ...s(f), roll });

// ---- framings (f -> camera); each pushes in from the frame its key starts ----
// shot 1 (hook, wide establishing): the pyramid under construction from the southwest, ramp + hauling teams
const S1a = (f: number) => dolly([28, 14, 45], [0, 25, -70], pushK(f, 0, 0.002), { fov: 44 });
const S1b = (f: number) => dolly([20, 9, 30], [0, 20, -70], pushK(f, 70, 0.002), { fov: 42 });
// shot 2 (ramp hauling): workers hauling a block up the ramp, ropes taut
const S2a = (f: number) => dolly([8, 4, 18], [0, 12, -5], pushK(f, 130, 0.0025), { fov: 40 });
const S2b = (f: number) => dolly([5, 3, 12], [0, 10, -8], pushK(f, 180, 0.0025), { fov: 38, roll: -0.03 });
// shot 3 (low angle): the pyramid courses rising, a worker with a basket
const S3a = (f: number) => dolly([-6, 1.5, 12], [0, 30, -70], pushK(f, 230, 0.002), { fov: 42 });
const S3b = (f: number) => dolly([-4, 1.2, 8], [0, 34, -70], pushK(f, 275, 0.0025), { fov: 40 });
// shot 4 (Khufu on the dais): the pharaoh overlooking his site, workers below
const S4a = (f: number) => dolly([28, 2.5, 20], [20, 2, 8], pushK(f, 320, 0.002), { fov: 40 });
const S4b = (f: number) => dolly([26, 2.2, 16], [20, 2, 8], pushK(f, 365, 0.002), { fov: 38 });
// shot 5 (Khufu close): nemes + gold collar, looking out over the pyramid
const S5a = (f: number) => dolly([23, 2.2, 12.5], [20, 1.8, 8], pushK(f, 410, 0.0025), { fov: 36 });
const S5b = (f: number) => dolly([22.5, 2.1, 11.5], [20, 1.8, 8], pushK(f, 458, 0.0025, 0.005, 30), { fov: 34, roll: 0.03 });
// shot 6 (sled teams): blocks on sleds, teams hauling with ropes
const S6a = (f: number) => dolly([-10, 3, 20], [0, 6, -2], pushK(f, 505, 0.002), { fov: 40 });
const S6b = (f: number) => dolly([-7, 2.5, 15], [0, 5, -4], pushK(f, 552, 0.0025), { fov: 38 });
// shot 7 (block placed): a block being levered onto a course, high on the pyramid
const S7a = (f: number) => dolly([6, 8, -8], [0, 28, -60], pushK(f, 600, 0.002), { fov: 38 });
const S7b = (f: number) => dolly([4, 7, -4], [0, 30, -62], pushK(f, 645, 0.0025), { fov: 36 });
// shot 8 (wide ramp): the ramp with multiple teams, the pyramid behind
const S8a = (f: number) => dolly([-20, 10, 35], [0, 15, -20], pushK(f, 690, 0.002), { fov: 44 });
const S8b = (f: number) => dolly([-15, 8, 28], [0, 14, -22], pushK(f, 730, 0.002), { fov: 42 });
// shot 9 (Nile boats): granite blocks on boats, palms on the bank
const S9a = (f: number) => dolly([-60, 4, 10], [-95, 1, -10], pushK(f, 770, 0.002), { fov: 42 });
const S9b = (f: number) => dolly([-66, 3, 4], [-92, 1, -8], pushK(f, 810, 0.002), { fov: 40 });
// shot 10 (unloading): a block hauled from the riverbank
const S10a = (f: number) => dolly([-70, 2.5, 5], [-82, 0.5, -5], pushK(f, 850, 0.0025), { fov: 40 });
const S10b = (f: number) => dolly([-73, 2.2, 2], [-82, 0.5, -5], pushK(f, 890, 0.0025), { fov: 38 });
// shot 11 (the foreman's whip): held, not used — the myth, shown wrong
const S11a = (f: number) => dolly([5, 2.5, 15], [0, 1.5, 2], pushK(f, 930, 0.0025), { fov: 38 });
const S11b = (f: number) => dolly([3.5, 2.2, 11], [0, 1.5, 2], pushK(f, 965, 0.0025), { fov: 36, roll: -0.03 });
// shot 12 (workers free): the crew working, the whip lowered and coiled
const S12a = (f: number) => dolly([-8, 3, 18], [0, 1.5, 5], pushK(f, 1000, 0.002), { fov: 40 });
const S12b = (f: number) => dolly([-6, 2.5, 14], [0, 1.5, 4], pushK(f, 1038, 0.002), { fov: 38 });
// shot 13 (the town): mud-brick houses, bakery ovens with bread
const S13a = (f: number) => dolly([60, 4, 45], [70, 2, 40], pushK(f, 1076, 0.002), { fov: 40 });
const S13b = (f: number) => dolly([64, 3, 42], [70, 2, 40], pushK(f, 1123, 0.002), { fov: 38 });
// shot 14 (brewery): jars, a worker pouring beer
const S14a = (f: number) => dolly([75, 3, 55], [80, 1.5, 48], pushK(f, 1170, 0.0025), { fov: 38 });
const S14b = (f: number) => dolly([77, 2.5, 52], [80, 1.5, 48], pushK(f, 1215, 0.0025), { fov: 36 });
// shot 15 (doctor + graves): a doctor tending a worker, honoured graves
const S15a = (f: number) => dolly([55, 3, 60], [65, 1, 62], pushK(f, 1260, 0.002), { fov: 40 });
const S15b = (f: number) => dolly([58, 2.5, 58], [65, 1, 62], pushK(f, 1307, 0.002), { fov: 38 });
// shot 16 (eating together): bread, beer and beef at a communal meal
const S16a = (f: number) => dolly([70, 3, 50], [72, 1, 45], pushK(f, 1354, 0.0025), { fov: 38 });
const S16b = (f: number) => dolly([71, 2.5, 48], [72, 1, 45], pushK(f, 1397, 0.0025), { fov: 36, roll: 0.03 });
// shot 17 (the banner): the Friends of Khufu standard, camaraderie
const S17a = (f: number) => dolly([65, 3.5, 55], [70, 2, 48], pushK(f, 1440, 0.002), { fov: 40 });
const S17b = (f: number) => dolly([67, 3, 52], [70, 2, 48], pushK(f, 1480, 0.0025), { fov: 38 });
// shot 18 (wide crew): the whole crew, a sense of community
const S18a = (f: number) => dolly([50, 8, 70], [65, 2, 45], pushK(f, 1520, 0.002), { fov: 44 });
const S18b = (f: number) => dolly([54, 7, 65], [65, 2, 45], pushK(f, 1558, 0.002), { fov: 42 });
// shot 19 (finished pyramid, golden): the pyramid complete, golden light
const S19a = (f: number) => dolly([30, 12, 50], [0, 30, -70], pushK(f, 1597, 0.002), { fov: 44 });
const S19b = (f: number) => dolly([24, 10, 42], [0, 32, -70], pushK(f, 1633, 0.002), { fov: 42 });
// shot 20 (apex, golden): low angle, the apex against the golden sky
const S20a = (f: number) => dolly([-15, 2, 20], [0, 55, -70], pushK(f, 1670, 0.002), { fov: 40 });
const S20b = (f: number) => dolly([-12, 1.8, 16], [0, 56, -70], pushK(f, 1704, 0.0025), { fov: 38 });
// shot 21 (Khufu's statue, golden): the statue with the pyramid behind, slow pull back
const S21a = (f: number) => dolly([30, 3, 18], [25, 2, 10], pushK(f, 1739, 0.0015), { fov: 40 });
const S21b = (f: number) => zoom([34, 4.5, 24], [25, 2, 10], 42, pushK(f, 1790, 0.0015), { roll: 0.02 });

const CAMS: Record<number, Key[]> = {
  1: [{ f: 0, s: S1a }, { f: 70, dur: 30, s: S1b }],
  2: [{ f: 130, s: S2a }, { f: 180, dur: 20, s: S2b }],
  3: [{ f: 230, s: S3a }, { f: 275, dur: 20, s: S3b }],
  4: [{ f: 320, s: S4a }, { f: 365, dur: 20, s: S4b }],
  5: [{ f: 410, s: S5a }, { f: 458, dur: 20, s: S5b }],
  6: [{ f: 505, s: S6a }, { f: 552, dur: 20, s: S6b }],
  7: [{ f: 600, s: S7a }, { f: 645, dur: 20, s: S7b }],
  8: [{ f: 690, s: S8a }, { f: 730, dur: 20, s: S8b }],
  9: [{ f: 770, s: S9a }, { f: 810, dur: 20, s: S9b }],
  10: [{ f: 850, s: S10a }, { f: 890, dur: 20, s: S10b }],
  11: [{ f: 930, s: S11a }, { f: 965, dur: 20, s: S11b }],
  12: [{ f: 1000, s: S12a }, { f: 1038, dur: 20, s: S12b }],
  13: [{ f: 1076, s: S13a }, { f: 1123, dur: 20, s: S13b }],
  14: [{ f: 1170, s: S14a }, { f: 1215, dur: 20, s: S14b }],
  15: [{ f: 1260, s: S15a }, { f: 1307, dur: 20, s: S15b }],
  16: [{ f: 1354, s: S16a }, { f: 1397, dur: 20, s: S16b }],
  17: [{ f: 1440, s: S17a }, { f: 1480, dur: 20, s: S17b }],
  18: [{ f: 1520, s: S18a }, { f: 1558, dur: 20, s: S18b }],
  19: [{ f: 1597, s: S19a }, { f: 1633, dur: 20, s: S19b }],
  20: [{ f: 1670, s: S20a }, { f: 1704, dur: 20, s: S20b }],
  21: [{ f: 1739, s: S21a }, { f: 1790, dur: 30, s: S21b }],
};
export const camAt = (id: number, f: number): Cam => run(CAMS[id], f);
/** frame at which the current key's move has finished (for picking billboard views per key, not per frame) */
export const keyEnd = (id: number, f: number) => {
  let e = 0;
  for (const k of CAMS[id]) if (f >= k.f) e = k.f + (k.cut ? 0 : k.dur ?? 24);
  return Math.max(f, e);
};

// ---------------- lens: depth of field ----------------
/** Lens blur per shot (thin lens). cInf = blur-disc radius in px at 1080x1920 for things at infinity; 0 = all sharp.
 *  Establishing/wide shots stay sharp; close-ups get DOF on the subject. */
export type Dof = { f: number; dur?: number; cInf: number; focus?: (f: number) => V3 };
export const DOF: Dof[] = [
  { f: 0, cInf: 0 }, // wide establishing (sharp)
  { f: 130, cInf: 12, focus: () => [0, 8, -5] }, // ramp hauling (workers sharp, pyramid soft)
  { f: 230, cInf: 0 }, // low angle pyramid (sharp)
  { f: 320, cInf: 10, focus: () => [DAIS[0], 1.8, DAIS[2]] }, // Khufu on the dais
  { f: 410, cInf: 14, focus: () => [DAIS[0], 1.8, DAIS[2]] }, // Khufu close (his face sharp)
  { f: 505, cInf: 0 }, // sled teams (sharp)
  { f: 600, cInf: 10, focus: () => [0, 28, -60] }, // block placed (the block sharp)
  { f: 690, cInf: 0 }, // wide ramp (sharp)
  { f: 770, cInf: 0 }, // Nile boats (sharp)
  { f: 850, cInf: 8, focus: () => [-82, 0.5, -5] }, // unloading (the block sharp)
  { f: 930, cInf: 12, focus: () => [0, 1.5, 2] }, // the foreman's whip (sharp, workers soft)
  { f: 1000, cInf: 0 }, // workers free (sharp)
  { f: 1076, cInf: 0 }, // the town (sharp)
  { f: 1170, cInf: 10, focus: () => [80, 1.5, 48] }, // brewery (the pourer sharp)
  { f: 1260, cInf: 10, focus: () => [65, 1, 62] }, // doctor + graves
  { f: 1354, cInf: 10, focus: () => [72, 1, 45] }, // eating together
  { f: 1440, cInf: 12, focus: () => [70, 2, 48] }, // the banner
  { f: 1520, cInf: 0 }, // wide crew (sharp)
  { f: 1597, cInf: 0 }, // finished pyramid, golden (sharp)
  { f: 1670, cInf: 5, focus: () => [0, 55, -70] }, // apex (mild, focus = look)
  { f: 1739, cInf: 12, focus: () => [STATUE[0], 2, STATUE[2]] }, // the statue (sharp, pyramid soft)
];
export const dofAt = (f: number) => {
  let i = 0; while (i + 1 < DOF.length && f >= DOF[i + 1].f) i++;
  const d = DOF[i], p = DOF[Math.max(0, i - 1)];
  const k = d.dur ? Math.min(1, (f - d.f) / d.dur) : 1;
  return { cInf: p.cInf + (d.cInf - p.cInf) * k, focus: d.focus };
};
/** what the lens focuses on (DOF): the DOF table's focus point, else the camera look point */
export const focusAt = (id: number, f: number): V3 => {
  const d = dofAt(f);
  return d.focus ? d.focus(f) : camAt(id, f).look;
};
