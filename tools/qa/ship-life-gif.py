"""python3 -I tools/qa/ship-life-gif.py <frames-dir> [out-dir]

Ship life evidence (M7-SHIP-LIFE, v2): assemble the numbered tour frames that `node tools/qa/ship-life-sheet.ts <out>
<frames-dir>` writes (one folder per ship, 30 fps, 3x, palette colours only) into one looping GIF per ship,
`<ship>-tour.gif`, in docs/testing/evidence/m7-ship-life-v2/ (or `out-dir`; v1's tours are in m7-ship-life/). Uses Pillow only; no resampling.
"""
import os
import sys

from PIL import Image

FRAME_MS = 33


def main() -> None:
    frames_dir = os.path.abspath(sys.argv[1])
    root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    out_dir = os.path.abspath(sys.argv[2]) if len(sys.argv) > 2 else os.path.join(root, 'docs', 'testing', 'evidence', 'm7-ship-life-v2')
    os.makedirs(out_dir, exist_ok=True)
    for ship in sorted(os.listdir(frames_dir)):
        folder = os.path.join(frames_dir, ship)
        if not os.path.isdir(folder):
            continue
        names = sorted(n for n in os.listdir(folder) if n.endswith('.png'))
        if not names:
            continue
        # Opaque frames (the sheet draws the game backdrop) mapped onto one exact shared palette of every colour they
        # use, so each pixel keeps its own colour (refused past 256 colours rather than approximated).
        frames = [Image.open(os.path.join(folder, n)).convert('RGB') for n in names]
        colours = sorted({c for f in frames for _, c in f.getcolors(maxcolors=1 << 16)})
        if len(colours) > 256:
            sys.exit(f'{ship}: {len(colours)} colours, more than a GIF holds')
        index = {c: i for i, c in enumerate(colours)}
        flat = [v for c in colours for v in c]
        paletted = []
        for f in frames:
            p = Image.new('P', f.size)
            p.putpalette(flat)
            raw = f.tobytes()
            p.frombytes(bytes(index[(raw[i], raw[i + 1], raw[i + 2])] for i in range(0, len(raw), 3)))
            paletted.append(p)
        out = os.path.join(out_dir, f'{ship}-tour.gif')
        paletted[0].save(out, save_all=True, append_images=paletted[1:], duration=FRAME_MS, loop=0, optimize=False, disposal=1)
        print(f'{ship}: {len(names)} frames -> {out}')


if __name__ == '__main__':
    main()
