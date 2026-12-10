// AlexanderShort cast: one locked look for Alexander, generic crowd and soldiers.
// Reuses the bridge's Pool/Actor/Fx and the person()/blob() placement helpers
// (exported from ../bridge/cast). Characters are yaw-only billboards, grounded
// (feet on the ground), drawn from the 600 x 1000 design space.
import * as THREE from "three";
import { Outfit, Expr, FrontOpts, SideOpts } from "../bridge/toon";
import { Stage, CamInfo, person, blob, lidAt, viewOf, hh, q, setLightName, Who } from "../bridge/cast";
import { FPS, SHOTS, CART, KNOT, GATE, ARMY, CUT_FRAME } from "./story";

const SKIN = "#f0c8a0";
const LINEN = "#f5efe0";
const LINEN2 = "#e8dcc8";
const BRONZE = "#b08a3a";
const RED = "#c0353a";

/** Alexander — the ONE locked look: bronze crested helmet, red cloak, white tunic, sword at his hip.
 *  He must look the SAME in every shot. No other named characters. */
export const ALEXANDER: Outfit = {
  jacket: LINEN, pants: LINEN2, boots: "#8a6a3a", hat: "crest", cloak: RED,
  sword: true, skin: SKIN, build: "adult",
};
/** Alexander's soldiers: bronze/gold tunics, no crest (the crest is Alexander's identifier alone) */
export const SOLDIER: Outfit = {
  jacket: "#c0a060", pants: "#8a6a40", boots: "#6a4a2a", hat: null, headband: BRONZE,
  skin: SKIN, build: "adult",
};
const CROWD_TUNICS = ["#b8a888", "#9a8a7a", "#a88870", "#8a7a68", "#7a8a6a", "#a89a88"];
const CROWD_BANDS = ["#7a6a4a", "#8a4a3a", "#4a6a5a", "#6a5a3a", "#5a4a6a", "#8a6a4a"];
/** the crowd: unnamed generic stick figures, background-only, muted tunics, headbands */
export const crowdOutfit = (v = 0): Outfit => ({
  jacket: CROWD_TUNICS[v % CROWD_TUNICS.length], pants: "#7a6850", boots: "#5a4a3a",
  hat: null, headband: CROWD_BANDS[v % CROWD_BANDS.length], skin: SKIN, build: "adult",
});

/** Alexander, front view, standing (or speaking) at (x, y, z) */
const alexander = (cam: CamInfo, t: number, out: Stage, x: number, y: number, z: number, expr: Expr = "neutral", fo?: Partial<FrontOpts>) => {
  const who: Who = { i: 1, o: ALEXANDER, okey: "alex" };
  const f: FrontOpts = { mode: "stand", expr, blink: lidAt(t, 1), ...fo };
  out.places.push(person(cam, who, x, y, z, { side: false, mirror: false }, f, {}));
  blob(out, x, y, z, 1.05);
};
/** Alexander, side view, marching (walk cycle) at (x, y, z), facing +x when mirror is false */
const alexMarch = (cam: CamInfo, t: number, out: Stage, x: number, y: number, z: number, mirror = false, phase = 0) => {
  const who: Who = { i: 1, o: ALEXANDER, okey: "alex" };
  const so: SideOpts = { mode: "march", phase, expr: "stern", blink: lidAt(t, 1), stride: 1 };
  out.places.push(person(cam, who, x, y, z, { side: true, mirror }, {}, so));
  blob(out, x, y, z, 1.05);
};
/** Alexander, side view, pushing/pulling at the knot (leaning in, arms reaching) */
const alexPull = (cam: CamInfo, t: number, out: Stage, x: number, y: number, z: number, pose: number) => {
  const who: Who = { i: 1, o: ALEXANDER, okey: "alex" };
  // side view, push mode: he leans toward the cart (north, -z) with both arms on the rope
  const so: SideOpts = { mode: "push", pose: q(pose, 40), expr: "stern", blink: lidAt(t, 1), stride: 1 };
  const place = person(cam, who, x, y, z, { side: true, mirror: false }, {}, so);
  // face north (-z): the billboard yaw is set by the person() helper from the camera; force the yaw
  // so his front faces the cart (the push pose leans +x in screen space, which is -z here)
  out.places.push({ ...place, yaw: Math.PI / 2 });
  blob(out, x, y, z, 1.05);
};
/** a soldier, front view, standing at (x, y, z) */
const soldier = (cam: CamInfo, t: number, out: Stage, x: number, y: number, z: number, expr: Expr = "neutral") => {
  const who: Who = { i: 20, o: SOLDIER, okey: "soldier" };
  const fo: FrontOpts = { mode: "stand", expr, blink: lidAt(t, 20) };
  out.places.push(person(cam, who, x, y, z, { side: false, mirror: false }, fo, {}));
  blob(out, x, y, z);
};
/** a soldier, side view, marching at (x, y, z) */
const soldierMarch = (cam: CamInfo, t: number, out: Stage, x: number, y: number, z: number, phase = 0) => {
  const who: Who = { i: 20, o: SOLDIER, okey: "soldier" };
  const so: SideOpts = { mode: "march", phase, expr: "neutral", blink: lidAt(t, 20), stride: 1 };
  out.places.push(person(cam, who, x, y, z, { side: true, mirror: false }, {}, so));
  blob(out, x, y, z);
};
/** crowd members standing on flat ground (front view, stand mode) */
const crowd = (cam: CamInfo, t: number, out: Stage, spots: [number, number, number][], exprs?: (i: number) => Expr) => {
  spots.forEach(([x, y, z], i) => {
    const who: Who = { i: 30 + i, o: crowdOutfit(i + 2), okey: `c${(i + 2) % 6}` };
    const fo: FrontOpts = { mode: "stand", expr: exprs ? exprs(i) : i % 3 ? "neutral" : "smile", blink: lidAt(t, 30 + i) };
    out.places.push(person(cam, who, x, y, z, { side: false, mirror: false }, fo, {}));
    blob(out, x, y, z);
  });
};

