// AlexanderShort timeline: 7 narration beats timed to the MAI_03 voiceover
// (~/stickman-3d/alexander/voice/words.json, 32.64 s, 980 frames).
// Beat boundaries are the frame where the previous beat's last word starts, so the new
// shot is established by the time the new beat's words begin.
// Camera grammar (same as Khufu/bridge): continuous slow push-ins, symmetric
// smootherstep glides, hard cuts on beats, no hand-held float. Shots change
// every <= 3 s. No captions/labels in the video. The lower third of the frame is
// kept clear of critical visuals (subtitles are burned in during final assembly).
export const FPS = 30;
export const TOTAL = 980;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 4;

// ---------------- Gordium world layout (ground y = 0, metres) ----------------
export const CART: V3 = [0, 0, 0]; // the oxcart with the Gordian Knot, centre of the square
export const KNOT: V3 = [0, 1.0, 1.5]; // the knot: where the yoke meets the pole, south end of the cart (Alexander approaches from the south gate)
export const TEMPLE: V3 = [0, 0, -20]; // the temple of Zeus behind the cart (north)
export const GATE: V3 = [0, 0, 16]; // the south gate Alexander marches in through
export const ARMY: V3 = [0, 0, 8]; // Alexander + his army for the conquest payoff (beat 7)
export const SQUARE_R = 14; // the paved city square is x/z within +/-14
export const CUT_FRAME = 695; // the sword severs the knot (the word "cuts" starts 23.13 s)

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night";
export type Scene = "square" | "knot" | "gate" | "cart" | "crowd" | "storm" | "army";
export type ShotDef = { id: number; a: number; b: number; light: Light; scene: Scene };
export const SHOTS: ShotDef[] = [
  // beat 1 — hook: the knot no one can untie (f0–204)
  { id: 1, a: 0, b: 100, light: "day", scene: "square" },
  { id: 2, a: 100, b: 205, light: "day", scene: "knot" },
  // beat 2 — Alexander marches in and walks up to the knot (f205–352)
  { id: 3, a: 205, b: 280, light: "day", scene: "gate" },
  { id: 4, a: 280, b: 353, light: "day", scene: "cart" },
  // beat 3 — he pulls at it, nothing, everyone's watching (f353–497)
  { id: 5, a: 353, b: 425, light: "day", scene: "cart" },
  { id: 6, a: 425, b: 498, light: "day", scene: "crowd" },
  // beat 4 — he steps back and says it doesn't matter how it's loosed (f498–625)
  { id: 7, a: 498, b: 560, light: "day", scene: "cart" },
  { id: 8, a: 560, b: 626, light: "day", scene: "cart" },
  // beat 5 — THE CUT: he draws his sword and cuts it in half (f626–737)
  { id: 9, a: 626, b: 680, light: "day", scene: "cart" },
  { id: 10, a: 680, b: 738, light: "day", scene: "cart" },
  // beat 6 — that night, thunder and lightning split the sky (f738–878, night)
  { id: 11, a: 738, b: 810, light: "night", scene: "storm" },
  { id: 12, a: 810, b: 879, light: "night", scene: "storm" },
  // beat 7 — Alexander goes on to conquer Asia (f879–980, golden)
  { id: 13, a: 879, b: 930, light: "golden", scene: "army" },
  { id: 14, a: 930, b: TOTAL, light: "golden", scene: "army" },
];
/** crossfades (frames) at place/time changes */
export const XFADE: Record<number, number> = { 3: 8, 11: 8, 13: 8 };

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
// Same grammar as Khufu/bridge: symmetric smootherstep glides, push-ins on holds,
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

