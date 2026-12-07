"""Ship Life v2: build the chat previews from the frames previews.mjs captured.

    python3 -I docs/design/ship-life/previews.py <frames out dir> docs/design/ship-life/previews

Every ship flies the same tour (previews.mjs TOUR): idle, thrust, turn right, turn left, brake, three shots, a hit,
mining (or scanning), dock, undock, then damaged with a burn, a turn and a hit. Writes <ship>.gif (3x, nearest
neighbour, 50 ms a frame, looping) and contact-sheet.png: one row per ship, one labelled moment of the tour per
column, each at 1x (game size) above 2x. Colours are copied exactly (the frames use palette colours only, so a GIF
palette holds them all without dithering).
"""
import os
import sys

from PIL import Image, ImageDraw

SHIPS = ['kestrel', 'needle', 'manta', 'taproot']
NAMES = {'kestrel': 'Kestrel (Union Works): clunky, heavy, overshoots', 'needle': 'Needle (Vela Dynamics): precise, snaps',
         'manta': 'Manta (Pelagi): soft, boneless', 'taproot': 'Taproot (Chantry concept): slow, creaking, roots drag'}
# Moments of the tour (ms) and their labels.
MOMENTS = [(300, 'idle'), (800, 'thrust'), (1800, 'turn right'), (2500, 'turn left'), (3100, 'brake'), (3533, 'fire'),
           (4533, 'hit'), (5900, 'mine / scan'), (7400, 'docked'), (8700, 'damaged')]
# The contact sheet crops each scene to the ship, its rock and what trails from it (scene pixels: x0, y0, x1, y1).
CROP = {'kestrel': (24, 8, 96, 118), 'needle': (28, 8, 92, 122), 'manta': (16, 8, 108, 140), 'taproot': (20, 6, 128, 141)}


def exact_palette(frames):
    cols = []
    seen = set()
    for f in frames:
        for _, c in f.getcolors(1 << 16) or []:
            if c[:3] not in seen:
                seen.add(c[:3])
                cols.append(c[:3])
    if len(cols) > 256:
        sys.exit(f'too many colours for a GIF: {len(cols)}')
    pal = Image.new('P', (1, 1))
    flat = [v for c in cols for v in c]
    pal.putpalette(flat + [0] * (768 - len(flat)))
    return pal


def main():
    src, out = sys.argv[1], sys.argv[2]
    os.makedirs(out, exist_ok=True)
    for name in os.listdir(out):
        if name.endswith('.gif') and name[:-4] not in SHIPS:
            os.remove(os.path.join(out, name))
    rows = []
    for ship in SHIPS:
        d = os.path.join(src, 'frames', ship)
        names = sorted(n for n in os.listdir(d) if n.endswith('.png'))
        frames = [Image.open(os.path.join(d, n)).convert('RGB') for n in names]
        pal = exact_palette(frames)
        big = [f.resize((f.width * 3, f.height * 3), Image.NEAREST).quantize(palette=pal, dither=Image.Dither.NONE) for f in frames]
        big[0].save(os.path.join(out, f'{ship}.gif'), save_all=True, append_images=big[1:], duration=50, loop=0, optimize=False, disposal=1)
        pick = [frames[min(len(frames) - 1, ms // 50)].crop(CROP[ship]) for ms, _ in MOMENTS]
        rows.append((ship, pick))
        print(ship, len(frames), 'frames 3x', frames[0].size)
    pad = 8
    label = 16
    S = 2
    colw = max(p[0].width * S for _, p in rows)
    width = pad + len(MOMENTS) * (colw + pad)
    height = pad + label + sum(label + p[0].height * (S + 1) + 4 + pad for _, p in rows)
    sheet = Image.new('RGB', (width, height), (21, 33, 55))
    dr = ImageDraw.Draw(sheet)
    for i, (_, lab) in enumerate(MOMENTS):
        dr.text((pad + i * (colw + pad), pad), lab, fill=(215, 224, 222))
    y = pad + label
    for ship, pick in rows:
        dr.text((pad, y + 2), NAMES[ship] + '  (top: game size 1x, below: 2x)', fill=(167, 187, 196))
        y += label
        h = pick[0].height
        for i, f in enumerate(pick):
            x = pad + i * (colw + pad)
            sheet.paste(f, (x, y))
            sheet.paste(f.resize((f.width * S, f.height * S), Image.NEAREST), (x, y + h + 4))
        y += h * (S + 1) + 4 + pad
    sheet.save(os.path.join(out, 'contact-sheet.png'))
    print('contact sheet', sheet.size)


if __name__ == '__main__':
    main()