/** the cut: how far the sword has swept (0 = raised, 1 = struck through). The word "cuts" starts at 23.13 s. */
const cutK = (t: number) => {
  const cutT = CUT_FRAME / FPS; // 23.17 s
  return q(Math.max(0, Math.min(1, (t - cutT) / 0.35)), 40);
};

/** everything with a face in shot `id` at time t (seconds) */
export const stage = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] };
  const s = SHOTS[id - 1];
  setLightName(s.light);
  switch (id) {
    case 1: // wide establishing: the crowd around the square, the cart with the knot in the middle
      crowd(cam, t, out, [[-6, 0, 6], [-3, 0, 8], [3, 0, 7], [6, 0, 5], [-8, 0, 2], [8, 0, 2], [-4, 0, -6], [4, 0, -6]]);
      break;
    case 2: // the knot, close: no people (the knot alone, the hero prop)
      break;
    case 3: // Alexander marches in through the gate, soldiers behind, the crowd parting
      // he marches from the gate (z 16) toward the cart; phase from time so the walk cycles
      // he is just inside the gate (z 12) so the wall is behind him, not filling the frame
      alexMarch(cam, t, out, 0, 0, 12, false, t * 2);
      soldierMarch(cam, t, out, -1.5, 0, 14, t * 2 + 0.5);
      soldierMarch(cam, t, out, 1.5, 0, 14.5, t * 2 + 0.25);
      crowd(cam, t, out, [[-5, 0, 10], [5, 0, 10], [-6, 0, 6], [6, 0, 6]]);
      break;
    case 4: // Alexander walks up to the cart, facing the knot
      // he is close to the cart now (z 3.5), just south of the knot, so he and the cart share the frame
      alexMarch(cam, t, out, 0, 0, 3.5, false, t * 2);
      crowd(cam, t, out, [[-5, 0, 6], [5, 0, 6], [-4, 0, -4], [4, 0, -4]]);
      break;
    case 5: // he pulls at the knot: both hands on the rope, straining, the knot unmoved
      // he stands south of the cart (z 2.6), leaning north toward the knot at z 1.5 — close enough that his hands reach the rope
      alexPull(cam, t, out, 0, 0, 2.6, 0.55 + 0.25 * Math.sin(t * 2.2));
      crowd(cam, t, out, [[-5, 0, 6], [5, 0, 6], [-6, 0, 2], [6, 0, 2]]);
      break;
    case 6: // everyone's watching: the crowd, then Alexander frustrated
      crowd(cam, t, out, [[-6, 0, 4], [-3, 0, 5], [3, 0, 5], [6, 0, 4], [-5, 0, 1], [5, 0, 1]]);
      alexander(cam, t, out, 0, 0, 3.2, "stern");
      break;
    case 7: // he steps back from the cart, a beat of stillness
      alexander(cam, t, out, 0, 0, 5, "neutral");
      crowd(cam, t, out, [[-5, 0, 8], [5, 0, 8], [-6, 0, 2], [6, 0, 2]]);
      break;
    case 8: // he speaks: Alexander facing the crowd, one hand raised
      alexander(cam, t, out, 0, 0, 5, "neutral", { wave: 0.6 });
      crowd(cam, t, out, [[-5, 0, 9], [5, 0, 9], [-6, 0, 3], [6, 0, 3]]);
      break;
    case 9: // the sword raised high: Alexander with the blade up, the knot below
      // he stands close to the knot (z 2.6) but offset to the side (x -0.8) so the raised sword
      // reads against the sky/wall instead of overlapping the knot
      alexander(cam, t, out, -0.8, 0, 2.6, "stern", { prop: ["sword", 0] });
      crowd(cam, t, out, [[-5, 0, 6], [5, 0, 6]]);
      break;
    case 10: // THE CUT: the sword sweeps down through the knot, the halves fall
      alexander(cam, t, out, 0, 0, 2.6, "stern", { prop: ["sword", cutK(t)] });
      crowd(cam, t, out, [[-5, 0, 6], [5, 0, 6]]);
      break;
    case 11: // night sky over Gordium: no people (the storm alone)
      break;
    case 12: // the cart in the storm: no people (the cut knot halves on the ground)
      break;
    case 13: // Alexander standing tall, his army behind him, golden sunrise
      alexander(cam, t, out, 0, 0, 4, "grin");
      soldier(cam, t, out, -2.5, 0, 6.5, "neutral");
      soldier(cam, t, out, 2.5, 0, 6.5, "neutral");
      soldier(cam, t, out, -1.2, 0, 7.5, "neutral");
      soldier(cam, t, out, 1.2, 0, 7.5, "neutral");
      break;
    case 14: // wide pull-back: Alexander + the army + the city, flat payoff
      alexander(cam, t, out, 0, 0, 4, "grin");
      soldier(cam, t, out, -2.5, 0, 6.5, "neutral");
      soldier(cam, t, out, 2.5, 0, 6.5, "neutral");
      soldier(cam, t, out, -4, 0, 8, "neutral");
      soldier(cam, t, out, 4, 0, 8, "neutral");
      soldier(cam, t, out, -1.2, 0, 7.5, "neutral");
      soldier(cam, t, out, 1.2, 0, 7.5, "neutral");
      crowd(cam, t, out, [[-8, 0, 10], [8, 0, 10], [-6, 0, 12], [6, 0, 12]]);
      break;
  }
  return out;
};