// ---- framings (f -> camera); each pushes in from the frame its key starts ----
// shot 1 (hook, wide establishing): the city square, the temple, the cart with the knot, the crowd
// camera high and pulled back so the temple fits and the south houses stay out of the foreground
const S1a = (f: number) => dolly([16, 10, 24], [0, 2, -6], pushK(f, 0, 0.002), { fov: 46 });
const S1b = (f: number) => dolly([13, 8, 20], [0, 2, -6], pushK(f, 50, 0.002), { fov: 44 });
// shot 2 (the knot itself): the big tangled rope on the cart, close and clear — but with the
// cart, yoke and pole in frame so it reads as attached to the cart, not floating
const S2a = (f: number) => dolly([4.5, 2.2, 8], [0, 1.0, 1.5], pushK(f, 100, 0.0025), { fov: 40 });
const S2b = (f: number) => dolly([3.5, 1.8, 6.5], [0, 1.0, 1.5], pushK(f, 150, 0.0025), { fov: 38 });
// shot 3 (Alexander marches in): through the south gate, soldiers behind, crowd parting
// camera INSIDE the square looking south, pulled back for a full-body shot with the gate behind him
const S3a = (f: number) => dolly([5, 3, 2], [0, 1.5, 12], pushK(f, 205, 0.002), { fov: 44 });
const S3b = (f: number) => dolly([4, 2.5, 1], [0, 1.5, 11], pushK(f, 242, 0.002), { fov: 42 });
// shot 4 (walks up to the cart): Alexander approaches the knot, the crowd watching
// pulled back so Alexander (foreground) and the cart (background) are both in frame
const S4a = (f: number) => dolly([7, 3, 10], [0, 1.5, 2.5], pushK(f, 280, 0.002), { fov: 42 });
const S4b = (f: number) => dolly([6, 2.5, 8], [0, 1.5, 2], pushK(f, 316, 0.0025), { fov: 40 });
// shot 5 (pulling at the knot): his hands on the rope, straining, the knot unmoved
// camera from the east, pulled back: his profile, the cart and knot ahead of him (north, frame-right)
const S5a = (f: number) => dolly([8, 2.5, 2.5], [0, 1.2, 2], pushK(f, 353, 0.0025), { fov: 42 });
const S5b = (f: number) => dolly([7, 2.2, 2], [0, 1.2, 2], pushK(f, 389, 0.0025), { fov: 40, roll: -0.03 });
// shot 6 (everyone's watching): the crowd, then Alexander frustrated
// camera from the west, pulled back and high: Alexander and the crowd around him, the cart to the north
const S6a = (f: number) => dolly([-10, 4, 4], [0, 1.5, 3], pushK(f, 425, 0.002), { fov: 42 });
const S6b = (f: number) => dolly([-8, 3.5, 3], [0, 1.6, 2.5], pushK(f, 461, 0.0025), { fov: 40 });
// shot 7 (steps back): Alexander steps away from the cart, a beat of stillness
// look point south, on Alexander (z 5), so he is in frame with the cart behind him (north)
const S7a = (f: number) => dolly([7, 3, 8], [0, 1.5, 4], pushK(f, 498, 0.002), { fov: 42 });
const S7b = (f: number) => dolly([6, 2.5, 7], [0, 1.5, 4], pushK(f, 529, 0.002), { fov: 40 });
// shot 8 (he speaks): Alexander standing, facing the crowd, hand raised
const S8a = (f: number) => dolly([5, 2.5, 8], [0, 1.8, 4], pushK(f, 560, 0.0025), { fov: 40 });
const S8b = (f: number) => dolly([4.5, 2.2, 7], [0, 1.8, 4], pushK(f, 593, 0.0025, 0.005, 30), { fov: 38, roll: 0.03 });
// shot 9 (sword raised): the blade up high, dramatic close, the knot below
// pulled back so Alexander and the raised sword read against the sky, the knot below-right
const S9a = (f: number) => dolly([6, 3, 9], [0, 2.0, 2], pushK(f, 626, 0.0025), { fov: 40 });
const S9b = (f: number) => dolly([5.5, 2.8, 8], [0, 2.1, 2], pushK(f, 653, 0.0025), { fov: 38, roll: -0.03 });
// shot 10 (THE CUT): the sword sweeps down through the knot, the halves fall
const S10a = (f: number) => dolly([6, 2.5, 7], [0, 1.2, 2], pushK(f, 680, 0.0025), { fov: 40 });
const S10b = (f: number) => dolly([5, 2.2, 6], [0, 1.0, 2], pushK(f, 709, 0.0025), { fov: 38 });
// shot 11 (night sky): the storm over Gordium, lightning splitting the dark
const S11a = (f: number) => dolly([0, 4, 25], [0, 25, -30], pushK(f, 738, 0.0015), { fov: 44 });
const S11b = (f: number) => dolly([0, 5, 22], [0, 28, -30], pushK(f, 774, 0.0015), { fov: 42 });
// shot 12 (the cart in the storm): lightning lights the cut knot halves on the ground
const S12a = (f: number) => dolly([5, 3, 8], [0, 1, -1], pushK(f, 810, 0.002), { fov: 40 });
const S12b = (f: number) => dolly([4, 2.5, 6], [0, 1, -1.5], pushK(f, 844, 0.002), { fov: 38 });
// shot 13 (Alexander triumphant): standing tall, his army behind him, golden sunrise
const S13a = (f: number) => dolly([4, 2.5, 10], [0, 2, 4], pushK(f, 879, 0.002), { fov: 40 });
const S13b = (f: number) => dolly([3.2, 2.2, 8], [0, 2, 4], pushK(f, 904, 0.0025), { fov: 38 });
// shot 14 (wide pull-back): Alexander + the army + the city and the horizon, flat payoff
// camera high and pulled back so it looks OVER the south wall (which blocked the low angle)
const S14a = (f: number) => dolly([16, 12, 26], [0, 2, 2], pushK(f, 930, 0.0015), { fov: 44 });
const S14b = (f: number) => zoom([20, 14, 30], [0, 2, 2], 46, pushK(f, 955, 0.0015), { roll: 0.02 });

