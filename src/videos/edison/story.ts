// Edison 1879 — story timeline for the 16:9 long-form episode (40 scenes, ~8 min).
// Timing is ONE table: SCENES (scene -> start/end in SECONDS). Every frame number in the
// film derives from it (frame = sec * FPS), so re-timing from vo-boundaries.json means
// replacing this table only. Re-timed 2026-12-12 from vo-boundaries.json: VO total 498.524 s,
// TOTAL = 14956 f. Scene end = next scene VO start (silence gap holds previous shot;
// raw VO end would leave gaps where shotAt falls back to scene 40).
// Sets (world.ts): LAB room centred (0,0,0) x[-16,16] z[-7,7]; VILLAGE street z=150
// x[-70,70], houses z=150+-14; PEARL block centred (170,0,0); MAP/DIAGRAM stage (0,0,-170).
export const FPS = 30;
export const TOTAL = 14956;
export const D0 = 0; // ground level (template build.ts contract: house() default y)
export type V3 = [number, number, number];

/** Scene timing table — the single source of truth. Replace start/end from vo-boundaries.json. */
export const SCENES: { id: number; start: number; end: number }[] = [
  { id: 1, start: 0.0, end: 11.0 },
  { id: 2, start: 11.0, end: 22.808 },
  { id: 3, start: 22.808, end: 38.071 },
  { id: 4, start: 38.071, end: 48.617 },
  { id: 5, start: 48.617, end: 61.463 },
  { id: 6, start: 61.463, end: 75.192 },
  { id: 7, start: 75.192, end: 87.53 },
  { id: 8, start: 87.53, end: 102.94 },
  { id: 9, start: 102.94, end: 119.417 },
  { id: 10, start: 119.417, end: 127.135 },
  { id: 11, start: 127.135, end: 137.985 },
  { id: 12, start: 137.985, end: 148.367 },
  { id: 13, start: 148.367, end: 163.437 },
  { id: 14, start: 163.437, end: 177.18 },
  { id: 15, start: 177.18, end: 189.117 },
  { id: 16, start: 189.117, end: 202.288 },
  { id: 17, start: 202.288, end: 216.457 },
  { id: 18, start: 216.457, end: 228.726 },
  { id: 19, start: 228.726, end: 243.173 },
  { id: 20, start: 243.173, end: 252.585 },
  { id: 21, start: 252.585, end: 268.291 },
  { id: 22, start: 268.291, end: 277.033 },
  { id: 23, start: 277.033, end: 288.804 },
  { id: 24, start: 288.804, end: 300.614 },
  { id: 25, start: 300.614, end: 317.496 },
  { id: 26, start: 317.496, end: 330.811 },
  { id: 27, start: 330.811, end: 342.896 },
  { id: 28, start: 342.896, end: 357.906 },
  { id: 29, start: 357.906, end: 372.034 },
  { id: 30, start: 372.034, end: 382.297 },
  { id: 31, start: 382.297, end: 393.929 },
  { id: 32, start: 393.929, end: 405.777 },
  { id: 33, start: 405.777, end: 415.722 },
  { id: 34, start: 415.722, end: 426.792 },
  { id: 35, start: 426.792, end: 438.375 },
  { id: 36, start: 438.375, end: 452.628 },
  { id: 37, start: 452.628, end: 464.117 },
  { id: 38, start: 464.117, end: 474.317 },
  { id: 39, start: 474.317, end: 486.068 },
  { id: 40, start: 486.068, end: 498.524 },
];
export const sceneStartF = (id: number) => Math.round(SCENES[id - 1].start * FPS);
export const sceneEndF = (id: number) => Math.round(SCENES[id - 1].end * FPS);
export const sceneStartS = (id: number) => SCENES[id - 1].start;

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 4;
const lin = (pts: [number, number][], x: number) => {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
  }
  return pts[pts.length - 1][1];
};

// ---------------- shots ----------------
// light: day = lab daylight, golden = evening demo, night = bulb/gas-lit dark (new preset).
export type Light = "day" | "golden" | "night";
export type Crowd = "none" | "lab" | "handshake" | "crowd" | "duo" | "family" | "modern";
export type ShotDef = { id: number; a: number; b: number; light: Light; crowd: Crowd; set: "lab" | "village" | "pearl" | "map" | "modern" };
const L = (id: number, light: Light, crowd: Crowd, set: ShotDef["set"]): ShotDef =>
  ({ id, a: sceneStartF(id), b: sceneEndF(id), light, crowd, set });
