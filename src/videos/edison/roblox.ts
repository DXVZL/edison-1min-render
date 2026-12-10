// Roblox-style blocky avatar: real 3D boxes, classic Roblox proportions + yellow skin.
// One avatar = head cube (canvas face on +z), torso block, stiff arms/legs pivoted at
// shoulder/hip (no bending — the rigid Roblox walk), flat MeshLambert colours.
// Total height 1.80 m; World scales x1.2 so framing matches the old 2.16 m billboards.
import * as THREE from "three";
import { Expr, Outfit } from "./toon";
import { NOINK } from "./ink";

export const RBLOX_SKIN = "#F5CD30"; // classic Roblox yellow
const INK_FACE = "#241a12";

const lam = (color: string) => new THREE.MeshLambertMaterial({ color });

const box = (w: number, h: number, d: number, mat: THREE.Material) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.layers.set(NOINK);
  m.castShadow = true; m.receiveShadow = true;
  return m;
};

// ---------------- face texture (cached by expr + blink + moustache) ----------------
const faceCache = new Map<string, THREE.CanvasTexture>();
const drawFace = (expr: Expr, blinkQ: number, mo: boolean): THREE.CanvasTexture => {
  const key = `${expr}|${blinkQ}|${mo ? "m" : ""}`;
  const hit = faceCache.get(key);
  if (hit) return hit;
  const cv = document.createElement("canvas");
  cv.width = cv.height = 256;
  const g = cv.getContext("2d")!;
  g.fillStyle = RBLOX_SKIN; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = INK_FACE; g.fillStyle = INK_FACE; g.lineCap = "round"; g.lineJoin = "round";
  const lid = blinkQ / 4; // 0 open .. 1 shut
  const eye = (cx: number, kind: "dot" | "happy" | "squeeze" | "shock") => {
    const cy = 104;
    if (kind === "happy") {
      g.lineWidth = 10; g.beginPath(); g.arc(cx, cy + 8, 17, Math.PI * 1.15, Math.PI * 1.85); g.stroke();
    } else if (kind === "squeeze") {
      g.lineWidth = 10;
      g.beginPath(); g.moveTo(cx - 15, cy - 8); g.lineTo(cx + 15, cy + 8); g.moveTo(cx + 15, cy - 8); g.lineTo(cx - 15, cy + 8); g.stroke();
    } else if (kind === "shock") {
      g.lineWidth = 8; g.beginPath(); g.ellipse(cx, cy, 20, 25, 0, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.arc(cx, cy, 7, 0, Math.PI * 2); g.fill();
    } else {
      g.beginPath(); g.ellipse(cx, cy, 15, 19, 0, 0, Math.PI * 2); g.fill();
    }
    if (lid > 0) { // eyelid closes top-down
      g.fillStyle = RBLOX_SKIN;
      g.fillRect(cx - 20, 62, 40, lid * 52);
      g.fillStyle = INK_FACE;
    }
  };
  const mouth = (kind: string) => {
    g.lineWidth = 10;
    const y = 182;
    if (kind === "smile" || kind === "grin") {
      g.beginPath(); g.arc(128, 168, kind === "grin" ? 34 : 26, Math.PI * 0.15, Math.PI * 0.85); g.stroke();
      if (kind === "grin") { // teeth
        g.fillStyle = "#ffffff"; g.fillRect(102, 178, 52, 14);
        g.fillStyle = INK_FACE; g.strokeRect(102, 178, 52, 14);
      }
    } else if (kind === "laugh") {
      g.beginPath(); g.ellipse(128, 188, 27, 21, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#e86e78"; g.beginPath(); g.ellipse(128, 196, 16, 9, 0, 0, Math.PI); g.fill();
      g.fillStyle = INK_FACE;
    } else if (kind === "o") {
      g.beginPath(); g.arc(128, y, 15, 0, Math.PI * 2); g.fill();
    } else if (kind === "wave") {
      g.beginPath();
      for (let x = 100; x <= 156; x += 4) { const yy = y + Math.sin((x - 100) / 56 * Math.PI * 2) * 7; x === 100 ? g.moveTo(x, yy) : g.lineTo(x, yy); }
      g.stroke();
    } else if (kind === "stern") {
      g.beginPath(); g.moveTo(102, y); g.lineTo(154, y); g.stroke();
    } else { // neutral dash
      g.beginPath(); g.moveTo(106, y); g.lineTo(150, y); g.stroke();
    }
  };
  const brows = (stern: boolean) => {
    if (!stern) return;
    g.lineWidth = 9;
    g.beginPath(); g.moveTo(70, 62); g.lineTo(106, 74); g.moveTo(186, 62); g.lineTo(150, 74); g.stroke();
  };
  // ---- per-expression face ----
  switch (expr) {
    case "smile": eye(88, "dot"); eye(168, "dot"); mouth("smile"); break;
    case "grin": eye(88, "dot"); eye(168, "dot"); mouth("grin"); break;
    case "laugh": eye(88, "happy"); eye(168, "happy"); mouth("laugh"); break;
    case "shock": eye(88, "shock"); eye(168, "shock"); mouth("o"); break;
    case "nervous": eye(88, "dot"); eye(168, "dot"); mouth("wave"); break;
    case "pained": eye(88, "squeeze"); eye(168, "squeeze"); mouth("wave"); break;
    case "smile_closed": eye(88, "happy"); eye(168, "happy"); mouth("smile"); break;
    case "stern": brows(true); eye(88, "dot"); eye(168, "dot"); mouth("stern"); break;
    case "whistle": eye(88, "dot"); eye(168, "dot"); mouth("o"); break;
    case "relief": eye(88, "happy"); eye(168, "happy"); mouth("smile"); break;
    case "relief_open": eye(88, "happy"); eye(168, "happy"); mouth("laugh"); break;
    case "dazed": eye(88, "squeeze"); eye(168, "squeeze"); mouth("wave"); break;
    case "lick": eye(88, "dot"); eye(168, "dot"); mouth("smile");
      g.fillStyle = "#e86e78"; g.fillRect(118, 192, 20, 16); g.fillStyle = INK_FACE; break;
    default: eye(88, "dot"); eye(168, "dot"); mouth("dash"); break;
  }
  if (mo) { // moustache: dark slab above the mouth
    g.fillStyle = "#3a2a1a";
    g.beginPath(); g.roundRect(96, 152, 64, 13, 6); g.fill();
    g.beginPath(); g.ellipse(100, 160, 12, 6, 0.4, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(156, 160, 12, 6, -0.4, 0, Math.PI * 2); g.fill();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  faceCache.set(key, tex);
  return tex;
};

export type RbxPose = {
  expr: Expr; blink: number; mode: "stand" | "stroll"; phase: number; wave: number; headTilt: number;
};

export class RobloxAvatar {
  group = new THREE.Group();
  okey = "";
  private faceMat: THREE.MeshLambertMaterial | null = null;
  private faceKey = "";
  private headG: THREE.Group | null = null;
  private armL: THREE.Group | null = null;
  private armR: THREE.Group | null = null;
  private legL: THREE.Group | null = null;
  private legR: THREE.Group | null = null;
  private bodyG: THREE.Group | null = null;
  private mats: THREE.Material[] = [];

  constructor(o: Outfit, okey: string) { this.rebuild(o, okey); }

  rebuild(o: Outfit, okey: string) {
    // dispose previous build
    for (const m of this.mats) m.dispose();
    this.mats = [];
    this.faceKey = ""; // new face material starts without a map
    this.group.traverse((x) => { if (x instanceof THREE.Mesh) x.geometry.dispose(); });
    this.group.clear();
    this.okey = okey;
    const skin = lam(RBLOX_SKIN), shirt = lam(o.jacket), pants = lam(o.pants), boots = lam(o.boots);
    this.mats.push(skin, shirt, pants, boots);
    const body = new THREE.Group();
    this.bodyG = body;
    this.group.add(body);
    // ---- legs (pivot at hip y=0.72) ----
    const mkLeg = (sx: number) => {
      const piv = new THREE.Group(); piv.position.set(sx * 0.135, 0.72, 0);
      const leg = box(0.24, 0.72, 0.26, pants); leg.position.set(0, -0.36, 0);
      const foot = box(0.26, 0.1, 0.36, boots); foot.position.set(0, -0.67, 0.05);
      piv.add(leg, foot); body.add(piv);
      return piv;
    };
    this.legL = mkLeg(-1); this.legR = mkLeg(1);
    // ---- skirt over the legs for dress outfits ----
    if (o.dress) {
      const skirt = box(0.72, 0.42, 0.38, lam(o.dress)); skirt.position.set(0, 0.78, 0);
      this.mats.push(skirt.material as THREE.Material); body.add(skirt);
    }
    // ---- torso ----
    const torso = box(0.66, 0.62, 0.34, shirt); torso.position.set(0, 1.03, 0); body.add(torso);
    if (o.buttons) {
      const bmat = lam(o.buttons); this.mats.push(bmat);
      for (const by of [1.16, 1.02]) {
        const b = box(0.055, 0.055, 0.02, bmat); b.position.set(0, by, 0.18); body.add(b);
      }
    }
    // ---- arms (pivot at shoulder y=1.30) ----
    const mkArm = (sx: number) => {
      const piv = new THREE.Group(); piv.position.set(sx * 0.44, 1.3, 0);
      const arm = box(0.2, 0.62, 0.22, skin); arm.position.set(0, -0.31, 0);
      piv.add(arm); body.add(piv);
      return piv;
    };
    this.armL = mkArm(-1); this.armR = mkArm(1);
    // ---- head (pivot at head centre y=1.57) ----
    const headG = new THREE.Group(); headG.position.set(0, 1.57, 0);
    this.headG = headG;
    this.faceMat = new THREE.MeshLambertMaterial({ color: "#ffffff" });
    this.mats.push(this.faceMat);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.46, 0.46),
      [skin, skin, skin, skin, this.faceMat, skin]);
    head.layers.set(NOINK); head.castShadow = true; head.receiveShadow = true;
    headG.add(head);
    // ---- hat / hair (blocky, on top of the head) ----
    const hat = o.hat;
    const hairCol = o.hair ?? "#3a2a1a";
    if (hat === "hair") {
      const hm = lam(hairCol); this.mats.push(hm);
      const top = box(0.5, 0.12, 0.5, hm); top.position.set(0, 0.27, 0);
      const back = box(0.5, 0.3, 0.07, hm); back.position.set(0, 0.08, -0.21);
      headG.add(top, back);
    } else if (hat === "cap") {
      const cm = lam(o.cap ?? "#5a4a34"); this.mats.push(cm);
      const top = box(0.48, 0.1, 0.48, cm); top.position.set(0, 0.26, 0);
      const brim = box(0.48, 0.04, 0.2, cm); brim.position.set(0, 0.2, 0.3);
      headG.add(top, brim);
    } else if (hat === "tophat") {
      const tm = lam("#1d1b22"); this.mats.push(tm);
      const top = box(0.34, 0.36, 0.34, tm); top.position.set(0, 0.4, 0);
      const brim = box(0.58, 0.04, 0.58, tm); brim.position.set(0, 0.23, 0);
      headG.add(top, brim);
    } else if (hat === "bonnet") {
      const bm = lam(o.dress ?? o.jacket); this.mats.push(bm);
      const top = box(0.52, 0.1, 0.52, bm); top.position.set(0, 0.27, 0);
      for (const sx of [-1, 1]) { const side = box(0.06, 0.34, 0.5, bm); side.position.set(sx * 0.25, 0.08, 0); headG.add(side); }
      headG.add(top);
    }
    body.add(headG);
    this.setFace("neutral", 0, !!o.moustache);
  }

  private setFace(expr: Expr, blink: number, mo: boolean) {
    if (!this.faceMat) return;
    const key = `${expr}|${Math.round(blink * 4)}|${mo ? "m" : ""}`;
    if (key === this.faceKey) return;
    this.faceKey = key;
    this.faceMat.map = drawFace(expr, Math.round(blink * 4), mo);
    this.faceMat.needsUpdate = true;
  }

  pose(p: RbxPose, mo: boolean) {
    this.setFace(p.expr, p.blink, mo);
    const swing = p.mode === "stroll" ? Math.sin(p.phase * Math.PI * 2) * 0.5 : 0;
    if (this.legL) this.legL.rotation.x = swing;
    if (this.legR) this.legR.rotation.x = -swing;
    if (this.armL) this.armL.rotation.x = -swing * 0.85;
    if (this.armR) {
      // wave (arm pump) overrides the walk swing on the right arm
      this.armR.rotation.x = p.wave > 0 ? -2.0 - 0.35 * p.wave : swing * 0.85;
      this.armR.rotation.z = p.wave > 0 ? -0.15 : 0;
    }
    if (this.headG) this.headG.rotation.z = (p.headTilt * Math.PI) / 180;
    if (this.bodyG) this.bodyG.position.y = p.mode === "stroll" ? 0.035 * Math.abs(Math.cos(p.phase * Math.PI * 2)) : 0;
  }
}