const CAMS: Record<number, Key[]> = {
  1: [{ f: 0, s: S1a }, { f: 50, dur: 30, s: S1b }],
  2: [{ f: 100, s: S2a }, { f: 150, dur: 20, s: S2b }],
  3: [{ f: 205, s: S3a }, { f: 242, dur: 20, s: S3b }],
  4: [{ f: 280, s: S4a }, { f: 316, dur: 20, s: S4b }],
  5: [{ f: 353, s: S5a }, { f: 389, dur: 20, s: S5b }],
  6: [{ f: 425, s: S6a }, { f: 461, dur: 20, s: S6b }],
  7: [{ f: 498, s: S7a }, { f: 529, dur: 20, s: S7b }],
  8: [{ f: 560, s: S8a }, { f: 593, dur: 20, s: S8b }],
  9: [{ f: 626, s: S9a }, { f: 653, dur: 20, s: S9b }],
  10: [{ f: 680, s: S10a }, { f: 709, dur: 20, s: S10b }],
  11: [{ f: 738, s: S11a }, { f: 774, dur: 20, s: S11b }],
  12: [{ f: 810, s: S12a }, { f: 844, dur: 20, s: S12b }],
  13: [{ f: 879, s: S13a }, { f: 904, dur: 20, s: S13b }],
  14: [{ f: 930, s: S14a }, { f: 955, dur: 25, s: S14b }],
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
  { f: 100, cInf: 10, focus: () => [KNOT[0], KNOT[1], KNOT[2]] }, // the knot (sharp, square soft)
  { f: 205, cInf: 0 }, // marching in (sharp)
  { f: 280, cInf: 8, focus: () => [0, 1.5, -1] }, // walks up (Alexander sharp)
  { f: 353, cInf: 12, focus: () => [KNOT[0], KNOT[1], KNOT[2]] }, // pulling (hands + knot sharp)
  { f: 425, cInf: 0 }, // everyone's watching (sharp)
  { f: 498, cInf: 8, focus: () => [0, 1.5, -1] }, // steps back (sharp on him)
  { f: 560, cInf: 12, focus: () => [0, 1.8, 0] }, // he speaks (his face sharp)
  { f: 626, cInf: 12, focus: () => [0, 2.0, 0] }, // sword raised (him sharp)
  { f: 680, cInf: 10, focus: () => [KNOT[0], KNOT[1], KNOT[2]] }, // THE CUT (knot sharp)
  { f: 738, cInf: 0 }, // night sky (sharp)
  { f: 810, cInf: 8, focus: () => [0, 1, -1] }, // cart in the storm (the cart sharp)
  { f: 879, cInf: 10, focus: () => [0, 2, 4] }, // triumphant (him sharp)
  { f: 930, cInf: 0 }, // wide pull-back (sharp)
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
