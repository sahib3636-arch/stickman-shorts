// KhufuShort cast: one locked look for Khufu, generic headbanded workers.
// Reuses the bridge's Pool/Actor/Fx and the person()/blob() placement helpers
// (exported from ../bridge/cast). Characters are yaw-only billboards, grounded
// (feet on the ground / deck / ramp), drawn from the 600 x 1000 design space.
import * as THREE from "three";
import { Outfit, Expr, FrontOpts, SideOpts } from "../bridge/toon";
import { Stage, CamInfo, person, blob, lidAt, viewOf, hh, q, setLightName, Who } from "../bridge/cast";
import { FPS, SHOTS, DAIS, RAMP_BOT, RAMP_TOP } from "./story";

export const EGYPT_SKIN = "#9c6b3f";
const GOLD = "#d9a441";
const LINEN = "#f5f0e1";
const LINEN2 = "#e8dcc8";

/** Khufu — the ONE locked look: gold-and-blue striped nemes, broad gold collar, white kilt, bare chest */
export const KHUFU: Outfit = {
  jacket: EGYPT_SKIN, pants: LINEN, boots: "#6b4a2a", hat: "nemes", collar: GOLD,
  skin: EGYPT_SKIN, bare: true, build: "adult",
};
/** the foreman: a worker with a red sash and a whip (held, never used) */
export const FOREMAN: Outfit = {
  jacket: EGYPT_SKIN, pants: LINEN2, boots: "#6b4a2a", hat: null, headband: "#c0353a",
  skin: EGYPT_SKIN, bare: true, sash: "#c0353a", build: "adult",
};
const BANDS = ["#c0353a", "#2f5f8a", "#3f7a3a", "#d9a441", "#f5f0e1", "#7b5ac9"];
export const worker = (v = 0): Outfit => ({
  jacket: EGYPT_SKIN, pants: LINEN2, boots: "#6b4a2a", hat: null, headband: BANDS[v % BANDS.length],
  skin: EGYPT_SKIN, bare: true, build: "adult",
});

/** height of the ramp surface at z (ramp runs from RAMP_BOT to RAMP_TOP) */
export const rampY = (z: number) => ((RAMP_BOT[2] - z) / (RAMP_BOT[2] - RAMP_TOP[2])) * RAMP_TOP[1];
/** z of the pyramid's south face at height y (the face slopes back as it rises) */
export const pyrSouthZ = (y: number) => -15 - (y / 60) * 55;

/** a line of haulers on the ramp, leaning into the ropes (side view, push mode) */
const haulers = (cam: CamInfo, t: number, out: Stage, z0: number, z1: number, n: number, x0 = 0, dx = 0.9, base = 0) => {
  for (let i = 0; i < n; i++) {
    const z = z0 + ((z1 - z0) * i) / Math.max(1, n - 1), x = x0 + (i - (n - 1) / 2) * dx;
    const y = rampY(z) + base;
    const who: Who = { i: 10 + i, o: worker(i), okey: `w${i % 6}` };
    const so: SideOpts = { mode: "push", pose: q(0.45 + 0.15 * Math.sin(t * 1.4 + i * 1.1), 40), expr: i % 3 ? "stern" : "neutral", blink: lidAt(t, 10 + i), stride: 1 };
    out.places.push({ ...person(cam, who, x, y, z, { side: true, mirror: false }, {}, so), yaw: Math.PI });
    blob(out, x, y, z);
  }
};
/** workers standing / walking on flat ground (front view, stand mode) */
const standing = (cam: CamInfo, t: number, out: Stage, spots: [number, number, number][], exprs?: (i: number) => Expr) => {
  spots.forEach(([x, y, z], i) => {
    const who: Who = { i: 30 + i, o: worker(i + 2), okey: `w${(i + 2) % 6}` };
    const fo: FrontOpts = { mode: "stand", expr: exprs ? exprs(i) : i % 3 ? "neutral" : "smile", blink: lidAt(t, 30 + i) };
    out.places.push(person(cam, who, x, y, z, { side: false, mirror: false }, fo, {}));
    blob(out, x, y, z);
  });
};
/** workers sitting (eating, resting): front view, sit mode */
const sitters = (cam: CamInfo, t: number, out: Stage, spots: [number, number, number][], exprs?: (i: number) => Expr) => {
  spots.forEach(([x, y, z], i) => {
    const who: Who = { i: 50 + i, o: worker(i + 4), okey: `w${(i + 4) % 6}` };
    const fo: FrontOpts = { mode: "sit", expr: exprs ? exprs(i) : "smile", blink: lidAt(t, 50 + i) };
    out.places.push(person(cam, who, x, y, z, { side: false, mirror: false }, fo, {}));
    blob(out, x, y, z);
  });
};
/** Khufu, standing on his dais (or by the statue), front view */
const khufu = (cam: CamInfo, t: number, out: Stage, x: number, y: number, z: number, expr: Expr = "stern", look = 0) => {
  const who: Who = { i: 1, o: KHUFU, okey: "khufu" };
  const fo: FrontOpts = { mode: "stand", expr, look, blink: lidAt(t, 1) };
  out.places.push(person(cam, who, x, y, z, { side: false, mirror: false }, fo, {}));
  blob(out, x, y, z, 1.05);
};
/** the foreman with his whip (held at his side, never used on anyone) */
const foreman = (cam: CamInfo, t: number, out: Stage, x: number, y: number, z: number, expr: Expr = "stern") => {
  const who: Who = { i: 2, o: FOREMAN, okey: "foreman" };
  const fo: FrontOpts = { mode: "stand", expr, blink: lidAt(t, 2) };
  out.places.push(person(cam, who, x, y, z, { side: false, mirror: false }, fo, {}));
  blob(out, x, y, z, 1.05);
};

