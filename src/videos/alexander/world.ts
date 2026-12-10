// Gordium, Phrygia, 333 BC: an ancient city square, the temple, the old oxcart
// with the Gordian Knot. One three.js scene; update(id, f, camera) poses
// everything for shot `id` at frame f (pure function of id + f). Mirrors the
// Khufu World's architecture (sky shader, two-tone lights, cast staging).
// No Kenney GLBs: everything is built from primitives, so there are no
// missing-asset traps. The knot is the hero prop: a TorusKnot at the yoke/pole
// junction; after the cut (CUT_FRAME) it is replaced by two halves that fall.
import * as THREE from "three";
import { Batch, boxGeo, V, lam } from "../bridge/build";
import { ctex, stoneHD, cloudHD } from "../bridge/paint";
import { LIGHTS, LOOK, LightPreset } from "../bridge/lights";
import { TONE, CHAR, twoTone, untone } from "../bridge/shade";
import { NOINK } from "../bridge/ink";
import { Pool, Actor, Fx } from "../bridge/cast";
import { stage } from "./cast";
import { FPS, SHOTS, camAt, CART, KNOT, TEMPLE, GATE, ARMY, CUT_FRAME, V3, ShotDef } from "./story";

const quadUp = (x0: number, x1: number, z0: number, z1: number, u: number, v: number, y = 0) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z1, x1, y, z0, x0, y, z0], 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, u, 0, u, v, 0, 0, u, v, 0, v], 2));
  return g;
};
const discTex = () => ctex("sunDisc", 128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 58, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
});
const haloTex = () => ctex("sunHalo", 256, 256, (g) => {
  const im = g.createImageData(256, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const u = Math.hypot(x - 127.5, y - 127.5) / 128;
    const a = (0.55 * Math.exp(-((u / 0.25) ** 2)) + 0.35 * Math.exp(-((u / 0.6) ** 2))) * (1 - Math.min(1, Math.max(0, (u - 0.8) / 0.2)));
    const i = (y * 256 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = Math.round(255 * Math.min(1, a));
  }
  g.putImageData(im, 0, 0);
});
const beamBetween = (a: THREE.Vector3, b: THREE.Vector3, th: number) => {
  const g = new THREE.BoxGeometry(th, a.distanceTo(b), th);
  const m = new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5),
    new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()), V(1, 1, 1));
  return g.applyMatrix4(m);
};
/** a jagged lightning bolt: a tube along a fixed zigzag path from the sky to the ground */
const boltGeo = (top: V3, bot: V3, seed: number) => {
  const pts: THREE.Vector3[] = [];
  const n = 9;
  for (let i = 0; i <= n; i++) {
    const k = i / n;
    const x = top[0] + (bot[0] - top[0]) * k + (i > 0 && i < n ? (Math.sin(seed * 13.7 + i * 2.9) * 1.2) : 0);
    const y = top[1] + (bot[1] - top[1]) * k;
    const z = top[2] + (bot[2] - top[2]) * k + (i > 0 && i < n ? (Math.cos(seed * 7.3 + i * 3.1) * 1.0) : 0);
    pts.push(new THREE.Vector3(x, y, z));
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 32, 0.12, 5, false);
};
/** lightning flash (0..1) at frame f: spikes on the words "thunder" (f789) and "lightning" (f808) */
export const flashAt = (f: number) => {
  const spike = (c: number, w: number) => Math.max(0, 1 - Math.abs(f - c) / w);
  return Math.max(spike(789, 6), spike(808, 6));
};

type Mats = Record<string, THREE.Material>;

export class World {
  root = new THREE.Group();
  private pool = new Pool();
  private actors: Actor[] = [];
  private fxs: Fx[] = [];
  private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight; private fill: THREE.DirectionalLight;
  private sky: THREE.Mesh; private skyMat: THREE.ShaderMaterial;
  private fog = new THREE.Fog("#bccbec", 25, 420);
  private sunDisc: THREE.Sprite; private sunHalo: THREE.Sprite;
  private sunCache = new Map<number, THREE.Vector3>();
  private cloudMaps: Record<"day" | "golden" | "night", THREE.Texture[]>;
  private clouds: THREE.Mesh[] = [];
  private knot: THREE.Mesh; // the whole Gordian Knot (hidden after the cut)
  private halfKnot1: THREE.Mesh; private halfKnot2: THREE.Mesh; // the two halves that fall
  private bolt: THREE.Mesh; private boltMat: THREE.MeshBasicMaterial;
  private banners: THREE.Mesh[] = [];
  private frustum = new THREE.Frustum();
  private m4 = new THREE.Matrix4(); private v = new THREE.Vector3(); private sph = new THREE.Sphere();

