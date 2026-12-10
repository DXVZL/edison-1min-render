// Edison 1879 world: Menlo Park lab interior, village street, Pearl Street block,
// map/diagram stage and a modern room corner — all procedural (no Kenney GLBs ship with
// the template: loadKit() resolves to {} and every kit prop is skipped gracefully).
// update(id, f, camera) poses everything for shot `id` at frame f (pure function of id + f).
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { staticFile } from "remotion";
import { Batch, boxGeo, V, lam, house, prop, Kit } from "./build";
import { beam, ctex, planksHD, beamHD, stoneHD, cobbleHD, grassHD, cloudHD, brick } from "./paint";
import { Pen } from "./toon";
import { LIGHTS, LOOK, LightPreset } from "./lights";
import { TONE, CHAR, twoTone, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Fx, stage } from "./cast";
import { RobloxAvatar } from "./roblox";
import { FPS, SHOTS, camAt, V3, smooth, FG_BENCH_SHOTS, bulbLevel, gasFlicker, dawnAt, mapLitAt, BULB, ShotDef } from "./story";

// ---------------- assets ----------------
// Kenney CC0 kit names (template contract). The .glb files do NOT ship in templates/bridge,
// so every load fails and is caught -> kit = {}. All kit props are therefore skipped;
// vegetation (trees/bushes/hedges) is procedural in build.ts, houses are procedural too.
const KENNEY = ["tree_oak", "tree_default", "tree_detailed", "tree_fat", "tree_cone", "tree-high-round", "tree", "plant_bushLarge", "plant_bushDetailed",
  "plant_bush", "hedge", "flower_redA", "flower_yellowA", "flower_purpleA", "grass_large", "grass", "lily_large", "lantern", "cart", "stall-red",
  "stall-green", "stall-bench", "banner-red", "banner-green", "windmill", "canoe"];
let kitP: Promise<Kit> | null = null;
export const loadKit = () => {
  if (!kitP) {
    const loader = new GLTFLoader();
    kitP = Promise.all(KENNEY.map((n) => loader.loadAsync(staticFile(`bridge/kenney/${n}.glb`)).then((g) => [n, g.scene] as const).catch(() => [n, null] as const)))
      .then((list) => Object.fromEntries(list.filter((e) => e[1]).map(([n, s]) => [n, s!])) as Kit);
  }
  return kitP;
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
const smokeTex = () => ctex("smoke", 256, 256, (g) => {
  const p = new Pen(g);
  for (const [x, y, r, c] of [[90, 150, 60, "#8f8d96"], [150, 120, 70, "#a3a1aa"], [170, 165, 55, "#8f8d96"], [120, 100, 50, "#b4b2ba"]] as const) p.ell(x, y, r, r * 0.85, c, 0);
});
/** chalkboard: bulb sketch + "110 volt" in chalk (scene 8) */
const chalkTex = () => ctex("chalk110", 1024, 512, (g) => {
  g.fillStyle = "#2e4038"; g.fillRect(0, 0, 1024, 512);
  g.strokeStyle = "rgba(240,240,225,0.92)"; g.fillStyle = "rgba(240,240,225,0.92)"; g.lineWidth = 7; g.lineCap = "round";
  g.beginPath(); g.arc(300, 210, 110, 0, Math.PI * 2); g.stroke(); // bulb glass
  g.beginPath(); g.moveTo(300, 320); g.lineTo(300, 380); g.stroke();
  g.beginPath(); g.moveTo(255, 210); g.quadraticCurveTo(300, 300, 345, 210); g.stroke(); // horseshoe filament
  g.font = "bold 92px sans-serif"; g.fillText("110 volt", 470, 250);
  g.font = "48px sans-serif"; g.fillText("filamen = hambatan tinggi", 470, 330);
  g.strokeStyle = "rgba(240,240,225,0.5)"; g.lineWidth = 4;
  g.beginPath(); g.moveTo(60, 430); g.lineTo(964, 430); g.stroke();
});
/** wall clock face (scene 23) */
const clockTex = () => ctex("edisonClock", 256, 256, (g) => {
  g.fillStyle = "#f7f1e1"; g.strokeStyle = "#221f2e"; g.lineWidth = 10;
  g.beginPath(); g.arc(128, 128, 112, 0, 7); g.fill(); g.stroke();
  g.lineCap = "round";
  for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6; g.lineWidth = 7; g.beginPath(); g.moveTo(128 + 82 * Math.cos(a), 128 + 82 * Math.sin(a)); g.lineTo(128 + 98 * Math.cos(a), 128 + 98 * Math.sin(a)); g.stroke(); }
});

type Mats = Record<string, THREE.Material>;

