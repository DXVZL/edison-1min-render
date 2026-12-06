// Edison 1879 cast: lit flat sprites in the 3D world (same Pool/Actor/Fx machinery as the
// bridge template). Characters are yaw-only billboards shaded by cardShade(); standing ones
// get a soft multiply contact blob. Effect cards (13,5 jam / 223.898 / 1.200 jam / title)
// are flat unlit cards on the NOINK layer.
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, townsfolk, fxNote, fxBurst, fxStars, fxBlob, fxShadow, fxContact,
  Outfit, Expr, FrontOpts, SideOpts,
} from "./toon";
import {
  FPS, SHOTS, V3, smooth, clamp01, sceneStartF, sceneEndF, BULB, bulbLevel, puffAt, dawnAt,
} from "./story";
import { LIGHTS } from "./lights";
import { NOINK } from "./ink";
import { cardShade, blobMaterial, CARD_K } from "./cardshade";

// ---------------- canvas pool ----------------
type Entry = { cv: HTMLCanvasElement; tex: THREE.CanvasTexture; w: number; h: number };
export type Req = { key: string; w: number; h: number; k: number; draw: (p: Pen) => void; tex?: THREE.CanvasTexture };
const makeEntry = (w: number, h: number): Entry => {
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return { cv, tex, w, h };
};
export class Pool {
  private live = new Map<string, Entry>();
  private free: Entry[] = [];
  private reqs: Req[] = [];
  req(key: string, w: number, h: number, k: number, draw: (p: Pen) => void) {
    const r: Req = { key: `${w}x${h}|${key}`, w, h, k, draw };
    this.reqs.push(r);
    return r;
  }
  flush() {
    const want = new Map<string, Req[]>();
    for (const r of this.reqs) { const l = want.get(r.key); if (l) l.push(r); else want.set(r.key, [r]); }
    for (const [key, e] of this.live) if (!want.has(key)) { this.live.delete(key); this.free.push(e); }
    for (const [key, rs] of want) {
      let e = this.live.get(key);
      if (!e) {
        const r = rs[0], i = this.free.findIndex((x) => x.w === r.w && x.h === r.h);
        e = i >= 0 ? this.free.splice(i, 1)[0] : makeEntry(r.w, r.h);
        const g = e.cv.getContext("2d")!;
        g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, e.w, e.h); g.setTransform(r.k, 0, 0, r.k, 0, 0);
        r.draw(new Pen(g));
        e.tex.needsUpdate = true;
        this.live.set(key, e);
      }
      for (const r of rs) r.tex = e.tex;
    }
    this.reqs = [];
  }
}

// ---------------- sprite meshes ----------------
const blank = (() => { const c = document.createElement("canvas"); c.width = c.height = 2; return new THREE.CanvasTexture(c); })();
export const SU = 0.00216; // metres per design unit: 1000 units = 2.16 m
export const SU_SWING = 2.3 / 1830;
const BODY = (() => { const g = new THREE.PlaneGeometry(600 * SU, 1000 * SU); g.translate(0, (975 - 500) * SU, 0); return g; })();
const CARD = new THREE.PlaneGeometry(1, 1);
const ROOTS = new Set<THREE.Object3D>();

