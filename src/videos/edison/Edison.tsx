// "Lampu Pijar Edison 1879": 16:9 long-form episode in the flat-characters-in-a-3D-toon-world style.
// One three.js world (world.ts) posed per frame from the story timeline (story.ts). Post chain:
//   InkPass (world ink lines, own pass) -> lens blur pre + main (thin-lens DOF per shot from dofAt) ->
//   [bloom (emissive only) + NEUTRAL tone mapping + colour grade] (one merged EffectPass), MSAA 4.
// Ink runs before the DOF so lines blur with what they belong to; bloom after the DOF so glows defocus with their
// source; the grade is display-referred, so it comes after tone mapping. Every pixel-sized parameter is specified
// at 1080p height (bridge values x0.5625), so stills at --scale 0.5 and the 1920x1080 final match.
// Place changes crossfade by stacking a second canvas for the fade frames; the switch-on ends on a 4-frame
// white flash (scene 22) and the glass crack on a smaller 3-frame flash (scene 24).
import React, { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { AbsoluteFill, continueRender, delayRender, getInputProps, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import { BlendFunction, BloomEffect, ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { World, loadKit } from "./world";
import { InkPass, noInkFallback } from "./ink";
import { LensBlur, GrainEffect } from "./lensblur";
import { GradeEffect, GRADES, GRADE_STRENGTH, gradeFor } from "./grade";
import { Kit } from "./build";
import { TOTAL, FLASH_AT, FLASH_SMALL_AT, SHOTS, layersAt, dofAt, sceneStartF } from "./story";

export const EDISON_FRAMES = TOTAL;
/** Clip 01 = scene 1 only. Duration is set from the VO file (vo-chunks/scene-01.wav) in
 *  src/Root.tsx via CLIP01_FRAMES; placeholder 360 f (12 s) until the VO lands. */
export const CLIP01_FRAMES = 360;

type PostToggles = { ink: boolean; lens: boolean; pre: boolean; bloom: boolean; grade: boolean; grain: boolean };
const toggles = (): PostToggles => ({ ink: true, lens: true, pre: true, bloom: true, grade: true, grain: true, ...((getInputProps() as { post?: Partial<PostToggles> }).post ?? {}) });

/** Bloom for emissive sources only. Its MIP chain always starts at 960x540 (half of 1920x1080),
 *  whatever the output size, so the glow keeps the same size relative to the frame (e-fold ~30 px at 1080p,
 *  ~1.5 % of the frame height). ADD blend: HDR-safe (SCREEN darkens values > 1). */
const makeBloom = () => {
  const b = new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 0.6, luminanceThreshold: 0.85, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.75 });
  const mip = b.mipmapBlurPass;
  const setSize = mip.setSize.bind(mip);
  mip.setSize = (w: number, h: number) => setSize(Math.round((1080 * w) / Math.max(h, 1)), 1080);
  return b;
};

const fwd = new THREE.Vector3(), fpt = new THREE.Vector3();

const useKit = () => {
  const [kit, setKit] = useState<Kit | null>(null);
  const [handle] = useState(() => delayRender("edison kit"));
  useEffect(() => { loadKit().then((k) => { setKit(k); continueRender(handle); }); }, [handle]);
  return kit;
};

const Inner: React.FC<{ id: number; kit: Kit }> = ({ id, kit }) => {
  const f = useCurrentFrame();
  const { camera, scene } = useThree();
  const world = useMemo(() => new World(kit), [kit]);
  const target = useMemo(() => new THREE.Vector3(), []);
  const on = useMemo(toggles, []);
  const fx = useMemo(() => ({
    ink: new InkPass(scene, camera as THREE.PerspectiveCamera),
    lens: new LensBlur({ maxCoC: 24, nearScale: 1.2 }),
    bloom: makeBloom(),
    tone: new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }),
    grade: new GradeEffect(GRADES.day, GRADE_STRENGTH.day),
    grain: new GrainEffect({ amount: 0.045, cellPx: 1.5 }), // v3: film grain KELIHATAN (was 0.025)
  }), [camera, scene]);
  // Guarded: InkPass.dispose exists on the class, but a crossfade-unmount
  // (frame 1084, run #7) hit a path where it was not a function — a throw
  // here kills the whole 300-frame chunk, so never let disposal crash render.
  useEffect(() => () => { (fx.ink as { dispose?: () => void }).dispose?.(); }, [fx]);
  const post = useMemo(() => {
    const children: React.ReactElement[] = [];
    if (on.ink) children.push(<primitive key="ink" object={fx.ink} dispose={null} />);
    if (on.lens && on.pre) children.push(<primitive key="pre" object={fx.lens.pre} dispose={null} />);
    if (on.lens) children.push(<primitive key="lens" object={fx.lens.main} dispose={null} />);
    if (on.bloom) children.push(<primitive key="bloom" object={fx.bloom} dispose={null} />);
    children.push(<primitive key="tone" object={fx.tone} dispose={null} />);
    if (on.grade) children.push(<primitive key="grade" object={fx.grade} dispose={null} />);
    if (on.grain) children.push(<primitive key="grain" object={fx.grain} dispose={null} />);
    return <EffectComposer multisampling={4}>{children}</EffectComposer>;
  }, [fx, on]);
  const cam = camera as THREE.PerspectiveCamera;
  target.copy(world.update(id, f, cam, scene));
  noInkFallback(world.root);
  const d = dofAt(f);
  cam.getWorldDirection(fwd);
  if (d.focus) fpt.set(...d.focus(f)); else fpt.copy(target);
  fx.lens.focus = Math.max(0.3, fpt.sub(cam.position).dot(fwd));
  fx.lens.cInf = d.cInf;
  gradeFor(fx.grade, SHOTS[id - 1].light);
  // bloom strength follows the light: night glows (bulb / gas flame) bloom hard, day stays subtle
  fx.bloom.intensity = { night: 1.5, golden: 1.2, day: 0.7 }[SHOTS[id - 1].light] ?? 0.6; // v3: bloom KELIHATAN
  fx.grain.seed = f; // deterministic per frame
  return (
    <>
      <primitive object={world.root} dispose={null} />
      {post}
    </>
  );
};

