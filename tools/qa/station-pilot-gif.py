"""python3 -I tools/qa/station-pilot-gif.py <frames-dir> [out-dir]

M7-STATION-PILOT evidence: turn the numbered browser frames that `node tools/qa/m7-station-pilot-capture.ts <out>
<frames-dir>` writes (one folder per run, `NNN.png` plus `times.json`, the wall time of each frame in ms) into one
looping GIF per folder, `<folder>.gif`, in docs/testing/evidence/m7-station-pilot/ (or `out-dir`). Each frame keeps the
time it was really shown for. Browser screenshots carry more colours than a GIF holds (text smoothing, the dimmed HUD),
so each frame is reduced to 255 colours by Pillow's median cut without dithering, which keeps the pixel art's flat
colours; frames are not resized. Uses Pillow only.
"""
import json
import os
import sys

from PIL import Image


def main() -> None:
    frames_dir = os.path.abspath(sys.argv[1])
    root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    out_dir = os.path.abspath(sys.argv[2]) if len(sys.argv) > 2 else os.path.join(root, 'docs', 'testing', 'evidence', 'm7-station-pilot')
    os.makedirs(out_dir, exist_ok=True)
    for run in sorted(os.listdir(frames_dir)):
        folder = os.path.join(frames_dir, run)
        if not os.path.isdir(folder):
            continue
        names = sorted(n for n in os.listdir(folder) if n.endswith('.png'))
        if not names:
            continue
        times_path = os.path.join(folder, 'times.json')
        times = json.load(open(times_path)) if os.path.exists(times_path) else [i * 150 for i in range(len(names))]
        durations = [max(40, (times[i + 1] - times[i]) if i + 1 < len(times) else 1200) for i in range(len(names))]
        frames = [Image.open(os.path.join(folder, n)).convert('RGB').quantize(colors=255, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE) for n in names]
        out = os.path.join(out_dir, f'{run}.gif')
        frames[0].save(out, save_all=True, append_images=frames[1:], duration=durations, loop=0, optimize=False, disposal=1)
        print(f'{run}: {len(frames)} frames, {sum(durations) / 1000:.1f} s -> {out}')


if __name__ == '__main__':
    main()