export class Actor {
  mesh: THREE.Mesh; mat: THREE.MeshLambertMaterial; dmat: THREE.MeshDepthMaterial; r: Req | null = null;
  constructor(parent: THREE.Object3D, geo: THREE.BufferGeometry = BODY) {
    this.mat = cardShade(new THREE.MeshLambertMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide }));
    this.mat.alphaToCoverage = false;
    this.dmat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: blank, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.customDepthMaterial = this.dmat;
    this.mesh.onBeforeRender = (r) => { const rt = r.getRenderTarget(); CARD_K.uPx.value = (rt ? rt.height : r.domElement.height) / 1920; };
    this.mesh.castShadow = false; this.mesh.receiveShadow = true; this.mesh.visible = false;
    this.mesh.rotation.order = "YXZ"; this.mesh.renderOrder = 1; this.mesh.layers.set(NOINK);
    parent.add(this.mesh);
    ROOTS.add(parent);
  }
  bind() { const t = this.r?.tex; if (t) { this.mat.map = t; this.dmat.map = t; } }
}
export class Fx {
  mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; soft: THREE.MeshBasicMaterial; blob: THREE.MeshBasicMaterial; r: Req | null = null;
  constructor(parent: THREE.Object3D) {
    this.mat = new THREE.MeshBasicMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mat.alphaToCoverage = false;
    this.soft = new THREE.MeshBasicMaterial({ map: blank, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    this.blob = blobMaterial(blank);
    this.mesh = new THREE.Mesh(CARD, this.mat);
    this.mesh.visible = false; this.mesh.layers.set(NOINK);
    parent.add(this.mesh);
  }
  use(soft: boolean) { this.mesh.material = soft ? this.soft : this.mat; }
  bind() {
    const t = this.r?.tex;
    if (!t) return;
    if (this.r!.key.includes("|blob|")) {
      if (t.generateMipmaps) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; }
      this.blob.map = t; this.mesh.material = this.blob; this.mesh.renderOrder = 0.5;
    }
    else { this.mat.map = t; this.soft.map = t; this.mesh.renderOrder = 0; }
  }
}

// ---------------- placements ----------------
export type Place = {
  key: string; draw: (p: Pen) => void; x: number; y: number; z: number;
  scale?: number; mirror?: boolean; yaw?: number; geo?: "body" | "swing"; roll?: number; size?: [number, number, number];
};
export type FxPlace = { key: string; cw: number; ch: number; draw: (p: Pen) => void; x: number; y: number; z: number; w: number; h: number; flat?: boolean; rot?: number; soft?: boolean };
export type CamInfo = { pos: THREE.Vector3; right: THREE.Vector3; sun?: THREE.Vector3 };

const hh = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
const q = (v: number, n = 120) => Math.round(v * n) / n;
const tier = (d: number): [number, number, number] =>
  d < 3.2 ? [1800, 3000, 3.0] : d < 6.5 ? [1080, 1800, 1.8] : d < 16 ? [480, 800, 0.8] : [240, 400, 0.4];

// ---------------- outfits ----------------
export const EDISON: Outfit = { jacket: "#2e2a36", pants: "#2e2a36", boots: "#1d1b22", hat: "hair", hair: "#3a2a1a", moustache: "#3a2a1a", buttons: "#c9a24e" };
export const MUCKER_A: Outfit = { jacket: "#6a5a44", pants: "#3b3f52", boots: "#4a3426", hat: "cap", cap: "#5a4a34" };
export const MUCKER_B: Outfit = { jacket: "#4a5a6a", pants: "#3b3f52", boots: "#4a3426", hat: "cap", cap: "#3a4a5a" };
export const MUCKER_C: Outfit = { jacket: "#7a6a4a", pants: "#3b3f52", boots: "#4a3426", hat: "hair", hair: "#2a201a", moustache: "#2a201a" };
export const SWAN: Outfit = { jacket: "#3f3a4a", pants: "#2e2a36", boots: "#1d1b22", hat: "hair", hair: "#8a8a8a", moustache: "#8a8a8a", buttons: "#c9ccd2" };
export const LOWREY: Outfit = { jacket: "#1e1c26", pants: "#1e1c26", boots: "#1d1b22", hat: "tophat", buttons: "#c9a24e" };
export const DAVY: Outfit = { jacket: "#5a3b2a", pants: "#3b3f52", boots: "#4a3426", hat: "hair", hair: "#6a6a6a", moustache: "#6a6a6a" };
const FOLK = [0, 1, 2, 3, 4, 5].map((v) => townsfolk(v));

// ---------------- light ----------------
const SUN = new THREE.Vector3(0.5, 0.75, -0.4).normalize();
const tmp = new THREE.Vector3();
let LNAME: "day" | "golden" | "night" = "day";
const sunOf = (root: THREE.Object3D) => {
  let s: THREE.DirectionalLight | null = null;
  root.traverse((o) => { if (!s && o instanceof THREE.DirectionalLight && o.castShadow) s = o; });
  return s as THREE.DirectionalLight | null;
};
const findSun = (cam: CamInfo, out: THREE.Vector3) => {
  if (cam.sun) return out.copy(cam.sun).normalize();
  let best: THREE.DirectionalLight | null = null, err = Infinity;
  for (const r of ROOTS) {
    if (!r.parent) continue;
    const s = sunOf(r);
    if (!s) continue;
    const d = tmp.copy(s.target.position).sub(cam.pos), e = Math.abs(d.dot(cam.right)) / (d.length() || 1);
    if (e < err) { err = e; best = s; }
  }
  return best ? out.copy(best.position).sub(best.target.position).normalize() : out;
};
const light2D = (cam: CamInfo, mirror: boolean) => {
  const sx = SUN.dot(cam.right) * (mirror ? -1 : 1), sy = -SUN.y;
  return Math.round(Math.atan2(sy, sx) / (Math.PI / 4)) * (Math.PI / 4);
};
const viewOf = (cam: CamInfo, x: number, z: number, dx: number, dz: number) => {
  const tx = cam.pos.x - x, tz = cam.pos.z - z, tl = Math.hypot(tx, tz) || 1;
  const c = (tx * dx + tz * dz) / tl;
  return { side: c < 0.57, mirror: dx * cam.right.x + dz * cam.right.z < 0, fs: Math.round(Math.sqrt(Math.max(0, 1 - c * c)) * 20) / 20 };
};

// ---------------- life: blinks ----------------
const LEAD = 2 / FPS;
const LID = [0.5, 1, 1, 0.5];
const lidAt = (t: number, i: number, swaps: number[] = []) => {
  const f = Math.round(t * FPS);
  for (const ts of swaps) { const k = f - Math.round((ts - LEAD) * FPS) + 1; if (k >= 0 && k < 4) return LID[k]; }
  let s = Math.round(-60 * hh(i, 9));
  for (let n = 0; s <= f && n < 400; n++) {
    const k = f - s;
    if (k >= 0 && k < 4) return LID[k];
    s += Math.round(15 + 54 * hh(i * 31 + n, 13));
  }
  return 0;
};
const fkey = (o: object) => JSON.stringify(o, (_k, v) => (typeof v === "number" ? q(v) : v));

type Who = { i: number; o: Outfit; okey: string };
const person = (cam: CamInfo, who: Who, x: number, y: number, z: number, view: { side: boolean; mirror: boolean }, fo: FrontOpts, so: SideOpts, scale = 1): Place => {
  const d = cam.pos.distanceTo(tmp.set(x, y + 1.2, z)) / scale;
  const [w, h, k] = tier(d);
  const mirror = view.side && view.mirror, light = light2D(cam, mirror), seed = ((who.i * 5 + 3) % 7) + 1;
  const f2: FrontOpts = { ...fo, light, seed }, s2: SideOpts = { ...so, light, seed };
  const key = view.side ? `S|${who.okey}|${fkey(s2)}` : `F|${who.okey}|${fkey(f2)}`;
  return {
    key, x, y, z, scale, mirror,
    draw: (p) => (view.side ? bodySide(p, who.o, s2) : bodyFront(p, who.o, f2)),
    size: [w, h, k],
  };
};

const CONTACT: Record<"day" | "golden" | "night", [number, number, number]> = { day: [0.2, 0.21, 0.33], golden: [0.24, 0.2, 0.33], night: [0.12, 0.12, 0.2] };
const TAIL: [number, number, number] = [0.42, 0.44, 0.62];
const toSrgb = (v: number) => { const c = clamp01(v); return c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055; };
const hexOf = (c: [number, number, number], k: number) => "#" + c.map((v) => Math.round(255 * toSrgb(1 - (1 - v) * k)).toString(16).padStart(2, "0")).join("");
const blob = (out: Stage, x: number, y: number, z: number, sc = 1, k = 1) => {
  const hl = Math.hypot(SUN.x, SUN.z) || 1, ox = -SUN.x / hl, oz = -SUN.z / hl, rot = Math.atan2(-ox, -oz);
  if (LNAME === "day") {
    const el = Math.asin(Math.min(0.99, Math.max(0.1, SUN.y)));
    const len = Math.min(2.4, Math.max(0.5, 1.6 / Math.tan(el))) * sc, h = len + 0.55 * sc, c = 0.3 * h;
    const tc = hexOf(TAIL, k);
    out.fx.push({ key: `blob|shadow|${tc}`, cw: 128, ch: 256, draw: (p) => fxShadow(p, tc), x: x + ox * c, y: y + 0.018, z: z + oz * c,
      w: 0.72 * sc, h, flat: true, rot });
  }
  const cc = hexOf(CONTACT[LNAME], k);
  out.fx.push({ key: `blob|contact|${cc}`, cw: 128, ch: 128, draw: (p) => fxContact(p, cc), x: x + ox * 0.03 * sc, y: y + 0.022, z: z + oz * 0.03 * sc,
    w: 0.52 * sc, h: 0.4 * sc, flat: true, rot });
};

// ---------------- effect cards (STORY.md: flat cards on NOINK, brief, 0-3 f before their word) ----------------
/** rounded card with big text lines, drawn on a 700x420 canvas */
const cardDraw = (title: string, sub: string) => (p: Pen) => {
  const g = p.g;
  g.fillStyle = "#f6ecd2"; g.strokeStyle = "#221f2e"; g.lineWidth = 10;
  g.beginPath(); g.roundRect(14, 14, 672, 392, 36); g.fill(); g.stroke();
  g.fillStyle = "#221f2e"; g.textAlign = "center"; g.textBaseline = "middle";
  g.font = "bold 120px sans-serif"; g.fillText(title, 350, 170);
  g.font = "44px sans-serif"; g.fillText(sub, 350, 300);
};
const titleCardDraw = (l1: string, l2: string) => (p: Pen) => {
  const g = p.g;
  g.fillStyle = "rgba(10,14,32,0.82)"; g.strokeStyle = "#c9a24e"; g.lineWidth = 8;
  g.beginPath(); g.roundRect(14, 14, 972, 392, 36); g.fill(); g.stroke();
  g.fillStyle = "#f6ecd2"; g.textAlign = "center"; g.textBaseline = "middle";
  g.font = "bold 84px sans-serif"; g.fillText(l1, 500, 150);
  g.font = "bold 64px sans-serif"; g.fillStyle = "#ffd98a"; g.fillText(l2, 500, 280);
};
const flagDraw = (us: boolean) => (p: Pen) => {
  const g = p.g;
  if (us) {
    for (let i = 0; i < 7; i++) { g.fillStyle = i % 2 ? "#ffffff" : "#c8323a"; g.fillRect(0, i * 60, 700, 60); }
    g.fillStyle = "#2a3a6a"; g.fillRect(0, 0, 280, 240);
    g.fillStyle = "#ffffff";
    for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) { g.beginPath(); g.arc(28 + c * 52, 30 + r * 55, 9, 0, 7); g.fill(); }
  } else {
    g.fillStyle = "#1e3a6e"; g.fillRect(0, 0, 700, 420);
    g.strokeStyle = "#ffffff"; g.lineWidth = 70;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(700, 420); g.moveTo(700, 0); g.lineTo(0, 420); g.stroke();
    g.strokeStyle = "#c8323a"; g.lineWidth = 26;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(700, 420); g.moveTo(700, 0); g.lineTo(0, 420); g.stroke();
    g.fillStyle = "#ffffff"; g.fillRect(310, 0, 80, 420); g.fillRect(0, 170, 700, 80);
    g.fillStyle = "#c8323a"; g.fillRect(330, 0, 40, 420); g.fillRect(0, 190, 700, 40);
  }
  g.strokeStyle = "#221f2e"; g.lineWidth = 8; g.strokeRect(4, 4, 692, 412);
};

