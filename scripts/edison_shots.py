# Writes out/edison/shots.json (shot frame ranges, crossfade windows, flashes, kicks)
# from src/videos/edison/story.ts for scripts/short_qa.py.
# Usage: python3 scripts/edison_shots.py
# Timing comes from the SCENES table (12 s/scene placeholder until vo-boundaries.json).
import json, os, re

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SRC = open(os.path.join(ROOT, "src/videos/edison/story.ts"), encoding="utf-8").read()
FPS = 30
SCENE_LEN = float(re.search(r"SCENE_LEN = ([\d.]+)", SRC).group(1))
N = 40
shots = [{"id": i + 1, "a": int(round(i * SCENE_LEN * FPS)), "b": int(round((i + 1) * SCENE_LEN * FPS))} for i in range(N)]
xf = {int(k): int(v) for k, v in re.findall(r"(\d+): (\d+)", re.search(r"XFADE[^=]*= \{([^}]*)\}", SRC).group(1))}
flash = int(round((21 * SCENE_LEN + 3) * FPS))  # scene 22 switch-on, +3 s
flash_small = int(round((23 * SCENE_LEN + 6) * FPS))  # scene 24 crack, +6 s
xfade = [[s["a"] - xf[s["id"]] // 2, s["a"] + xf[s["id"]] // 2] for s in shots if s["id"] in xf]
kicks = [[flash, flash + 8], [flash_small, flash_small + 8], [int(round((30 * SCENE_LEN + 6) * FPS)), int(round((30 * SCENE_LEN + 6) * FPS)) + 8]]
outdir = os.path.join(ROOT, "out/edison")
os.makedirs(outdir, exist_ok=True)
json.dump({"shots": shots, "xfade": xfade, "flash": [flash, flash + 4], "planned": kicks,
           "flash_small": [flash_small, flash_small + 3]},
          open(os.path.join(outdir, "shots.json"), "w"), indent=1)
print(len(shots), "shots", "xfade", xfade, "flash", flash, "flash_small", flash_small, "kicks", kicks)