const dprOverride = () => (getInputProps() as { post?: { dpr?: number } }).post?.dpr;
const ShotView: React.FC<{ id: number; kit: Kit; alpha: number }> = ({ id, kit, alpha }) => (
  <AbsoluteFill style={{ opacity: alpha }}>
    <ThreeCanvas width={1920} height={1080} {...(dprOverride() ? { dpr: dprOverride() } : {})} shadows gl={{ antialias: false, stencil: false, powerPreference: "high-performance", toneMappingExposure: 1.0 }}
      camera={{ fov: 48, near: 0.2, far: 1500 }}>
      <Inner id={id} kit={kit} />
    </ThreeCanvas>
  </AbsoluteFill>
);

/** white flash amount at frame f: 4 f after the switch-on, 3 f (smaller) after the glass crack */
const flashAt = (f: number) => {
  if (f >= FLASH_AT && f < FLASH_AT + 4) return [1, 0.75, 0.45, 0.2][f - FLASH_AT];
  if (f >= FLASH_SMALL_AT && f < FLASH_SMALL_AT + 3) return [0.7, 0.4, 0.15][f - FLASH_SMALL_AT];
  return 0;
};

export const EdisonShort: React.FC = () => {
  const f = useCurrentFrame();
  const kit = useKit();
  if (!kit) return null;
  const flash = flashAt(f);
  return (
    <AbsoluteFill style={{ background: "#0a1230" }}>
      {layersAt(f).map((l, i) => <ShotView key={i ? "over" : "base"} id={l.id} kit={kit} alpha={l.alpha} />)}
      {flash > 0 && <AbsoluteFill style={{ background: "#ffffff", opacity: flash }} />}
    </AbsoluteFill>
  );
};

/** Clip 01: scene 1 only (shot 1, frames 0..CLIP01_FRAMES-1), for user approval before the full render. */
export const EdisonClip01: React.FC = () => {
  const kit = useKit();
  if (!kit) return null;
  return (
    <AbsoluteFill style={{ background: "#0a1230" }}>
      <ShotView id={1} kit={kit} alpha={1} />
    </AbsoluteFill>
  );
};

export { sceneStartF };