  constructor() {
    const R = this.root, M: Mats = {};
    // ---- sky + light ----
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() },
        c3: { value: new THREE.Color() }, c4: { value: new THREE.Color() }, e: { value: new THREE.Vector4() } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 c0, c1, c2, c3, c4; uniform vec4 e; varying vec3 vP;
        void main(){ float el = asin(clamp(normalize(vP).y, -1.0, 1.0));
          vec3 c = mix(c0, c1, smoothstep(0.0, e.x, el));
          c = mix(c, c2, smoothstep(e.x, e.y, el));
          c = mix(c, c3, smoothstep(e.y, e.z, el));
          c = mix(c, c4, smoothstep(e.z, e.w, el));
          gl_FragColor = vec4(c, 1.0); }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1100, 48, 24), this.skyMat);
    this.sky.renderOrder = -1; this.sky.frustumCulled = false; this.sky.layers.set(NOINK);
    R.add(this.sky);
    this.sunDisc = new THREE.Sprite(new THREE.SpriteMaterial({ map: discTex(), color: new THREE.Color(6.0, 4.4, 2.4), fog: false, depthWrite: false }));
    this.sunHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: new THREE.Color(1, 1, 1), fog: false, depthWrite: false, depthTest: true,
      transparent: true, blending: THREE.AdditiveBlending }));
    this.sunDisc.renderOrder = -0.5; this.sunHalo.renderOrder = 5;
    for (const m of [this.sunDisc, this.sunHalo]) { m.frustumCulled = false; m.layers.set(NOINK); R.add(m); }
    this.hemi = new THREE.HemisphereLight("#cfe6ff", "#6c5c8c", 1.1);
    this.sun = new THREE.DirectionalLight("#fff0d6", 2.6);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(4096, 4096);
    this.fill = new THREE.DirectionalLight("#9fb8ff", 0.35);
    R.add(this.hemi, this.sun, this.sun.target, this.fill, this.fill.target);
    this.cloudMaps = {
      day: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.day.cloud)),
      golden: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.golden.cloud)),
      night: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.night.cloud)),
    };
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + 0.3, d = 620 + (i % 3) * 60;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.cloudMaps.day[i % 4], color: new THREE.Color(1.1, 1.1, 1.1), transparent: true, depthWrite: false, fog: false }));
      const w = 130 + (i % 4) * 30;
      m.position.set(Math.cos(a) * d, 120 + (i % 4) * 38, Math.sin(a) * d); m.scale.set(w, w / 2, 1);
      m.layers.set(NOINK);
      this.clouds.push(m); R.add(m);
    }

    // ---- materials ----
    M.pave = lam("alexPave", () => ({ map: stoneHD("alexPave", ["#c9bda6", "#bfb29a", "#d1c6ae", "#b5a88e"], "#9a8c72") }));
    M.paveDark = lam("alexPaveDark", () => ({ map: stoneHD("alexPaveDark", ["#a89a7e", "#9c8e72", "#b2a486", "#8f8168"], "#7d7058") }));
    M.dirt = lam("alexDirt", () => ({ color: "#b49a78" }));
    M.stone = lam("alexStone", () => ({ map: stoneHD("alexStone", ["#d6cfc0", "#ccc4b2", "#ded7c8", "#c2b8a4"], "#a89c84") }));
    M.stoneDark = lam("alexStoneDark", () => ({ map: stoneHD("alexStoneDark", ["#b8ad97", "#ac9f86", "#c2b7a2", "#9d9077"], "#8a7e66") }));
    M.mud = lam("alexMud", () => ({ map: stoneHD("alexMud", ["#c9a87a", "#bd9c6e", "#d4b586", "#b8935f"], "#9a7c50") }));
    M.mudDark = lam("alexMudDark", () => ({ map: stoneHD("alexMudDark", ["#a98a5e", "#9d7f52", "#b59668", "#8f7448"], "#7d6842") }));
    M.wood = lam("alexWood", () => ({ color: "#9a6a44" }));
    M.woodDark = lam("alexWoodDark", () => ({ color: "#7a5230" }));
    M.rope = lam("alexRope", () => ({ color: "#8a6a38" }));
    M.ropeDark = lam("alexRopeDark", () => ({ color: "#6a4a28" }));
    M.bronze = twoTone(new THREE.MeshPhongMaterial({ color: "#b08a3a", specular: "#fff0c0", shininess: 60 }), 0.15);
    M.gold = twoTone(new THREE.MeshPhongMaterial({ color: "#d9a441", specular: "#fff0c0", shininess: 60 }), 0.15);
    M.cloth = lam("alexCloth", () => ({ color: "#c0353a" }));
    M.clothGold = lam("alexClothGold", () => ({ color: "#d9a441" }));
    M.leaf = lam("alexLeaf", () => ({ color: "#4a7a3a" }));
    M.trunk = lam("alexTrunk", () => ({ color: "#6a4a2a" }));

    const b = new Batch();
    // ---- ground: dirt beyond, paved stone square (x/z within +/-14) ----
    b.add(quadUp(-220, 220, -220, 220, 110, 110, -0.02), M.dirt);
    b.add(quadUp(-14, 14, -14, 14, 14, 14, 0), M.pave);
    b.add(quadUp(-14, 14, 14, 18, 14, 2, 0.01), M.paveDark); // the road out through the gate
    // a low hill ridge on the horizon, so the skyline is not a flat line
    for (const [x, z, w, h] of [[120, -140, 100, 9], [-130, -120, 110, 11], [150, 100, 90, 7], [-140, 130, 100, 8]] as const) {
      const g = new THREE.SphereGeometry(1, 16, 8); g.scale(w / 2, h, w / 3);
      b.add(g, M.dirt, new THREE.Matrix4().makeTranslation(x, -0.5, z));
    }

    // ---- the city wall: a stone ring around the square, with a gap at the south gate ----
    const WALL_H = 3.2, WALL_T = 1.2;
    b.add(boxGeo(V(-14 - WALL_T / 2, 0, -14 - WALL_T / 2), V(14 + WALL_T / 2, WALL_H, -14 + WALL_T / 2), 1), M.stone); // north
    b.add(boxGeo(V(14 - WALL_T / 2, 0, -14), V(14 + WALL_T / 2, WALL_H, 14), 1), M.stone); // east
    b.add(boxGeo(V(-14 - WALL_T / 2, 0, -14), V(-14 + WALL_T / 2, WALL_H, 14), 1), M.stone); // west
    b.add(boxGeo(V(-14 - WALL_T / 2, 0, 14 - WALL_T / 2), V(-2, WALL_H, 14 + WALL_T / 2), 1), M.stone); // south, west of the gate
    b.add(boxGeo(V(2, 0, 14 - WALL_T / 2), V(14 + WALL_T / 2, WALL_H, 14 + WALL_T / 2), 1), M.stone); // south, east of the gate
    // crenellations along the wall tops
    for (let x = -13; x <= 13; x += 2) {
      b.add(boxGeo(V(x - 0.5, WALL_H, -14 - WALL_T / 2), V(x + 0.5, WALL_H + 0.7, -14 + WALL_T / 2), 1), M.stoneDark);
      b.add(boxGeo(V(x - 0.5, WALL_H, 14 - WALL_T / 2), V(x + 0.5, WALL_H + 0.7, 14 + WALL_T / 2), 1), M.stoneDark);
    }
    for (let z = -13; z <= 13; z += 2) {
      b.add(boxGeo(V(14 - WALL_T / 2, WALL_H, z - 0.5), V(14 + WALL_T / 2, WALL_H + 0.7, z + 0.5), 1), M.stoneDark);
      b.add(boxGeo(V(-14 - WALL_T / 2, WALL_H, z - 0.5), V(-14 + WALL_T / 2, WALL_H + 0.7, z + 0.5), 1), M.stoneDark);
    }

    // ---- the south gate: two stone pillars + a lintel (Alexander marches in through it) ----
    b.add(boxGeo(V(-2.2, 0, 15.4), V(-1.2, 4.5, 16.6), 1), M.stone);
    b.add(boxGeo(V(1.2, 0, 15.4), V(2.2, 4.5, 16.6), 1), M.stone);
    b.add(boxGeo(V(-2.2, 4.5, 15.4), V(2.2, 5.2, 16.6), 1), M.stoneDark);
    // bronze finials on the gate pillars
    for (const x of [-1.7, 1.7]) {
      const s = new THREE.SphereGeometry(0.35, 12, 8);
      b.add(s, M.bronze, new THREE.Matrix4().makeTranslation(x, 5.0, 16));
    }

    // ---- the temple of Zeus (north, behind the cart): stepped platform, columns, pediment ----
    const TX = TEMPLE[0], TZ = TEMPLE[2];
    b.add(boxGeo(V(TX - 7, 0, TZ - 5), V(TX + 7, 0.5, TZ + 5), 1), M.stoneDark); // step 1
    b.add(boxGeo(V(TX - 6.2, 0.5, TZ - 4.2), V(TX + 6.2, 1.0, TZ + 4.2), 1), M.stone); // step 2
    b.add(boxGeo(V(TX - 5.4, 1.0, TZ - 3.4), V(TX + 5.4, 1.5, TZ + 3.4), 1), M.stoneDark); // step 3
    const COL_H = 6, COL_R = 0.45;
    for (const x of [-4.5, -2.7, -0.9, 0.9, 2.7, 4.5]) {
      const col = new THREE.CylinderGeometry(COL_R, COL_R * 1.15, COL_H, 12);
      b.add(col, M.stone, new THREE.Matrix4().makeTranslation(TX + x, 1.5 + COL_H / 2, TZ + 2.8)); // front row
      b.add(col, M.stone, new THREE.Matrix4().makeTranslation(TX + x, 1.5 + COL_H / 2, TZ - 2.8)); // back row
    }
    b.add(boxGeo(V(TX - 5.6, 1.5 + COL_H, TZ - 3.6), V(TX + 5.6, 1.5 + COL_H + 0.7, TZ + 3.6), 1), M.stoneDark); // entablature
    // pediment: a triangular prism (3-sided cylinder laid on its side)
    const ped = new THREE.CylinderGeometry(2.2, 2.2, 11.2, 3, 1);
    ped.rotateZ(Math.PI / 2); ped.rotateY(Math.PI / 2);
    b.add(ped, M.stone, new THREE.Matrix4().makeTranslation(TX, 1.5 + COL_H + 0.7 + 1.1, TZ));
    // a gold statue of Zeus inside the temple doorway (seen between the columns)
    const zeus = new THREE.CylinderGeometry(0.5, 0.7, 2.2, 8);
    b.add(zeus, M.gold, new THREE.Matrix4().makeTranslation(TX, 1.5 + 1.1, TZ - 1));

    // ---- houses around the square (mud-brick, flat roofs, outside the walls) ----
    const house = (x: number, z: number, w: number, d: number, h: number, yaw = 0) => {
      const m = new THREE.Matrix4().makeRotationY(yaw).setPosition(x, 0, z);
      b.add(boxGeo(V(-w / 2, 0, -d / 2), V(w / 2, h, d / 2), 1), M.mud, m);
      b.add(boxGeo(V(-w / 2 - 0.2, h, -d / 2 - 0.2), V(w / 2 + 0.2, h + 0.25, d / 2 + 0.2), 1), M.mudDark, m);
      // a door on the square-facing side
      b.add(boxGeo(V(-0.5, 0, d / 2 - 0.05), V(0.5, 1.8, d / 2 + 0.05), 1), M.woodDark, m);
    };
    house(-18, -8, 5, 4, 3.2, Math.PI / 2);
    house(-18, 2, 4.5, 4, 2.8, Math.PI / 2);
    house(-18, 10, 5, 4.5, 3.5, Math.PI / 2);
    house(18, -6, 5, 4, 3.0, -Math.PI / 2);
    house(18, 4, 4.5, 4, 3.2, -Math.PI / 2);
    house(18, 12, 5, 4, 2.9, -Math.PI / 2);
    house(-10, -18, 5, 4, 3.1, 0);
    house(2, -18, 4.5, 4, 2.8, 0);
    house(10, -18, 5, 4, 3.4, 0);
    // the two south houses sit well beyond the road (z 32), clear of the wide-shot foreground
    house(-20, 32, 5, 4, 3.0, Math.PI);
    house(18, 32, 4.5, 4, 3.2, Math.PI);
    // a market stall and jars inside the square (south-west corner)
    b.add(boxGeo(V(-11, 0, 8), V(-8, 0.15, 11), 1), M.wood);
    for (const [x, z] of [[-10.8, 8.3], [-10.2, 8.3], [-9.6, 8.3], [-8.4, 8.3]] as const) {
      const jar = new THREE.CylinderGeometry(0.25, 0.35, 0.7, 8);
      b.add(jar, M.mudDark, new THREE.Matrix4().makeTranslation(x, 0.5, z));
    }
    // cypress trees (cones on trunks) flanking the temple and the gate
    const cypress = (x: number, z: number, h: number) => {
      const trunk = new THREE.CylinderGeometry(0.15, 0.2, 1, 8);
      b.add(trunk, M.trunk, new THREE.Matrix4().makeTranslation(x, 0.5, z));
      const cone = new THREE.ConeGeometry(h * 0.18, h, 10);
      b.add(cone, M.leaf, new THREE.Matrix4().makeTranslation(x, 1 + h / 2, z));
    };
    cypress(-8, -15, 5); cypress(8, -15, 5.5); cypress(-6, 14, 4.5); cypress(6, 14, 5);
    cypress(-16, -14, 5); cypress(16, -14, 4.5);

    // ---- the old oxcart (centre of the square): wheels, bed, pole, yoke ----
    // two large wooden wheels (axis along x), the axle, and the bed between them
    for (const x of [-0.95, 0.95]) {
      const wheel = new THREE.CylinderGeometry(0.6, 0.6, 0.18, 16);
      wheel.rotateZ(Math.PI / 2); // axis along x
      b.add(wheel, M.woodDark, new THREE.Matrix4().makeTranslation(x, 0.6, 0));
      // hub + spokes
      const hub = new THREE.CylinderGeometry(0.15, 0.15, 0.24, 8);
      hub.rotateZ(Math.PI / 2);
      b.add(hub, M.wood, new THREE.Matrix4().makeTranslation(x, 0.6, 0));
      for (let i = 0; i < 4; i++) {
        const spoke = new THREE.BoxGeometry(0.1, 1.0, 0.08);
        const m = new THREE.Matrix4().makeRotationX((i * Math.PI) / 4).setPosition(x, 0.6, 0);
        b.add(spoke, M.wood, m);
      }
    }
    const axle = new THREE.CylinderGeometry(0.12, 0.12, 2.1, 8);
    axle.rotateZ(Math.PI / 2);
    b.add(axle, M.woodDark, new THREE.Matrix4().makeTranslation(0, 0.6, 0));
    // the bed: a wooden box with side rails, sitting on the axle
    b.add(boxGeo(V(-1.0, 0.75, -1.1), V(1.0, 0.95, 1.1), 1), M.wood);
    b.add(boxGeo(V(-1.0, 0.95, -1.1), V(-0.85, 1.35, 1.1), 1), M.woodDark); // left rail
    b.add(boxGeo(V(0.85, 0.95, -1.1), V(1.0, 1.35, 1.1), 1), M.woodDark); // right rail
    b.add(boxGeo(V(-1.0, 0.95, -1.1), V(1.0, 1.35, -0.95), 1), M.woodDark); // back rail
    b.add(boxGeo(V(-1.0, 0.95, 0.95), V(1.0, 1.35, 1.1), 1), M.woodDark); // front rail
    // the pole: from the cart bed sloping down to the south (toward the gate / the oxen)
    b.add(beamBetween(V(0, 0.85, 0.4), V(0, 0.45, 3.6), 0.16), M.woodDark);
    // the yoke: a horizontal bar across the pole at the knot's height, where the oxen stood
    b.add(beamBetween(V(-0.85, 1.0, 1.5), V(0.85, 1.0, 1.5), 0.14), M.wood);
    // yoke pegs at each end
    for (const x of [-0.85, 0.85]) {
      const peg = new THREE.CylinderGeometry(0.06, 0.06, 0.4, 6);
      b.add(peg, M.woodDark, new THREE.Matrix4().makeTranslation(x, 1.2, 1.5));
    }

    // ---- the Gordian Knot (the hero prop): a trefoil torus knot of cornel bark rope ----
    const knotGeo = new THREE.TorusKnotGeometry(0.42, 0.15, 120, 16, 2, 3);
    this.knot = new THREE.Mesh(knotGeo, M.rope);
    this.knot.position.set(KNOT[0], KNOT[1], KNOT[2]);
    this.knot.rotation.set(0.4, 0.3, 0.2);
    this.knot.castShadow = true;
    R.add(this.knot);
    // the two halves after the cut: smaller knots that fall to the ground
    const halfGeo = new THREE.TorusKnotGeometry(0.22, 0.09, 80, 12, 2, 3);
    this.halfKnot1 = new THREE.Mesh(halfGeo, M.ropeDark);
    this.halfKnot2 = new THREE.Mesh(halfGeo, M.rope);
    for (const h of [this.halfKnot1, this.halfKnot2]) { h.castShadow = true; h.visible = false; R.add(h); }

    // ---- red banners on poles around the square (they wave gently in update) ----
    for (const [x, z] of [[-12, -12], [12, -12], [-12, 12], [12, 12]] as const) {
      const pole = new THREE.CylinderGeometry(0.07, 0.07, 3.5, 8);
      b.add(pole, M.woodDark, new THREE.Matrix4().makeTranslation(x, 1.75, z));
      const banner = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.4), new THREE.MeshBasicMaterial({ color: new THREE.Color("#c0353a"), side: THREE.DoubleSide }));
      banner.position.set(x, 2.8, z);
      banner.castShadow = false;
      this.banners.push(banner); R.add(banner);
    }

    // ---- the lightning bolt (night only): a jagged tube from the sky to the temple roof ----
    this.boltMat = new THREE.MeshBasicMaterial({ color: new THREE.Color("#eef4ff"), transparent: true, opacity: 0, fog: false });
    this.bolt = new THREE.Mesh(boltGeo([8, 42, -32], [3, 0, -18], 1.7), this.boltMat);
    this.bolt.layers.set(NOINK);
    this.bolt.visible = false;
    R.add(this.bolt);

    // ---- bake the static batch into the scene ----
    b.build(R);
  }

  /** camera-relative sun, frozen per shot: the shot's mean view direction turned by az toward screen right, lifted by el */
  private shotSun(id: number, s: ShotDef, L: LightPreset) {
    let v = this.sunCache.get(id);
    if (v) return v;
    let fx = 0, fz = 0;
    for (let f = s.a; f < s.b; f += 3) {
      const c = camAt(id, f), x = c.look[0] - c.pos[0], z = c.look[2] - c.pos[2], n = Math.hypot(x, z) || 1;
      fx += x / n; fz += z / n;
    }
    const n = Math.hypot(fx, fz) || 1; fx /= n; fz /= n;
    const az = THREE.MathUtils.degToRad(L.az), el = THREE.MathUtils.degToRad(L.el);
    const hx = fx * Math.cos(az) - fz * Math.sin(az), hz = fz * Math.cos(az) + fx * Math.sin(az);
    v = new THREE.Vector3(hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)).normalize();
    this.sunCache.set(id, v);
    return v;
  }

  private actor(i: number) { while (this.actors.length <= i) this.actors.push(new Actor(this.root)); return this.actors[i]; }
  private fx(i: number) { while (this.fxs.length <= i) this.fxs.push(new Fx(this.root)); return this.fxs[i]; }

  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = SHOTS[id - 1], L = LIGHTS[s.light];
    const flash = s.light === "night" ? flashAt(f) : 0;
    // ---- camera ----
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.2; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK);
    // ---- light rig: camera-relative sun frozen per shot, two-tone uniforms, shadow fit ----
    // the lightning flash spikes the night light (the storm lights the city for a beat)
    const K = LOOK[s.light], sunDir = this.shotSun(id, s, L);
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI * (1 + 4 * flash);
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI * (1 + 5 * flash);
    let Rr = THREE.MathUtils.clamp(dist * 1.15 + 7, 12, 95);
    if (s.light === "golden") Rr = Math.max(Rr, 30);
    this.sun.position.copy(focus).addScaledVector(sunDir, 220); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 480; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 12);
    this.fill.intensity = 0;
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term; TONE.uBounce.value.set(...LOOK[s.light].bounce); TONE.uSat.value = LOOK[s.light].sat;
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    // ---- sky, fog, sun disc + halo, clouds ----
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((h, i) => untone(h, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color); this.fog.near = L.fogNear; this.fog.far = L.fogFar;
    scene.fog = this.fog; scene.background = null;
    const showSun = s.light === "golden";
    this.sunDisc.visible = this.sunHalo.visible = showSun;
    if (showSun) {
      this.sunDisc.position.copy(cam.position).addScaledVector(sunDir, 900);
      this.sunDisc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(1.7)));
      this.sunHalo.position.copy(this.sunDisc.position); this.sunHalo.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(24)));
      (this.sunHalo.material as THREE.SpriteMaterial).color.set(L.sunDisc).multiplyScalar(1.3);
    }
    for (let i = 0; i < this.clouds.length; i++) {
      const m = this.clouds[i], mat = m.material as THREE.MeshBasicMaterial;
      m.lookAt(cam.position.x, m.position.y, cam.position.z);
      mat.map = this.cloudMaps[s.light][i % 4];
      // the storm clouds drift slowly at night
      if (s.light === "night") m.position.x += Math.sin(t * 0.1 + i) * 0.02;
    }
    // ---- the lightning bolt: visible only while the flash spikes ----
    this.bolt.visible = flash > 0.02;
    this.boltMat.opacity = flash;
    // ---- the knot: whole until the cut, then two halves that fall to the ground ----
    const cut = f >= CUT_FRAME;
    this.knot.visible = !cut;
    const fallK = Math.min(1, Math.max(0, (f - CUT_FRAME) / 12));
    const fallY = 1 - fallK * fallK; // accelerating fall
    this.halfKnot1.visible = this.halfKnot2.visible = cut;
    this.halfKnot1.position.set(KNOT[0] - 0.45 * fallK, KNOT[1] * fallY, KNOT[2] + 0.35 * fallK);
    this.halfKnot2.position.set(KNOT[0] + 0.45 * fallK, KNOT[1] * fallY, KNOT[2] - 0.35 * fallK);
    this.halfKnot1.rotation.set(0.4 + fallK * 2, 0.3, 0.2);
    this.halfKnot2.rotation.set(0.4, 0.3 + fallK * 2, 0.2);
    // ---- the banners wave gently ----
    this.banners.forEach((bn, i) => {
      bn.rotation.y = 0.25 * Math.sin(t * 1.2 + i * 1.7);
    });
    // ---- cast + effects ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = stage(id, t, { pos: cam.position, right });
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const tint = s.light === "golden" ? "#ffcf9e" : "#ffffff";
    let ai = 0;
    const used: Actor[] = [];
    for (const p of st.places) {
      const sc2 = p.scale ?? 1;
      if (p.geo !== "swing" && !this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y + 1.1 * sc2, p.z), 3.5))) continue;
      const a = this.actor(ai++);
      const [w, h, k] = p.size ?? [300, 500, 0.5];
      a.r = this.pool.req(p.key, w, h, k, p.draw);
      a.mesh.visible = true;
      a.mesh.position.set(p.x, p.y, p.z);
      a.mesh.rotation.set(0, p.yaw ?? Math.atan2(cam.position.x - p.x, cam.position.z - p.z), p.roll ?? 0);
      a.mesh.scale.set(p.mirror ? -sc2 : sc2, sc2, sc2);
      if (a.mat.emissiveMap) a.mat.emissive.set(tint);
      a.mesh.castShadow = L.actorShadow;
      used.push(a);
    }
    for (let i = ai; i < this.actors.length; i++) this.actors[i].mesh.visible = false;
    let fi = 0;
    const fused: Fx[] = [];
    for (const p of st.fx) {
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y, p.z), Math.max(p.w, p.h)))) continue;
      const e = this.fx(fi++);
      e.r = this.pool.req(p.key, p.cw, p.ch, 1, p.draw);
      e.use(!!p.soft);
      e.mesh.visible = true;
      e.mesh.position.set(p.x, p.y, p.z);
      if (p.flat) e.mesh.rotation.set(-Math.PI / 2, 0, p.rot ?? 0);
      else { e.mesh.quaternion.copy(cam.quaternion); e.mesh.rotateZ(p.rot ?? 0); }
      e.mesh.scale.set(p.w, p.h, 1);
      fused.push(e);
    }
    for (let i = fi; i < this.fxs.length; i++) this.fxs[i].mesh.visible = false;
    this.pool.flush();
    for (const a of used) a.bind();
    for (const e of fused) e.bind();
    return focus;
  }
}