export const SHOTS: ShotDef[] = [
  L(1, "night", "none", "village"),   // wide village street at night, one gas lamp, push-in
  L(2, "night", "none", "village"),   // gas lamp CU, flame flicker, small explosion puff
  L(3, "night", "none", "lab"),       // bulb CU, warm glow spreads
  L(4, "day", "duo", "village"),      // Edison arrives Menlo Park, wide village + lab
  L(5, "day", "lab", "lab"),          // lab interior wide, benches, muckers at work
  L(6, "day", "handshake", "lab"),    // Edison + Lowrey handshake, MS
  L(7, "day", "crowd", "village"),    // arc lamp wide, people shielding eyes
  L(8, "day", "lab", "lab"),          // Edison at blackboard, 110 volt sketch
  L(9, "day", "duo", "lab"),          // split: Davy 1802 / Swan Newcastle stage
  L(10, "day", "none", "lab"),        // filament CU in glass bulb, crack
  L(11, "day", "lab", "lab"),         // platinum melting, MS Edison shaking head
  L(12, "day", "lab", "lab"),         // carbon filament burns to ash, quick
  L(13, "day", "lab", "lab"),         // toaster-wire analogy card + vacuum pump
  L(14, "day", "lab", "lab"),         // montage table of materials
  L(15, "day", "none", "map"),        // world map, packages arriving, lab at night
  L(16, "day", "crowd", "lab"),       // notebooks pile, newspaper, worried investors
  L(17, "golden", "lab", "lab"),      // Edison smiling at bench, Mallory beat
  L(18, "day", "lab", "lab"),         // newspaper "10.000 cara" fades to lab notebook
  L(19, "day", "lab", "lab"),         // vacuum pump working, carbon glowing stable
  L(20, "day", "lab", "lab"),         // cotton thread spool CU -> lab
  L(21, "night", "lab", "lab"),       // horseshoe filament sealed, pump, tension
  L(22, "night", "lab", "lab"),       // switch pressed, bulb lights (FLASH + small kick)
  L(23, "night", "lab", "lab"),       // wall clock spinning, lamp steady, dawn
  L(24, "night", "lab", "lab"),       // glass cracks, light dies, handshake (kick)
  L(25, "day", "none", "lab"),        // patent document CU, stamp, number
  L(26, "night", "crowd", "village"), // extra train arrives, crowd in storm
  L(27, "golden", "crowd", "village"),// crowd marvelling at lit street
  L(28, "day", "lab", "lab"),         // bamboo cut + carbonised, "1.200 jam" card
  L(29, "day", "handshake", "lab"),   // Edison + Swan handshake, two flags
  L(30, "day", "none", "map"),        // system diagram: plant -> cables -> homes
  L(31, "day", "crowd", "pearl"),     // Pearl Street Station wide (kick on switch)
  L(32, "golden", "family", "pearl"), // montage: factory, shop, street, family reading
  L(33, "night", "none", "map"),      // world map, lights spreading city to city
  L(34, "day", "none", "map"),        // fast montage: motor, train, fridge, computer
  L(35, "day", "modern", "lab"),      // modern lab, Menlo Park shadow behind
  L(36, "day", "none", "lab"),        // wall of patents, phonograph, film camera, bulb
  L(37, "day", "none", "lab"),        // cotton thread + notebook + lit bulb on table
  L(38, "golden", "none", "village"), // timeline: campfire -> candle -> gas -> bulb
  L(39, "night", "none", "modern"),   // hand flips switch in modern room, bulb ghost
  L(40, "night", "none", "lab"),      // bulb centre frame, series title card
];
/** crossfades (frames) at place/time changes */
export const XFADE: Record<number, number> = { 4: 8, 9: 8, 15: 8, 21: 8, 30: 8, 37: 8 };
/** white flash frames: switch-on (scene 22, 4 f) and the smaller glass-crack flash (scene 24, 3 f) */
export const FLASH_AT = sceneStartF(22) + 90; // switch thrown ~3 s into scene 22
export const FLASH_SMALL_AT = sceneStartF(24) + 180; // glass cracks ~6 s into scene 24
export const SWITCH_F = FLASH_AT; // bulb lights here
export const CRACK_F = FLASH_SMALL_AT; // bulb dies here