// ---------------- staging ----------------
export type Stage = { places: Place[]; fx: FxPlace[] };

const edison = (cam: CamInfo, out: Stage, t: number, x: number, z: number, expr: Expr, opts: Partial<FrontOpts> = {}, scale = 1) => {
  const fo: FrontOpts = { mode: "stand", expr, blink: lidAt(t, 1), ...opts };
  out.places.push(person(cam, { i: 1, o: EDISON, okey: "ed" }, x, 0, z, { side: false, mirror: false }, fo, {}));
  blob(out, x, 0, z, scale);
};
const mucker = (cam: CamInfo, out: Stage, t: number, i: number, x: number, z: number, expr: Expr, o: Outfit = MUCKER_A, opts: Partial<FrontOpts> = {}) => {
  const fo: FrontOpts = { mode: "stand", expr, blink: lidAt(t, 10 + i), ...opts };
  const okey = o === MUCKER_A ? "mA" : o === MUCKER_B ? "mB" : "mC";
  out.places.push(person(cam, { i: 10 + i, o, okey }, x, 0, z, { side: false, mirror: false }, fo, {}));
  blob(out, x, 0, z);
};
const folkAt = (cam: CamInfo, out: Stage, t: number, i: number, x: number, z: number, expr: Expr, kid = false) => {
  const o = kid ? FOLK[i % 6] : FOLK[i % 6];
  const fo: FrontOpts = { mode: "stand", expr, blink: lidAt(t, 100 + i) };
  out.places.push(person(cam, { i: 100 + i, o, okey: `f${i % 6}` }, x, 0, z, { side: false, mirror: false }, fo, {}, kid ? 0.72 : 1));
  blob(out, x, 0, z, kid ? 0.72 : 1);
};