export class World {
  root = new THREE.Group();
  private pool = new Pool();
  private rbx: RobloxAvatar[] = [];
  private fxs: Fx[] = [];
  private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight; private fill: THREE.DirectionalLight;
  private sky: THREE.Mesh; private skyMat: THREE.ShaderMaterial;
  private fog = new THREE.Fog("#bccbec", 25, 420);
  private sunDisc: THREE.Sprite; private sunHalo: THREE.Sprite;
  private sunCache = new Map<number, THREE.Vector3>();
  private cloudMaps: Record<"day" | "golden" | "night", THREE.Texture[]>;
  private clouds: THREE.Mesh[] = [];
  private smoke: { m: THREE.Mesh; mat: THREE.MeshLambertMaterial; top: V3; k: number }[] = [];
  private frustum = new THREE.Frustum();
  private m4 = new THREE.Matrix4(); private v = new THREE.Vector3(); private sph = new THREE.Sphere();
  // sets
  private labG = new THREE.Group(); private villageG = new THREE.Group();
  private pearlG = new THREE.Group(); private mapG = new THREE.Group(); private modernG = new THREE.Group();
  // hero bulb + lights
  private bulbLight: THREE.PointLight; private filament: THREE.Mesh; private filamentMat: THREE.MeshBasicMaterial;
  private bulbGlow: THREE.Sprite; private gasLight: THREE.PointLight; private gasFlame: THREE.Mesh; private gasGlow: THREE.Sprite;
  private gasFlameMat: THREE.MeshBasicMaterial; private arcLight: THREE.PointLight; private arcGlow: THREE.Sprite;
  private modernLight: THREE.PointLight;
  private clockMin!: THREE.Mesh; private clockHour!: THREE.Mesh;
  private mapDots: THREE.Mesh[] = []; private mapDotMat: THREE.MeshBasicMaterial[] = [];
  private fgBench = new THREE.Group();