export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(f).id, alpha: 1 }];
};

// ---------------- camera ----------------
// Grammar (bridge): symmetric smootherstep glides 18-40 f, every hold creeps (push-in),
// cuts on big jumps, rolls <= ~5 deg, impact kicks flip sign every frame and decay over 7 f.
// FOVs: wides 46-50, close-ups 34-38. Pixel params scaled x0.5625 for 1080p height.
export type Cam = { pos: V3; look: V3; fov: number; roll: number };
type Shot = Partial<Cam> & { pos: V3; look: V3 };
type Key = { f: number; dur?: number; cut?: boolean; s: (f: number) => Shot };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
const mix = (a: Cam, b: Cam, k: number): Cam => ({
  pos: a.pos.map((v, i) => v + (b.pos[i] - v) * k) as V3, look: a.look.map((v, i) => v + (b.look[i] - v) * k) as V3,
  fov: a.fov + (b.fov - a.fov) * k, roll: a.roll + (b.roll - a.roll) * k,
});
const full = (c: Shot): Cam => ({ fov: 48, roll: 0, ...c });
const run = (keys: Key[], f: number) => {
  let cur = full(keys[0].s(f));
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i];
    if (f < k.f) break;
    cur = k.cut ? full(k.s(f)) : mix(cur, full(k.s(f)), glide((f - k.f) / (k.dur ?? 24)));
  }
  return cur;
};
const T = (f: number) => f / FPS;
/** push-in factor since f0: subject grows ~rate per frame; `punch` raises it briefly */
const pushK = (f: number, f0: number, rate: number, punch = 0, n = 35) => {
  const x = Math.max(0, f - f0);
  let s = rate * x;
  if (punch > rate) for (let i = 0; i < Math.min(x, n); i++) s += (punch - rate) * Math.max(0, Math.min(1, (i + 0.5) / 8, (n - i - 0.5) / 8));
  return Math.exp(-s);
};
const dolly = (pos: V3, look: V3, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos: [look[0] + (pos[0] - look[0]) * k, look[1] + (pos[1] - look[1]) * k, look[2] + (pos[2] - look[2]) * k], look, ...rest });
const zoom = (pos: V3, look: V3, fov: number, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos, look, fov: (360 / Math.PI) * Math.atan(Math.tan((fov * Math.PI) / 360) * k), ...rest });