/** everything with a face in shot `id` at time t (t = seconds into the whole film) */
export const stage = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] };
  const s = SHOTS[id - 1];
  LNAME = s.light;
  findSun(cam, SUN);
  const f = Math.round(t * FPS);
  const sc = (id2: number) => (f - sceneStartF(id2)) / 360; // 0..1 progress inside a shot
  switch (id) {
    case 1: break; // empty night street + gas lamp (world)
    case 2: { // explosion puff at the gas lamp
      const u = puffAt(f);
      if (u > 0) out.fx.push({ key: `burst${q(u, 30)}`, cw: 500, ch: 500, draw: (p) => fxBurst(p, q(u, 30)), x: 10, y: 2.85, z: 147.5, w: 1.6, h: 1.6 });
      break;
    }
    case 3: break; // bulb CU (world glow)
    case 4: { // Edison arrives: walks in from the left, mucker trailing a second behind
      const f4 = f - sceneStartF(4);
      const uE = smooth(Math.min(1, f4 / 240)), uM = smooth(Math.min(1, Math.max(0, f4 - 30) / 240));
      const walkE = uE < 1, walkM = uM < 1;
      edison(cam, out, t, -32 + 8 * uE, 156, walkE ? "smile" : "grin",
        { mode: walkE ? "stroll" : "stand", phase: (f4 / 15) % 1 });
      mucker(cam, out, t, 0, -29.5 + 8 * uM, 157.5, "grin", MUCKER_A,
        { mode: walkM ? "stroll" : "stand", phase: ((f4 - 30) / 15) % 1 });
      break;
    }
    case 5: { // lab wide: Edison centre + 3 muckers working at benches (arm pumps + head sway)
      edison(cam, out, t, 0, 1.5, "neutral", { headTilt: 2.5 * Math.sin(f * 0.045) });
      const pump = (i: number) => 0.5 + 0.5 * Math.sin(f * 0.14 + i * 2.1);
      mucker(cam, out, t, 0, -8, -3.6, "neutral", MUCKER_A, { wave: pump(0) });
      mucker(cam, out, t, 1, 7, -3.6, "neutral", MUCKER_B, { wave: pump(1) });
      mucker(cam, out, t, 2, 9, 3.6, "neutral", MUCKER_C, { wave: pump(2), headTilt: 2 * Math.sin(f * 0.06 + 1) });
      break;
    }
    case 6: // Edison + Lowrey handshake
      edison(cam, out, t, -0.4, 1.2, "stern");
      out.places.push(person(cam, { i: 20, o: LOWREY, okey: "low" }, 1.4, 0, 1.2, { side: false, mirror: false },
        { mode: "stand", expr: "stern", blink: lidAt(t, 20) }, {}));
      blob(out, 1.4, 0, 1.2);
      break;
    case 7: { // arc lamp: people shielding eyes
      const ex: Expr[] = ["nervous", "shock", "pained"];
      [[-7, 152], [-2, 154], [1, 147]].forEach(([x, z], i) => folkAt(cam, out, t, i, x, z, ex[i]));
      break;
    }
    case 8: // Edison at blackboard + 2 muckers watching
      edison(cam, out, t, -5.2, -4.6, "neutral");
      mucker(cam, out, t, 0, -1.5, -3.4, "neutral", MUCKER_A);
      mucker(cam, out, t, 1, 1.5, -3.4, "grin", MUCKER_B);
      break;
    case 9: { // Davy (left) / Swan (right)
      out.places.push(person(cam, { i: 30, o: DAVY, okey: "davy" }, -4.5, 0, -2, { side: false, mirror: false },
        { mode: "stand", expr: "neutral", blink: lidAt(t, 30) }, {}));
      blob(out, -4.5, 0, -2);
      out.places.push(person(cam, { i: 31, o: SWAN, okey: "swan" }, 4.5, 0, -2, { side: false, mirror: false },
        { mode: "stand", expr: "smile", blink: lidAt(t, 31) }, {}));
      blob(out, 4.5, 0, -2);
      break;
    }
    case 10: { // filament cracks near the end
      if (f > sceneStartF(10) + 240 && f < sceneStartF(10) + 280)
        out.fx.push({ key: `burst${q(sc(10), 30)}`, cw: 500, ch: 500, draw: (p) => fxBurst(p, 0.4), x: 0, y: 1.35, z: 0, w: 0.8, h: 0.8 });
      break;
    }
    case 11: // platinum melting: Edison shaking head + mucker noting
      edison(cam, out, t, 0, 0.5, "stern", { headTilt: 6 });
      mucker(cam, out, t, 0, -3, -3.4, "nervous", MUCKER_A);
      break;
    case 12: { // carbon burns to ash: puff at the bulb
      const u = f < sceneStartF(12) + 150 ? 0 : Math.min(1, (f - sceneStartF(12) - 150) / 40);
      if (u > 0) out.fx.push({ key: `puff${q(u, 30)}`, cw: 300, ch: 300, draw: (p) => { const g = p.g; g.fillStyle = `rgba(120,110,100,${(0.8 * (1 - u)).toFixed(3)})`; g.beginPath(); g.arc(150, 150, 60 + 60 * u, 0, 7); g.fill(); }, x: 0, y: 1.35, z: 0, w: 0.5, h: 0.5, soft: true });
      edison(cam, out, t, 0, 1.5, "nervous");
      break;
    }
    case 13: // toaster analogy: Edison + mucker at the bench
      edison(cam, out, t, 0, 1.2, "grin");
      mucker(cam, out, t, 0, -3.5, -3.4, "neutral", MUCKER_B);
      break;
    case 14: // materials table: Edison + 2 muckers sampling
      edison(cam, out, t, -2, 1.5, "neutral");
      mucker(cam, out, t, 0, -7, -3.6, "neutral", MUCKER_A);
      mucker(cam, out, t, 1, 4, -3.6, "neutral", MUCKER_C);
      break;
    case 15: break; // map + packages (world)
    case 16: // Edison writing + 2 worried investors
      edison(cam, out, t, -0.5, 0.5, "neutral");
      out.places.push(person(cam, { i: 21, o: LOWREY, okey: "low" }, -4, 0, 2.5, { side: false, mirror: false },
        { mode: "stand", expr: "stern", blink: lidAt(t, 21) }, {}));
      blob(out, -4, 0, 2.5);
      out.places.push(person(cam, { i: 22, o: { ...LOWREY, jacket: "#3a2a2a" }, okey: "inv" }, 3.5, 0, 2.5, { side: false, mirror: false },
        { mode: "stand", expr: "nervous", blink: lidAt(t, 22) }, {}));
      blob(out, 3.5, 0, 2.5);
      break;
    case 17: // Edison smiling at bench, Mallory beat
      edison(cam, out, t, 0, 0.3, "laugh");
      mucker(cam, out, t, 0, -3, -3.4, "grin", MUCKER_B);
      break;
    case 18: // Edison at desk with notebook
      edison(cam, out, t, -1, -0.5, "smile");
      mucker(cam, out, t, 0, 2.5, -3.4, "neutral", MUCKER_A);
      break;
    case 19: // vacuum pump: Edison + mucker, carbon glowing
      edison(cam, out, t, -1.5, -1, "neutral");
      mucker(cam, out, t, 0, -11, -3.4, "neutral", MUCKER_C);
      break;
    case 20: // spool CU -> Edison carrying the spool
      edison(cam, out, t, 3, 1, "smile");
      break;
    case 21: // sealing the horseshoe filament, tension
      edison(cam, out, t, 0, 1.2, "nervous");
      mucker(cam, out, t, 0, -3, -3.4, "nervous", MUCKER_A);
      mucker(cam, out, t, 1, 3, -3.4, "nervous", MUCKER_B);
      break;
    case 22: { // switch-on: awe, then grin as the bulb lights
      const lit = bulbLevel(f) > 0.5;
      edison(cam, out, t, 0, 1.6, lit ? "laugh" : "shock");
      mucker(cam, out, t, 0, -3, -3.4, lit ? "laugh" : "shock", MUCKER_A);
      mucker(cam, out, t, 1, 3, -3.4, lit ? "laugh" : "shock", MUCKER_B);
      mucker(cam, out, t, 2, -5.5, 2.5, lit ? "grin" : "nervous", MUCKER_C);
      if (lit && f < sceneStartF(22) + 120) {
        const u = (f - sceneStartF(22) - 90) / 30;
        out.fx.push({ key: `burst${q(u, 30)}`, cw: 500, ch: 500, draw: (p) => fxBurst(p, q(Math.min(1, u), 30)), x: 0, y: 1.35, z: 0, w: 1.8, h: 1.8 });
      }
      break;
    }
    case 23: { // clock spinning, lamp steady; "13,5 jam" card mid-shot
      edison(cam, out, t, 0, 1.5, "grin");
      mucker(cam, out, t, 0, -3, -3.4, "smile_closed", MUCKER_A);
      if (sc(23) > 0.45 && sc(23) < 0.85)
        out.fx.push({ key: "card135", cw: 700, ch: 420, draw: cardDraw("13,5 jam", "cahaya tanpa padam"), x: 1.8, y: 2.6, z: -1.5, w: 1.7, h: 1.02 });
      break;
    }
    case 24: { // glass cracks, light dies, handshake
      const dead = f >= sceneStartF(24) + 180;
      edison(cam, out, t, 0, 1.6, dead ? "grin" : "shock");
      mucker(cam, out, t, 0, -3, -3.4, dead ? "laugh" : "shock", MUCKER_A);
      mucker(cam, out, t, 1, 3, -3.4, dead ? "laugh" : "shock", MUCKER_B);
      if (dead && f < sceneStartF(24) + 210)
        out.fx.push({ key: "crackburst", cw: 500, ch: 500, draw: (p) => fxBurst(p, 0.3), x: 0, y: 1.35, z: 0, w: 1.2, h: 1.2 });
      break;
    }
    case 25: { // patent card CU
      if (sc(25) > 0.2 && sc(25) < 0.9)
        out.fx.push({ key: "cardpatent", cw: 700, ch: 420, draw: cardDraw("223.898", "Paten AS — 27 Jan 1880"), x: 0.3, y: 1.75, z: -1.2, w: 1.5, h: 0.9 });
      edison(cam, out, t, 2.5, 1.5, "smile");
      break;
    }
    case 26: { // train + crowd in the storm
      for (let i = 0; i < 8; i++) folkAt(cam, out, t, i, -18 + i * 2.4, 146 + (i % 2) * 3, i % 3 ? "nervous" : "neutral");
      edison(cam, out, t, -8, 153, "smile");
      break;
    }
    case 27: { // crowd marvelling at the lit street
      for (let i = 0; i < 10; i++) folkAt(cam, out, t, i, -16 + i * 3.2, 146 + (i % 3) * 3, i % 2 ? "laugh" : "grin");
      edison(cam, out, t, 0, 151, "laugh");
      break;
    }
    case 28: { // bamboo + "1.200 jam" card
      edison(cam, out, t, 0, 1.2, "grin");
      mucker(cam, out, t, 0, -3.5, -3.4, "smile_closed", MUCKER_B);
      if (sc(28) > 0.4 && sc(28) < 0.85)
        out.fx.push({ key: "card1200", cw: 700, ch: 420, draw: cardDraw("1.200 jam", "filamen bambu"), x: -0.5, y: 2.3, z: -1.5, w: 1.7, h: 1.02 });
      break;
    }
    case 29: { // Edison + Swan handshake, two flags
      edison(cam, out, t, -0.4, 1.0, "smile");
      out.places.push(person(cam, { i: 31, o: SWAN, okey: "swan" }, 1.4, 0, 1.0, { side: false, mirror: false },
        { mode: "stand", expr: "smile", blink: lidAt(t, 31) }, {}));
      blob(out, 1.4, 0, 1.0);
      out.fx.push({ key: "flagUS", cw: 700, ch: 420, draw: flagDraw(true), x: -2.2, y: 2.9, z: -2, w: 1.2, h: 0.72 });
      out.fx.push({ key: "flagUK", cw: 700, ch: 420, draw: flagDraw(false), x: 2.8, y: 2.9, z: -2, w: 1.2, h: 0.72 });
      break;
    }
    case 30: break; // system diagram (world)
    case 31: // Pearl Street: Edison + muckers + crowd at the station
      edison(cam, out, t, 172, 2, "laugh");
      mucker(cam, out, t, 0, 168, -3, "grin", MUCKER_A);
      mucker(cam, out, t, 1, 176, -3, "grin", MUCKER_B);
      for (let i = 0; i < 5; i++) folkAt(cam, out, t, i, 164 + i * 3, 5 + (i % 2) * 2, "grin");
      break;
    case 32: { // golden montage: family reading in the foreground
      folkAt(cam, out, t, 0, 172, 3, "smile_closed");
      folkAt(cam, out, t, 1, 174, 3.5, "smile", true);
      edison(cam, out, t, 168, -2, "smile");
      break;
    }
    case 33: break; // map lights (world)
    case 34: break; // montage props (world)
    case 35: // modern lab: 2 researchers + Edison silhouette behind
      mucker(cam, out, t, 0, -5, -3.4, "neutral", MUCKER_B);
      mucker(cam, out, t, 1, -1, -3.4, "grin", MUCKER_C);
      edison(cam, out, t, 3, -4.5, "neutral");
      break;
    case 36: break; // patent wall + phonograph + bulb (world)
    case 37: break; // thread + notebook + bulb on table (world)
    case 38: break; // timeline props (world)
    case 39: // modern room: one person by the switch
      folkAt(cam, out, t, 0, 59, 149.5, "smile");
      break;
    case 40: { // bulb centre + series title card
      if (sc(40) > 0.25)
        out.fx.push({ key: "cardtitle", cw: 1000, ch: 420, draw: titleCardDraw("DETIK BERSEJARAH", "Penemuan — Lampu Pijar 1879"), x: 0, y: 2.14, z: -1.0, w: 2.6, h: 0.86 });
      break;
    }
    default: break;
  }
  return out;
};

export { FPS };