  constructor(kit: Kit) {
    const R = this.root, M: Mats = {};
    R.add(this.labG, this.villageG, this.pearlG, this.mapG, this.modernG);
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

    // ---- shared materials ----
    M.grass = lam("grassHD", () => ({ map: grassHD() }));
    M.cobble = lam("cobbleHD", () => ({ map: cobbleHD() }));
    M.planks = lam("planksHD", () => ({ map: planksHD() }));
    M.wood = lam("wood", () => ({ map: beam() }));
    M.beam = lam("beamHD", () => ({ map: beamHD() }));
    M.wall = lam("wallHD", () => ({ map: stoneHD("wallHD", ["#c9bcaa", "#bfb19f", "#d1c5b4", "#b8aa97"], "#958776") }));
    M.brick = lam("brickHD", () => ({ map: brick() }));
    M.iron = twoTone(new THREE.MeshPhongMaterial({ color: "#3d414c", specular: "#8a8a8a", shininess: 60 }), 0.15);
    M.brass = twoTone(new THREE.MeshPhongMaterial({ color: "#b08a3e", specular: "#d8c080", shininess: 70 }), 0.15);
    M.dark = lam("darkwood", () => ({ color: "#4a3423" }));
    M.glassGreen = lam("flaskG", () => ({ color: "#3f7a5a" }));
    M.glassAmber = lam("flaskA", () => ({ color: "#b07a2e" }));
    M.glassBlue = lam("flaskB", () => ({ color: "#3f6f8a" }));
    M.paper = lam("paper", () => ({ color: "#f2ead2" }));
    M.chalk = lam("chalk", () => ({ map: chalkTex() }));
    M.clock = lam("edclock", () => ({ map: clockTex() }));
    M.mapDark = lam("mapDark", () => ({ color: "#0d1830" }));

    // ---- ground (one big lawn + cobble streets) ----
    {
      const b = new Batch();
      b.add(quadUp(-400, 400, -400, 400, 100, 100, -0.05), M.grass);
      b.add(quadUp(-70, 70, 140, 160, 35, 5, 0.0), M.cobble); // village street
      b.add(quadUp(140, 205, -11, 11, 16, 5, 0.0), M.cobble); // pearl street
      b.add(quadUp(-16, 16, -7, 7, 8, 3.5, 0.01), M.planks); // lab floor
      b.build(R);
    }

    this.buildLab(M);
    this.buildVillage(M, kit);
    this.buildPearl(M, kit);
    this.buildMapStage(M);
    this.buildModern(M);

    // ---- hero bulb (lab centre table) + its light + glow ----
    this.filamentMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.05, 0.03, 0.01), toneMapped: false });
    const filGeo = new THREE.TorusGeometry(0.11, 0.014, 8, 24, Math.PI);
    this.filament = new THREE.Mesh(filGeo, this.filamentMat);
    this.filament.position.set(BULB[0], BULB[1] + 0.02, BULB[2]);
    this.filament.layers.set(NOINK);
    const glassMat = new THREE.MeshPhongMaterial({ color: "#d8e6ee", transparent: true, opacity: 0.28, shininess: 120, specular: "#ffffff" });
    const glass = new THREE.Mesh(new THREE.SphereGeometry(0.27, 24, 18), glassMat);
    glass.position.set(...BULB); glass.layers.set(NOINK);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.16, 16), M.brass);
    base.position.set(BULB[0], BULB[1] - 0.3, BULB[2]);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.2, 8), M.iron);
    stem.position.set(BULB[0], BULB[1] - 0.18, BULB[2]);
    this.bulbLight = new THREE.PointLight(new THREE.Color(1.0, 0.62, 0.25), 0, 30, 1.6);
    this.bulbLight.position.set(BULB[0], BULB[1], BULB[2]);
    this.bulbGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: new THREE.Color(1, 0.75, 0.4), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    this.bulbGlow.position.set(...BULB); this.bulbGlow.scale.setScalar(0.01); this.bulbGlow.layers.set(NOINK);
    this.labG.add(this.filament, glass, base, stem, this.bulbLight, this.bulbGlow);

    // ---- gas lamp hero (village, at 10,0,147.5) ----
    this.gasFlameMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.3, 0.45), toneMapped: false });
    this.gasFlame = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), this.gasFlameMat);
    this.gasFlame.position.set(10, 2.85, 147.5); this.gasFlame.layers.set(NOINK);
    this.gasLight = new THREE.PointLight(new THREE.Color(1.0, 0.6, 0.25), 0, 16, 1.8);
    this.gasLight.position.set(10, 2.85, 147.5);
    this.gasGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: new THREE.Color(1, 0.62, 0.28), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    this.gasGlow.position.set(10, 2.85, 147.5); this.gasGlow.scale.setScalar(0.01); this.gasGlow.layers.set(NOINK);
    this.villageG.add(this.gasFlame, this.gasLight, this.gasGlow);

    // ---- arc lamp (scene 7, village) ----
    this.arcLight = new THREE.PointLight(new THREE.Color(0.85, 0.9, 1.0), 0, 40, 1.6);
    this.arcLight.position.set(-4, 4.6, 150);
    this.arcGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: new THREE.Color(0.9, 0.95, 1.0), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    this.arcGlow.position.set(-4, 4.6, 150); this.arcGlow.scale.setScalar(0.01); this.arcGlow.layers.set(NOINK);
    this.villageG.add(this.arcLight, this.arcGlow);

    // ---- modern room light ----
    this.modernLight = new THREE.PointLight(new THREE.Color(1.0, 0.65, 0.3), 0, 14, 1.6);
    this.modernLight.position.set(58, 2.2, 148);
    this.modernG.add(this.modernLight);

    // ---- chimney / train smoke ----
    const smokeT = smokeTex();
    for (const [top, n] of [[[-32, 11, 166], 6], [[134, 15, 0], 6], [[-30, 3.4, 150], 5]] as const)
      for (let k = 0; k < n; k++) {
        const mat = new THREE.MeshLambertMaterial({ map: smokeT, transparent: true, depthWrite: false });
        const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
        m.layers.set(NOINK);
        this.smoke.push({ m, mat, top: top as unknown as V3, k: k / n });
        (top[2] > 100 ? this.villageG : this.pearlG).add(m);
      }

    // ---- foreground bench (camera-relative, toggled per shot) ----
    {
      const b = new Batch();
      b.add(boxGeo(V(-0.9, 0, -0.35), V(0.9, 0.08, 0.35), 2), M.wood);
      for (const s of [-1, 1]) for (const e of [-1, 1]) b.add(boxGeo(V(s * 0.8 + e * 0.03 - 0.05, 0, e * 0.28), V(s * 0.8 + e * 0.03 + 0.05, 0.95, e * 0.28 + 0.07), 0), M.dark);
      const flask = (x: number, z: number, mat: THREE.Material) => {
        b.add(new THREE.CylinderGeometry(0.09, 0.11, 0.22, 10), mat, new THREE.Matrix4().makeTranslation(x, 0.19, z));
        b.add(new THREE.CylinderGeometry(0.03, 0.05, 0.14, 8), mat, new THREE.Matrix4().makeTranslation(x, 0.36, z));
      };
      flask(-0.55, -0.1, M.glassGreen); flask(-0.2, 0.12, M.glassAmber); flask(0.15, -0.12, M.glassBlue);
      b.add(new THREE.TorusGeometry(0.14, 0.03, 8, 20), M.brass, new THREE.Matrix4().makeTranslation(0.55, 0.18, 0.1));
      b.add(boxGeo(V(0.3, 0.08, -0.3), V(0.75, 0.14, 0.05), 0), M.paper);
      b.build(this.fgBench, false);
      this.fgBench.visible = false;
      R.add(this.fgBench);
    }
  }

  // ---- lab interior: long room x[-16,16] z[-7,7], benches z=+-4.8, centre table at origin ----
  private buildLab(M: Mats) {
    const b = new Batch();
    // walls (back z=-7, front z=+7, sides x=+-16), height 5.5; window openings are painted bright planes
    b.add(boxGeo(V(-16, 0, -7.2), V(16, 5.5, -7), 2), M.wall);
    b.add(boxGeo(V(-16, 0, 7), V(16, 5.5, 7.2), 2), M.wall);
    b.add(boxGeo(V(-16.2, 0, -7), V(-16, 5.5, 7), 2), M.wall);
    b.add(boxGeo(V(16, 0, -7), V(16.2, 5.5, 7), 2), M.wall);
    b.add(boxGeo(V(-16, 5.5, -7.2), V(16, 5.9, 7.2), 2, true), M.dark); // ceiling slab (bottom=true: visible from inside)
    for (let x = -12; x <= 12; x += 6) { // roof beams
      b.add(boxGeo(V(x - 0.15, 5.0, -7), V(x + 0.15, 5.5, 7), 0), M.beam);
    }
    // windows on the back wall (bright planes, slightly proud of the wall)
    const winMat = lam("winDay", () => ({ color: "#cfe3f2" }));
    for (const x of [-11, -4, 4, 11]) {
      b.add(boxGeo(V(x - 1.1, 2.2, -7.05), V(x + 1.1, 4.2, -6.98), 0), winMat);
      b.add(boxGeo(V(x - 0.08, 2.2, -7.08), V(x + 0.08, 4.2, -6.96), 0), M.dark); // mullion
      b.add(boxGeo(V(x - 1.1, 3.15, -7.08), V(x + 1.1, 3.3, -6.96), 0), M.dark);
    }
    // benches along both walls
    for (const zc of [-4.8, 4.8]) {
      b.add(boxGeo(V(-14, 0.9, zc - 0.6), V(14, 1.02, zc + 0.6), 2), M.wood);
      for (let x = -13; x <= 13; x += 4) b.add(boxGeo(V(x - 0.08, 0, zc - 0.5), V(x + 0.08, 0.9, zc + 0.5), 0), M.dark);
      // bench props: flasks, coils, books, small bulbs
      for (let x = -12; x <= 12; x += 3) {
        const mat = [M.glassGreen, M.glassAmber, M.glassBlue][((x + 12) / 3) % 3];
        b.add(new THREE.CylinderGeometry(0.09, 0.11, 0.22, 10), mat, new THREE.Matrix4().makeTranslation(x, 1.13, zc + 0.2));
        b.add(new THREE.CylinderGeometry(0.03, 0.05, 0.14, 8), mat, new THREE.Matrix4().makeTranslation(x, 1.3, zc + 0.2));
      }
      for (let x = -10.5; x <= 12; x += 6) {
        b.add(new THREE.TorusGeometry(0.14, 0.03, 8, 20), M.brass, new THREE.Matrix4().makeTranslation(x, 1.12, zc - 0.25));
        b.add(boxGeo(V(x - 0.3, 1.02, zc - 0.45), V(x + 0.3, 1.1, zc - 0.05), 0), M.paper);
      }
    }
    // centre table (hero bulb stands here)
    b.add(boxGeo(V(-1.1, 0, -0.6), V(1.1, 0.95, 0.6), 2), M.wood);
    for (const [sx, sz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]] as const)
      b.add(boxGeo(V(sx * 1.0, 0, sz * 0.5), V(sx * 1.0 + 0.1, 0.95, sz * 0.5 + 0.1), 0), M.dark);
    b.add(boxGeo(V(-0.9, 0.95, -0.5), V(0.9, 1.0, 0.5), 0), M.paper); // table top cloth/paper
    // blackboard (scene 8) on the back wall
    b.add(boxGeo(V(-8.2, 1.2, -6.98), V(-3.8, 3.4, -6.9), 0), M.chalk);
    // patent wall (scene 36): grid of small documents on the back wall, right side
    for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++)
      b.add(boxGeo(V(6.2 + c * 1.1, 1.6 + r * 1.1, -6.98), V(7.1 + c * 1.1, 2.5 + r * 1.1, -6.9), 0), M.paper);
    // clock face (scene 23) on the back wall, left of centre
    b.add(new THREE.CylinderGeometry(0.55, 0.55, 0.06, 24).rotateX(Math.PI / 2), M.clock, new THREE.Matrix4().makeTranslation(4, 3.4, -6.95));
    // vacuum pump (scene 19): big cylinder + piston on the floor, left bench end
    b.add(new THREE.CylinderGeometry(0.5, 0.55, 1.2, 16), M.iron, new THREE.Matrix4().makeTranslation(-13.5, 0.6, -4.8));
    b.add(new THREE.CylinderGeometry(0.08, 0.08, 1.0, 8), M.brass, new THREE.Matrix4().makeTranslation(-13.5, 1.6, -4.8));
    // cotton spool (scene 20) on the near bench
    b.add(new THREE.CylinderGeometry(0.16, 0.16, 0.3, 14).rotateZ(Math.PI / 2), M.paper, new THREE.Matrix4().makeTranslation(-2.5, 1.17, -4.8));
    // toaster (scene 13) on the centre table's left end — small box with slots
    b.add(boxGeo(V(-2.6, 1.02, -5.1), V(-1.9, 1.35, -4.5), 0), M.iron);
    // bamboo bundle (scene 28) on the near bench
    for (let i = 0; i < 4; i++)
      b.add(new THREE.CylinderGeometry(0.06, 0.06, 1.4, 8).rotateZ(Math.PI / 2), M.glassGreen, new THREE.Matrix4().makeTranslation(-1.5 + i * 0.16, 1.12, 4.8));
    // phonograph (scene 36) + film camera on the far bench
    b.add(new THREE.CylinderGeometry(0.22, 0.26, 0.18, 14), M.dark, new THREE.Matrix4().makeTranslation(-6, 1.11, 4.8));
    b.add(new THREE.ConeGeometry(0.3, 0.5, 14).rotateZ(-Math.PI / 2.4), M.brass, new THREE.Matrix4().makeTranslation(-6, 1.45, 4.8));
    b.add(boxGeo(V(-4.4, 1.02, 4.5), V(-3.6, 1.5, 5.1), 0), M.dark);
    b.add(new THREE.CylinderGeometry(0.09, 0.09, 0.16, 10).rotateX(Math.PI / 2), M.iron, new THREE.Matrix4().makeTranslation(-4, 1.26, 4.42));
    // sample jars (scene 14) — rows of tiny jars on both benches
    for (let x = -8; x <= 8; x += 1.2) {
      b.add(new THREE.CylinderGeometry(0.07, 0.07, 0.18, 8), M.glassAmber, new THREE.Matrix4().makeTranslation(x, 1.11, -4.8));
      b.add(new THREE.CylinderGeometry(0.07, 0.07, 0.18, 8), M.glassBlue, new THREE.Matrix4().makeTranslation(x + 0.6, 1.11, 4.8));
    }
    b.build(this.labG);
    // clock hands (dynamic, positioned in update)
    this.clockMin = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.34, 0.01), new THREE.MeshBasicMaterial({ color: "#221f2e" }));
    this.clockHour = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.22, 0.01), new THREE.MeshBasicMaterial({ color: "#221f2e" }));
    this.clockMin.position.set(4, 3.4, -6.9); this.clockHour.position.set(4, 3.4, -6.89);
    this.clockMin.geometry.translate(0, 0.14, 0); this.clockHour.geometry.translate(0, 0.08, 0);
    this.labG.add(this.clockMin, this.clockHour);
  }

  // ---- village street: houses along z=135 / z=165, street z[140,160], lab building at (-32,166) ----
  private buildVillage(M: Mats, kit: Kit) {
    const b = new Batch();
    // gas lamp posts (hero at x=10 + two more down the street)
    for (const x of [10, -14, 26]) {
      b.add(new THREE.CylinderGeometry(0.07, 0.1, 3.1, 10), M.iron, new THREE.Matrix4().makeTranslation(x, 1.55, 147.5));
      b.add(boxGeo(V(x - 0.22, 3.1, 147.28), V(x + 0.22, 3.55, 147.72), 0), M.iron);
      b.add(boxGeo(V(x - 0.16, 3.15, 147.34), V(x + 0.16, 3.5, 147.66), 0), lam("gasGlass" + x, () => ({ color: "#ffe9b0" })));
    }
    // arc lamp pole (scene 7)
    b.add(new THREE.CylinderGeometry(0.09, 0.12, 4.6, 10), M.iron, new THREE.Matrix4().makeTranslation(-4, 2.3, 150));
    b.add(new THREE.SphereGeometry(0.28, 14, 10), lam("arcGlass", () => ({ color: "#e8f2ff" })), new THREE.Matrix4().makeTranslation(-4, 4.6, 150));
    // train (scene 26): locomotive + 2 cars on the street
    b.add(boxGeo(V(-34, 0.4, 148.6), V(-29, 2.6, 151.4), 2), M.iron);
    b.add(new THREE.CylinderGeometry(0.7, 0.7, 3.2, 14).rotateZ(Math.PI / 2), M.dark, new THREE.Matrix4().makeTranslation(-31.5, 2.2, 150));
    b.add(new THREE.CylinderGeometry(0.18, 0.24, 1.4, 10), M.iron, new THREE.Matrix4().makeTranslation(-33.2, 3.6, 150));
    for (const cx of [-27.5, -24.5]) b.add(boxGeo(V(cx - 1.2, 0.4, 148.8), V(cx + 1.2, 2.0, 151.2), 2), M.wood);
    // timeline props (scene 38): campfire, candle, gas lamp, bulb on posts along z=155
    b.add(new THREE.ConeGeometry(0.5, 0.9, 10), lam("fire", () => ({ color: "#e8702a" })), new THREE.Matrix4().makeTranslation(-14, 0.45, 155));
    b.add(new THREE.CylinderGeometry(0.05, 0.06, 0.5, 8), M.paper, new THREE.Matrix4().makeTranslation(-6, 0.25, 155));
    b.add(new THREE.CylinderGeometry(0.06, 0.06, 3.0, 10), M.iron, new THREE.Matrix4().makeTranslation(2, 1.5, 155));
    b.add(new THREE.SphereGeometry(0.22, 12, 10), lam("tlBulb", () => ({ color: "#ffe9b0" })), new THREE.Matrix4().makeTranslation(2, 3.2, 155));
    b.add(new THREE.CylinderGeometry(0.06, 0.06, 3.0, 10), M.iron, new THREE.Matrix4().makeTranslation(10, 1.5, 155));
    b.add(new THREE.SphereGeometry(0.26, 14, 10), lam("tlBulb2", () => ({ color: "#ffe9b0" })), new THREE.Matrix4().makeTranslation(10, 3.2, 155));
    b.build(this.villageG);
    // houses: near row (z=135, fronts face +z) and far row (z=165, fronts face -z)
    let x = -64;
    const r = (() => { let s = 11; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; })();
    while (x < 64) {
      const w = 8 + Math.floor(r() * 3) * 2, h = [7, 8.4, 9.8][Math.floor(r() * 3)];
      house(b, x + w / 2, 135, 0, w, 8, h, Math.floor(r() * 8));
      x += w + (r() < 0.25 ? 3 : 0.5);
    }
    x = -64;
    while (x < 64) {
      const w = 8 + Math.floor(r() * 3) * 2, h = [7, 8.4, 9.8][Math.floor(r() * 3)];
      if (Math.abs(x + w / 2 + 32) > 12) house(b, x + w / 2, 165, Math.PI, w, 8, h, Math.floor(r() * 8)); // gap for the lab building
      x += w + (r() < 0.25 ? 3 : 0.5);
    }
    house(b, -32, 166, Math.PI, 16, 10, 9.8, 3); // Menlo Park lab, two storeys
    b.build(this.villageG);
    // trees along the street (procedural cartoon vegetation)
    for (let tx = -60; tx <= 60; tx += 18) {
      prop(b, kit, "tree_oak", tx + 4, 0, 138.5, 7 + (tx % 3), tx);
      prop(b, kit, "tree_default", tx + 11, 0, 161.5, 6 + (tx % 2), tx * 2);
    }
    b.build(this.villageG);
    // electric street lamps (scene 27): warm globes, no individual lights (one shared glow via gasLight reuse is off;
    // the globes are bright lambert + the night preset keeps the street readable)
    const b2 = new Batch();
    for (const x of [-20, -4, 12, 28]) {
      b2.add(new THREE.CylinderGeometry(0.07, 0.1, 3.4, 10), M.iron, new THREE.Matrix4().makeTranslation(x, 1.7, 152.5));
      b2.add(new THREE.SphereGeometry(0.24, 12, 10), lam("elecLamp" + x, () => ({ color: "#ffdf9e" })), new THREE.Matrix4().makeTranslation(x, 3.55, 152.5));
    }
    b2.build(this.villageG);
  }

  // ---- Pearl Street: wide Manhattan block centred (170,0,0), station at (185,-22) ----
  private buildPearl(M: Mats, kit: Kit) {
    const b = new Batch();
    const r = (() => { let s = 23; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; })();
    let x = 142;
    while (x < 198) {
      const w = 10 + Math.floor(r() * 3) * 2, h = [10, 12, 14][Math.floor(r() * 3)];
      house(b, x + w / 2, -16, 0, w, 10, h, Math.floor(r() * 8));
      x += w + 1;
    }
    x = 142;
    while (x < 198) {
      const w = 10 + Math.floor(r() * 3) * 2, h = [10, 12, 14][Math.floor(r() * 3)];
      house(b, x + w / 2, 16, Math.PI, w, 10, h, Math.floor(r() * 8));
      x += w + 1;
    }
    // Pearl Street Station: big brick terminal block closing the west vista + chimney
    // (placed at the street's west end so the east->west wide sees it past the crowd;
    // behind the south house row it would be occluded from every street-level angle)
    b.add(boxGeo(V(126, 0, -11), V(142, 12, 11), 2), M.brick);
    b.add(boxGeo(V(126, 12, -11), V(142, 13, 11), 2), M.dark);
    b.add(new THREE.CylinderGeometry(0.9, 1.2, 14, 14), M.brick, new THREE.Matrix4().makeTranslation(134, 8, 0));
    // lit windows on the station's east face (toward the street / camera)
    const litWin = lam("litWin", () => ({ color: "#ffd98a" }));
    for (let i = 0; i < 6; i++) b.add(boxGeo(V(141.95, 2, -8.5 + i * 3.4), V(142.05, 3.6, -7 + i * 3.4), 0), litWin);
    b.build(this.pearlG);
    for (let tx = 146; tx <= 196; tx += 16) prop(b, kit, "tree_oak", tx, 0, -12.5, 8, tx);
    b.build(this.pearlG);
  }

  // ---- map / diagram stage (0,0,-170): dark plane, glowing city dots, system nodes, montage props ----
  private buildMapStage(M: Mats) {
    const b = new Batch();
    b.add(quadUp(-30, 30, -190, -150, 15, 10, 0.0), M.mapDark);
    // system diagram (scene 30): plant -> cable poles -> houses
    b.add(boxGeo(V(-16, 0, -176), V(-8, 6, -170), 2), M.brick);
    b.add(new THREE.CylinderGeometry(0.7, 0.9, 7, 12), M.brick, new THREE.Matrix4().makeTranslation(-14, 3.5, -173));
    for (const [hx, hz] of [[-2, -168], [6, -172], [12, -166]] as const) {
      b.add(boxGeo(V(hx - 2, 0, hz - 2), V(hx + 2, 3.5, hz + 2), 2), M.wall);
      b.add(boxGeo(V(hx - 2.4, 3.5, hz - 2.4), V(hx + 2.4, 5.2, hz + 2.4), 2), M.dark);
    }
    for (const px of [-6, 0, 6]) { // cable poles + wires (thin boxes)
      b.add(boxGeo(V(px - 0.08, 0, -170.1), V(px + 0.08, 4.5, -169.9), 0), M.iron);
    }
    b.add(boxGeo(V(-8, 4.2, -170.05), V(12, 4.35, -169.95), 0), M.iron);
    // montage props (scene 34): motor, train, fridge, computer in a row
    b.add(new THREE.CylinderGeometry(0.8, 0.8, 1.6, 14).rotateZ(Math.PI / 2), M.iron, new THREE.Matrix4().makeTranslation(-18, 0.9, -160));
    b.add(boxGeo(V(-14, 0.4, -161.5), V(-10, 2.4, -158.5), 2), M.iron);
    b.add(new THREE.CylinderGeometry(0.5, 0.5, 0.3, 12).rotateX(Math.PI / 2), M.dark, new THREE.Matrix4().makeTranslation(-13, 0.5, -158.4));
    b.add(boxGeo(V(-2, 0, -161.5), V(0, 3.2, -159.5), 2), lam("fridge", () => ({ color: "#dfe6ea" })));
    b.add(boxGeo(V(8, 0.9, -161.5), V(12, 2.2, -160.5), 2), M.dark);
    b.add(boxGeo(V(8.5, 2.2, -161.4), V(11.5, 4.2, -160.6), 0), lam("screen", () => ({ color: "#9fd4ff" })));
    // packages (scene 15)
    for (let i = 0; i < 5; i++) b.add(boxGeo(V(-24 + i * 1.4, 0, -152 + (i % 2)), V(-23 + i * 1.4, 0.9, -151 + (i % 2)), 0), M.wood);
    b.build(this.mapG);
    // city dots (scene 33): 24 glowing points, lit progressively by mapLitAt
    for (let i = 0; i < 24; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.15, 0.1, 0.05), toneMapped: false });
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), mat);
      const gx = -26 + (i % 8) * 7.2, gz = -186 + Math.floor(i / 8) * 9;
      dot.position.set(gx, 0.35, gz);
      dot.layers.set(NOINK);
      this.mapDots.push(dot); this.mapDotMat.push(mat);
      this.mapG.add(dot);
    }
  }

  // ---- modern room corner (scene 39): at (58,0,148) ----
  private buildModern(M: Mats) {
    const b = new Batch();
    b.add(boxGeo(V(54, 0, 152), V(64, 4.5, 152.2), 2), M.wall); // back wall
    b.add(boxGeo(V(54, 0, 144), V(64, 0.06, 152), 4), M.planks); // floor
    b.add(boxGeo(V(55, 0, 148.5), V(59, 0.9, 150.5), 0), lam("sofa", () => ({ color: "#5a6a8a" }))); // sofa
    b.add(boxGeo(V(55.2, 0.9, 148.7), V(58.8, 1.6, 149.2), 0), lam("sofa2", () => ({ color: "#6a7a9a" })));
    b.add(boxGeo(V(60.5, 0, 151.6), V(61.0, 0.5, 152.05), 0), M.paper); // switch plate on the wall
    b.add(new THREE.CylinderGeometry(0.05, 0.07, 1.6, 8), M.iron, new THREE.Matrix4().makeTranslation(57.5, 0.8, 147));
    b.add(new THREE.SphereGeometry(0.2, 12, 10), lam("modBulb", () => ({ color: "#ffe9b0" })), new THREE.Matrix4().makeTranslation(57.5, 1.75, 147));
    b.build(this.modernG);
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

  /** Roblox avatar pool by render index: rebuilt only when the outfit key at that
   *  index changes (i.e. on shot changes); within a shot the mapping is stable. */
  private rbxAt(i: number, o: import("./toon").Outfit, okey: string) {
    while (this.rbx.length <= i) {
      const a = new RobloxAvatar(o, okey);
      this.rbx.push(a);
      this.root.add(a.group);
    }
    const a = this.rbx[i];
    if (a.okey !== okey) a.rebuild(o, okey);
    return a;
  }
  private fx(i: number) { while (this.fxs.length <= i) this.fxs.push(new Fx(this.root)); return this.fxs[i]; }

  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = SHOTS[id - 1], L = LIGHTS[s.light];
    // ---- camera ----
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.2; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK);
    // ---- light rig: camera-relative sun frozen per shot, two-tone uniforms, shadow fit ----
    const K = LOOK[s.light], sunDir = this.shotSun(id, s, L);
    const dawn = dawnAt(f);
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI + dawn * 0.35;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI + dawn * 1.2;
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
      (mat.color as THREE.Color).set(s.light === "night" ? 0.35 : 1.1, s.light === "night" ? 0.38 : 1.1, s.light === "night" ? 0.55 : 1.1);
    }
    // ---- set visibility ----
    this.labG.visible = s.set === "lab";
    this.villageG.visible = s.set === "village";
    this.pearlG.visible = s.set === "pearl";
    this.mapG.visible = s.set === "map";
    this.modernG.visible = s.set === "modern";
    // ---- hero bulb + gas + arc lights ----
    const lvl = bulbLevel(f);
    this.bulbLight.intensity = lvl * 60; // v3: lampu pijar jauh lebih terang
    this.filamentMat.color.setRGB(0.05 + 3.2 * lvl, 0.03 + 1.9 * lvl, 0.01 + 0.75 * lvl);
    this.bulbGlow.scale.setScalar(0.01 + lvl * 4.2); // v3: halo lebih besar
    (this.bulbGlow.material as THREE.SpriteMaterial).opacity = lvl;
    const gasOn = s.light === "night" || id === 27 ? 1 : 0;
    const fl = gasFlicker(f);
    this.gasLight.intensity = gasOn * fl * 18; // v3: lampu gas 2x
    this.gasFlame.visible = gasOn > 0; // unlit lamp shows no flame in daylight shots
    this.gasFlameMat.color.setRGB(2.2 * fl * (0.4 + 0.6 * gasOn), 1.3 * fl * (0.4 + 0.6 * gasOn), 0.45 * (0.4 + 0.6 * gasOn));
    this.gasGlow.scale.setScalar(0.01 + gasOn * fl * 2.6); // v3: halo gas lebih besar
    (this.gasGlow.material as THREE.SpriteMaterial).opacity = gasOn * 0.85;
    const arcOn = id === 7 ? 1 : 0;
    this.arcLight.intensity = arcOn * 40; // v3: arc lamp 1.5x
    this.arcGlow.scale.setScalar(0.01 + arcOn * 6); // v3: halo arc lebih besar
    (this.arcGlow.material as THREE.SpriteMaterial).opacity = arcOn;
    this.modernLight.intensity = id === 39 ? 7 + 2 * Math.sin(f * 0.1) : 0;
    // ---- clock hands (scene 23 spins through 13.5 hours) ----
    if (id === 23) {
      const p = (f - SHOTS[22].a) / 360;
      this.clockMin.rotation.z = -p * 40 * Math.PI;
      this.clockHour.rotation.z = -p * 40 * Math.PI / 12;
    }
    // ---- map dots light up progressively (scene 33) ----
    const lit = mapLitAt(f);
    this.mapDots.forEach((d, i) => {
      const on = id === 33 ? (i / 24 < lit ? 1 : 0) : id === 15 ? (i % 3 === 0 ? 1 : 0) : 0;
      this.mapDotMat[i].color.setRGB(0.15 + 2.6 * on, 0.1 + 1.7 * on, 0.05 + 0.6 * on);
      d.visible = s.set === "map";
    });
    // ---- smoke ----
    for (const sm of this.smoke) {
      const u = (t * 0.11 + sm.k) % 1, sz = 3 + u * 9;
      sm.m.position.set(sm.top[0] - u * 18, sm.top[1] + u * 13 + u * u * 4, sm.top[2] + u * 3);
      sm.m.scale.set(sz, sz, 1); sm.m.quaternion.copy(cam.quaternion);
      sm.mat.opacity = 0.85 * (1 - u) ** 1.2;
    }
    // ---- foreground bench (camera-relative, bottom-left) ----
    if (FG_BENCH_SHOTS.has(id)) {
      const fwd = new THREE.Vector3().subVectors(new THREE.Vector3(...c.look), new THREE.Vector3(...c.pos)).normalize();
      const right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0)).normalize();
      const p = new THREE.Vector3(...c.pos).addScaledVector(fwd, 2.1).addScaledVector(right, -1.25);
      p.y = 0;
      this.fgBench.position.copy(p);
      this.fgBench.rotation.y = Math.atan2(fwd.x, fwd.z) + Math.PI / 2;
      this.fgBench.visible = true;
    } else this.fgBench.visible = false;
    // ---- cast + effects ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = stage(id, t, { pos: cam.position, right });
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    // ---- cast: blocky Roblox avatars (real 3D boxes, not billboards) ----
    let ri = 0;
    for (const p of st.places) {
      if (!p.rbx) continue;
      const sc2 = (p.scale ?? 1) * 1.2; // avatar is 1.80 m; x1.2 matches the old 2.16 m framing
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y + 1.1 * sc2, p.z), 3.5))) continue;
      const a = this.rbxAt(ri++, p.rbx.o, p.rbx.okey);
      a.group.visible = true;
      a.group.position.set(p.x, p.y, p.z);
      a.group.rotation.set(0, p.yaw ?? Math.atan2(cam.position.x - p.x, cam.position.z - p.z), p.roll ?? 0);
      a.group.scale.setScalar(sc2);
      a.pose({ expr: p.rbx.expr, blink: p.rbx.blink, mode: p.rbx.mode, phase: p.rbx.phase, wave: p.rbx.wave, headTilt: p.rbx.headTilt }, !!p.rbx.o.moustache);
    }
    for (let i = ri; i < this.rbx.length; i++) this.rbx[i].group.visible = false;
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
    for (const e of fused) e.bind();
    return focus;
  }
}

/** horizontal quad facing up at height y covering x0..x1, z0..z1 (z0 < z1) */
function quadUp(x0: number, x1: number, z0: number, z1: number, u: number, v: number, dy = 0) {
  const y = dy, g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z1, x1, y, z0, x0, y, z0], 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, u, 0, u, v, 0, 0, u, v, 0, v], 2));
  return g;
}