// ---- per-shot camera definitions ----
// LAB room: x[-16,16] z[-7,7]; VILLAGE street centre z=150, houses inner faces z=150+-10,
// street clear z[140,160]; PEARL street centre (170,0,0) clear z[-11,11]; MAP stage (0,0,-170).
type CamDef = { p: V3; l: V3; fov: number; p2?: V3; l2?: V3; fov2?: number; at?: number; dur?: number; roll?: number };
const CD: Record<number, CamDef> = {
  1: { p: [20, 3.2, 141], l: [-12, 2.2, 152], fov: 48, p2: [14, 4.6, 143], l2: [-8, 2.6, 151], fov2: 46, at: 150, dur: 40 }, // v3: crane-up scene 1 lebih tinggi
  2: { p: [11.6, 2.9, 144.5], l: [10, 2.7, 147.5], fov: 36, p2: [10.9, 2.75, 145.2], l2: [10, 2.65, 147.5], fov2: 34, at: 180, dur: 30 },
  3: { p: [1.5, 1.7, 2.6], l: [0, 1.35, 0], fov: 34, p2: [1.1, 1.55, 2.0], l2: [0, 1.35, 0], fov2: 34, at: 150, dur: 40 },
  4: { p: [24, 4.5, 142], l: [-30, 3, 155], fov: 50, p2: [16, 3.6, 143], l2: [-24, 2.6, 154], fov2: 48, at: 150, dur: 40 },
  5: { p: [13, 2.8, 3.8], l: [-4, 1.4, -0.5], fov: 48, p2: [10, 2.4, 3.2], l2: [-2, 1.4, 0], fov2: 46, at: 150, dur: 40 },
  6: { p: [2.6, 1.9, 5.2], l: [0.4, 1.5, 1.2], fov: 40, p2: [2.0, 1.8, 4.4], l2: [0.4, 1.5, 1.2], fov2: 38, at: 150, dur: 30 },
  7: { p: [16, 3.4, 142], l: [-6, 3.5, 150], fov: 48, p2: [11, 2.9, 144], l2: [-4, 3.2, 150], fov2: 46, at: 150, dur: 40 },
  8: { p: [2.5, 2.0, 1.5], l: [-6, 2.2, -5.6], fov: 42, p2: [0.5, 1.9, 0.5], l2: [-6, 2.1, -5.6], fov2: 40, at: 150, dur: 36 },
  9: { p: [0, 2.2, 5.6], l: [0, 1.6, -1.5], fov: 48, p2: [0, 2.0, 4.6], l2: [0, 1.6, -1.5], fov2: 46, at: 180, dur: 30 },
  10: { p: [1.3, 1.6, 2.4], l: [0, 1.35, 0], fov: 34, p2: [0.9, 1.5, 1.8], l2: [0, 1.35, 0], fov2: 34, at: 200, dur: 30 },
  11: { p: [2.8, 1.9, 4.6], l: [0, 1.5, 0.5], fov: 38, p2: [2.1, 1.8, 3.8], l2: [0, 1.5, 0.5], fov2: 36, at: 150, dur: 30 },
  12: { p: [1.4, 1.6, 2.5], l: [0, 1.35, 0], fov: 36, p2: [1.0, 1.5, 1.9], l2: [0, 1.35, 0], fov2: 34, at: 120, dur: 30 },
  13: { p: [3.2, 2.0, 4.2], l: [-1, 1.3, -0.5], fov: 40, p2: [2.4, 1.9, 3.4], l2: [-1, 1.3, -0.5], fov2: 38, at: 150, dur: 30 },
  14: { p: [12, 3.0, 3.6], l: [-3, 1.2, 0], fov: 48, p2: [9, 2.6, 3.0], l2: [-2, 1.2, 0], fov2: 46, at: 120, dur: 40 },
  15: { p: [0, 4.5, -148], l: [0, 0.5, -170], fov: 48, p2: [0, 3.8, -152], l2: [0, 0.5, -170], fov2: 46, at: 150, dur: 40 },
  16: { p: [3.4, 2.0, 4.8], l: [-0.5, 1.4, 0.5], fov: 40, p2: [2.6, 1.9, 4.0], l2: [-0.5, 1.4, 0.5], fov2: 38, at: 150, dur: 30 },
  17: { p: [2.6, 1.9, 4.4], l: [0, 1.5, 0.3], fov: 38, p2: [2.0, 1.8, 3.6], l2: [0, 1.5, 0.3], fov2: 36, at: 150, dur: 30 },
  18: { p: [2.2, 1.9, 4.2], l: [-1, 1.4, -0.5], fov: 38, p2: [1.8, 1.8, 3.6], l2: [-1, 1.4, -0.5], fov2: 36, at: 150, dur: 30 },
  19: { p: [3.0, 2.0, 4.4], l: [-1.5, 1.3, -1], fov: 40, p2: [2.3, 1.9, 3.6], l2: [-1.5, 1.3, -1], fov2: 38, at: 150, dur: 30 },
  20: { p: [1.2, 1.5, 2.2], l: [-2.5, 1.1, -3.5], fov: 36, p2: [0.8, 1.4, 1.8], l2: [-2.5, 1.1, -3.5], fov2: 34, at: 150, dur: 30 },
  21: { p: [2.8, 1.9, 4.6], l: [0, 1.4, 0], fov: 38, p2: [2.2, 1.8, 3.8], l2: [0, 1.4, 0], fov2: 36, at: 150, dur: 30 },
  22: { p: [2.4, 1.9, 4.4], l: [0, 1.45, 0], fov: 38, p2: [1.8, 1.75, 3.6], l2: [0, 1.45, 0], fov2: 36, at: 200, dur: 30 },
  23: { p: [3.4, 2.2, 4.6], l: [0, 1.5, -0.5], fov: 40, p2: [2.8, 2.0, 4.0], l2: [-1, 1.9, -3], fov2: 38, at: 180, dur: 40 },
  24: { p: [2.6, 1.9, 4.4], l: [0, 1.45, 0], fov: 38, p2: [2.0, 1.8, 3.6], l2: [0.4, 1.5, 0.8], fov2: 36, at: 180, dur: 30 },
  25: { p: [1.6, 1.7, 2.8], l: [0.3, 1.6, -1.0], fov: 36, p2: [1.2, 1.6, 2.2], l2: [0.3, 1.55, -1.0], fov2: 34, at: 150, dur: 30 },
  26: { p: [20, 3.6, 141], l: [-14, 2.5, 152], fov: 48, p2: [15, 3.0, 143], l2: [-10, 2.4, 151], fov2: 46, at: 150, dur: 40 },
  27: { p: [14, 3.0, 142], l: [-8, 2.6, 151], fov: 48, p2: [10, 2.6, 144], l2: [-6, 2.5, 151], fov2: 46, at: 150, dur: 40 },
  28: { p: [2.4, 1.9, 4.2], l: [-1, 1.3, -0.5], fov: 38, p2: [1.9, 1.8, 3.5], l2: [-1, 1.3, -0.5], fov2: 36, at: 150, dur: 30 },
  29: { p: [2.6, 1.9, 5.0], l: [0.4, 1.5, 1.0], fov: 40, p2: [2.0, 1.8, 4.2], l2: [0.4, 1.5, 1.0], fov2: 38, at: 150, dur: 30 },
  30: { p: [0, 4.5, -148], l: [0, 0.5, -170], fov: 48, p2: [0, 3.8, -152], l2: [0, 0.5, -170], fov2: 46, at: 150, dur: 40 },
  31: { p: [196, 5.0, -8], l: [168, 4, 0], fov: 50, p2: [190, 4.2, -6], l2: [170, 3.6, 0], fov2: 48, at: 150, dur: 40 },
  32: { p: [188, 3.2, -7], l: [168, 2.4, 2], fov: 48, p2: [183, 2.8, -5], l2: [170, 2.2, 1], fov2: 46, at: 150, dur: 40 },
  33: { p: [0, 6.0, -146], l: [0, 0.3, -170], fov: 48, p2: [0, 5.0, -150], l2: [0, 0.3, -170], fov2: 46, at: 150, dur: 40 },
  34: { p: [-14, 3.0, -152], l: [0, 1.0, -170], fov: 48, p2: [10, 3.0, -152], l2: [0, 1.0, -170], fov2: 48, at: 120, dur: 60 },
  35: { p: [11, 2.6, 3.8], l: [-3, 1.5, -1], fov: 48, p2: [9, 2.4, 3.2], l2: [-2, 1.5, -0.5], fov2: 46, at: 150, dur: 40 },
  36: { p: [1.5, 2.0, 4.8], l: [-2, 1.8, -5.5], fov: 42, p2: [1.0, 1.9, 4.0], l2: [-2, 1.8, -5.5], fov2: 40, at: 150, dur: 36 },
  37: { p: [1.4, 1.6, 2.6], l: [-1, 1.15, -1], fov: 36, p2: [1.0, 1.5, 2.0], l2: [-1, 1.15, -1], fov2: 34, at: 150, dur: 30 },
  38: { p: [18, 3.0, 142], l: [-10, 1.8, 151], fov: 48, p2: [8, 2.6, 144], l2: [-6, 1.8, 151], fov2: 46, at: 120, dur: 60 },
  39: { p: [63, 2.0, 143], l: [58, 1.5, 148], fov: 40, p2: [62, 1.9, 144], l2: [58, 1.5, 148], fov2: 38, at: 150, dur: 30 },
  40: { p: [0, 1.7, 3.4], l: [0, 1.45, 0], fov: 38, p2: [0, 1.6, 2.8], l2: [0, 1.45, 0], fov2: 36, at: 150, dur: 40 },
};
const CAMS: Record<number, Key[]> = {};
for (let id = 1; id <= 40; id++) {
  const d = CD[id], a = sceneStartF(id);
  const k1 = (f: number) => dolly(d.p, d.l, pushK(f, a, 0.0035), { fov: d.fov, roll: d.roll ?? 0 }); // v3: push-in lebih cepat
  const keys: Key[] = [{ f: a, s: k1 }];
  if (d.p2 && d.l2) {
    const at = a + (d.at ?? 150);
    const k2 = (f: number) => dolly(d.p2!, d.l2!, pushK(f, at, 0.0035), { fov: d.fov2 ?? d.fov, roll: d.roll ?? 0 }); // v3
    keys.push({ f: at, dur: d.dur ?? 30, s: k2 });
  }
  CAMS[id] = keys;
}