/** everything with a face in shot `id` at time t (seconds) */
export const stage = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] };
  const s = SHOTS[id - 1];
  setLightName(s.light);
  switch (id) {
    case 1: // wide establishing: haulers on the ramp + basket carriers at the pyramid base
      haulers(cam, t, out, 18, 2, 4);
      standing(cam, t, out, [[-8, 0, -8], [-4, 0, -10], [6, 0, -9]]);
      break;
    case 2: // ramp hauling, close: a team leaning into the ropes
      haulers(cam, t, out, 12, -2, 5, 0, 0.8);
      break;
    case 3: // low angle: workers on a pyramid course with baskets
      standing(cam, t, out, [[-6, 12, pyrSouthZ(12)], [4, 12, pyrSouthZ(12)], [0, 0, -8]]);
      break;
    case 4: // Khufu on the dais, workers below
      khufu(cam, t, out, DAIS[0], 0.8, DAIS[2], "stern");
      standing(cam, t, out, [[14, 0, 12], [26, 0, 12], [17, 0, 16]]);
      break;
    case 5: // Khufu close: the pharaoh, looking out over his pyramid
      khufu(cam, t, out, DAIS[0], 0.8, DAIS[2], "stern", 0);
      break;
    case 6: // sled teams: blocks on sleds, teams hauling
      haulers(cam, t, out, 20, 8, 5, -2, 0.85);
      standing(cam, t, out, [[4, 0, 14], [8, 0, 10]]);
      break;
    case 7: // a block being levered onto a course, high on the pyramid
      standing(cam, t, out, [[-3, 24, pyrSouthZ(24)], [3, 24, pyrSouthZ(24)], [0, 24, pyrSouthZ(24) + 1]]);
      break;
    case 8: // wide ramp: several teams, the pyramid behind
      haulers(cam, t, out, 22, 10, 4, -3, 0.9);
      haulers(cam, t, out, 8, -4, 4, 3, 0.9);
      break;
    case 9: // Nile boats: granite on boats, palms on the bank
      standing(cam, t, out, [[-92, 0.2, -12], [-88, 0.2, -8], [-96, 0.2, -4]]);
      break;
    case 10: // unloading at the riverbank
      standing(cam, t, out, [[-78, 0, -6], [-75, 0, -3], [-80, 0, -2]]);
      break;
    case 11: // the foreman's whip: held, not used — the myth, shown wrong
      foreman(cam, t, out, 0, 0, 2, "stern");
      standing(cam, t, out, [[-4, 0, 4], [4, 0, 5], [-2, 0, 8]], () => "neutral");
      break;
    case 12: // workers free: the crew working, the whip lowered
      standing(cam, t, out, [[-6, 0, 4], [-2, 0, 6], [2, 0, 3], [5, 0, 7]], (i) => (i % 2 ? "smile" : "neutral"));
      break;
    case 13: // the town: bakery ovens with bread
      standing(cam, t, out, [[68, 0, 38], [72, 0, 42], [66, 0, 44]], (i) => (i % 2 ? "smile" : "neutral"));
      break;
    case 14: // brewery: jars, a worker pouring beer
      standing(cam, t, out, [[78, 0, 46], [82, 0, 50], [76, 0, 50]], () => "smile");
      break;
    case 15: // doctor tending a worker + honoured graves
      standing(cam, t, out, [[63, 0, 60], [67, 0, 63]], (i) => (i ? "relief" : "neutral"));
      sitters(cam, t, out, [[65, 0, 61]], () => "relief");
      break;
    case 16: // eating together: bread, beer and beef
      sitters(cam, t, out, [[70, 0, 43], [73, 0, 46], [69, 0, 47], [74, 0, 42]], (i) => (i % 2 ? "laugh" : "smile"));
      break;
    case 17: // the banner: the Friends of Khufu standard
      standing(cam, t, out, [[68, 0, 46], [72, 0, 48], [70, 0, 50]], () => "grin");
      break;
    case 18: // wide crew: the whole crew in the town
      standing(cam, t, out, [[60, 0, 40], [65, 0, 44], [70, 0, 38], [75, 0, 45], [62, 0, 50], [68, 0, 52], [73, 0, 40], [78, 0, 48]], (i) => (i % 3 ? "smile" : "grin"));
      break;
    case 19: // finished pyramid, golden: two tiny workers at the base for scale
      standing(cam, t, out, [[-10, 0, -10], [8, 0, -12]]);
      break;
    case 20: // apex, golden: no people (the monument alone)
      break;
    case 21: // Khufu's statue, golden: the great statue with the pyramid behind
      // (the statue is a static mesh in world.ts; no living Khufu here — the monument alone)
      break;
  }
  return out;
};
export { FPS };
