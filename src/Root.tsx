import React from "react";
import { Composition } from "remotion";
import { EdisonShort, EdisonClip01, EDISON_FRAMES, CLIP01_FRAMES } from "./videos/edison/Edison";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="EdisonShort"
        component={EdisonShort}
        durationInFrames={EDISON_FRAMES}
        fps={30}
        width={1920}
        height={1080}
      />
      <Composition
        id="EdisonClip01"
        component={EdisonClip01}
        durationInFrames={CLIP01_FRAMES}
        fps={30}
        width={1920}
        height={1080}
      />
    </>
  );
};