// impact kicks: [timeSeconds, gain] — 7-frame flip-shakes, decay (bridge grammar)
const KICKS: [number, number][] = [
  [sceneStartS(22) + 3, 0.5],   // switch-on, small
  [sceneStartS(24) + 6, 1.0],   // glass crack
  [sceneStartS(31) + 6, 1.0],   // Pearl Street switch throw
];
export const kickAt = (t: number) => {
  let a = 0;
  for (const [t0, g] of KICKS) {
    const n = Math.floor((t - t0) * FPS + 1e-6);
    if (n >= 0 && n < 7) a += g * (n % 2 ? -1 : 1) * (1 - n / 7) ** 1.5;
  }
  return a;
};
export const camAt = (id: number, f: number): Cam => {
  const c0 = run(CAMS[id], f), t = T(f);
  // handheld micro-sway: slow breathing roll (~2 px at frame edge) + tiny look drift
  const c: Cam = {
    ...c0,
    roll: c0.roll + 0.0045 * Math.sin(t * 2.1 + id * 1.7) + 0.0026 * Math.sin(t * 3.7 + id), // v3: handheld 2x
    look: [c0.look[0] + 0.04 * Math.sin(t * 1.3 + id * 2.3), c0.look[1] + 0.024 * Math.sin(t * 1.7 + id), c0.look[2]], // v3: drift 2x
  };
  const a = kickAt(t);
  if (!a) return c;
  const d: V3 = [c.look[0] - c.pos[0], c.look[1] - c.pos[1], c.look[2] - c.pos[2]];
  const L2 = Math.hypot(...d), h = Math.hypot(d[0], d[2]) || 1;
  const m = (3 / 640) * Math.tan((c.fov * Math.PI) / 360) * L2 * a; // metres at look distance for 3 px x a (720p basis)
  return { ...c, look: [c.look[0] - (d[2] / h) * m, c.look[1] + 0.6 * m, c.look[2] + (d[0] / h) * m], roll: c.roll + a * 0.004 };
};
export const keyEnd = (id: number, f: number) => {
  let e = 0;
  for (const k of CAMS[id]) if (f >= k.f) e = k.f + (k.cut ? 0 : k.dur ?? 24);
  return Math.max(f, e);
};

// ---------------- lens: depth of field + foreground ----------------
// cInf = blur-disc radius in px at the 1080x1920 basis; lensblur.ts multiplies by output height / 1920,
// so 14-16 lands as ~8-9 px at 1080p height. CU 14-16, MS 10-12, wides 0.
// focus = world point (else the camera look point).
export type Dof = { f: number; dur?: number; cInf: number; focus?: (f: number) => V3 };
export const BULB: V3 = [0, 1.35, 0];
export const bulbFocus = (): V3 => BULB;
const edisonEyes = (x: number, z: number) => (): V3 => [x, 1.55, z];
const D = (id: number, cInf: number, focus?: (f: number) => V3): Dof => ({ f: sceneStartF(id), cInf, focus });
export const DOF: Dof[] = [
  D(1, 0), D(2, 14, () => [10, 2.7, 147.5]), D(3, 16, bulbFocus),
  D(4, 0), D(5, 0), D(6, 11, edisonEyes(0.4, 1.2)), D(7, 0),
  D(8, 11, edisonEyes(-6, -5.2)), D(9, 0), D(10, 16, bulbFocus),
  D(11, 11, edisonEyes(0, 0.5)), D(12, 14, bulbFocus), D(13, 11, () => [-1, 1.3, -0.5]),
  D(14, 0), D(15, 0), D(16, 11, edisonEyes(-0.5, 0.5)), D(17, 11, edisonEyes(0, 0.3)),
  D(18, 11, () => [-1, 1.4, -0.5]), D(19, 12, bulbFocus), D(20, 14, () => [-2.5, 1.1, -3.5]),
  D(21, 12, bulbFocus), D(22, 14, bulbFocus), D(23, 11, bulbFocus), D(24, 14, bulbFocus),
  D(25, 16, () => [0.3, 1.75, -1.2]), D(26, 0), D(27, 0), D(28, 12, () => [-1, 1.3, -0.5]),
  D(29, 11, edisonEyes(0.4, 1.0)), D(30, 0), D(31, 0), D(32, 0), D(33, 0), D(34, 0),
  D(35, 0), D(36, 11, () => [-2, 1.8, -5.5]), D(37, 14, () => [-1, 1.15, -1]),
  D(38, 0), D(39, 11, () => [58, 1.5, 148]), D(40, 16, bulbFocus),
];
export const dofAt = (f: number) => {
  let i = 0; while (i + 1 < DOF.length && f >= DOF[i + 1].f) i++;
  const d = DOF[i], p = DOF[Math.max(0, i - 1)];
  const k = d.dur ? Math.min(1, (f - d.f) / d.dur) : 1;
  return { cInf: p.cInf + (d.cInf - p.cInf) * k, focus: d.focus };
};
export const focusAt = (id: number, f: number): V3 => {
  const d = dofAt(f);
  return d.focus ? d.focus(f) : camAt(id, f).look;
};

/** lab-bench foreground props (built procedurally in world.ts, camera-relative) in ~1/3 of shots */
export const FG_BENCH_SHOTS = new Set([5, 8, 11, 14, 17, 19, 21, 37]);
/** template FOREGROUND kept for contract compatibility (world.ts builds its own fg instead) */
export type Fg = { a: number; b: number; kit: string; pos: V3; s?: number; yaw?: number };
export const FOREGROUND: Fg[] = [];

// ---------------- bulb state (shared by world.ts + cast.ts) ----------------
/** 0..1 brightness of the hero bulb at frame f (switch-on ramp, steady burn, crack = off) */
export const bulbLevel = (f: number): number => {
  const id = shotAt(f).id;
  if (id === 3) return 0.9 + 0.1 * Math.sin(f * 0.05); // hook: warm glow spreads
  if (id === 10) return f > sceneStartF(10) + 240 ? Math.max(0, 1 - (f - sceneStartF(10) - 240) / 30) : 0.85; // filament cracks
  if (id === 12) return f < sceneStartF(12) + 150 ? 0.9 : Math.max(0, 0.9 - (f - sceneStartF(12) - 150) / 40); // burns to ash
  if (id === 19) return 0.85;
  if (id === 22) return smooth((f - SWITCH_F) / 6); // switch-on ramp
  if (id === 23) return 1;
  if (id === 24) return f < CRACK_F ? 1 : 0; // glass cracks, light dies
  if (id === 25 || id === 28 || id === 36 || id === 37 || id === 40) return 0.9;
  if (id === 35) return 0.7;
  return 0;
};
/** gas-lamp flame flicker 0.85..1.15 */
export const gasFlicker = (f: number) => 1 + 0.12 * Math.sin(f * 0.35) + 0.07 * Math.sin(f * 0.83 + 1.7);
/** scene-2 explosion puff: 0 before, 1 at the puff, decaying after (frames) */
export const puffAt = (f: number) => {
  const t0 = sceneStartF(2) + 200;
  if (f < t0) return 0;
  return Math.max(0, 1 - (f - t0) / 45);
};
/** scene-23 clock: dawn breaks near the end of the shot (0 night .. 1 dawn) */
export const dawnAt = (f: number) => (shotAt(f).id === 23 ? smooth((f - sceneStartF(23) - 240) / 120) : 0);
/** scene-33 map lights: fraction of cities lit (0..1 across the shot) */
export const mapLitAt = (f: number) => (shotAt(f).id === 33 ? smooth((f - sceneStartF(33)) / 300) : 0);
export { lin };
