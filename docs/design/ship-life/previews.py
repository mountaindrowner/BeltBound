"""Ship Life: build the chat previews from the frames previews.mjs captured.

    python3 -I docs/design/ship-life/previews.py <frames out dir> docs/design/ship-life/previews

Writes <ship>.gif (3x, nearest neighbour, 50 ms a frame, looping; small ships 3x, Meridian One 2x), and
contact-sheet.png (eight evenly spaced frames per ship at 2x, Meridian One at 1x). Colours are copied exactly (the frames use palette
colours only, so a GIF palette holds them all without dithering).
"""
import os
import sys

from PIL import Image, ImageDraw

SHIPS = ['kestrel', 'burro', 'needle', 'tern', 'manta', 'jackal', 'meridian', 'taproot']
NAMES = {'kestrel': 'Kestrel (Union)', 'burro': 'Burro (Union)', 'needle': 'Needle (Vela)', 'tern': 'Tern (Helix)',
         'manta': 'Manta (Pelagi)', 'jackal': 'Jackal (Red Wake)', 'meridian': 'Meridian One (Meridian Legacy)',
         'taproot': 'Taproot (Chantry concept)'}


# The contact sheet crops each scene to the ship and what trails from it (scene pixels: x0, y0, x1, y1).
CROP = {'kestrel': (14, 22, 106, 112), 'burro': (20, 6, 100, 118), 'needle': (20, 14, 100, 118), 'tern': (20, 18, 100, 124),
        'manta': (12, 20, 112, 142), 'jackal': (14, 10, 106, 124), 'meridian': (0, 20, 186, 262), 'taproot': (20, 4, 140, 141)}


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
    rows = []
    for ship in SHIPS:
        d = os.path.join(src, 'frames', ship)
        names = sorted(n for n in os.listdir(d) if n.endswith('.png'))
        frames = [Image.open(os.path.join(d, n)).convert('RGB') for n in names]
        scale = 2 if frames[0].height > 200 else 3
        pal = exact_palette(frames)
        big = [f.resize((f.width * scale, f.height * scale), Image.NEAREST).quantize(palette=pal, dither=Image.Dither.NONE) for f in frames]
        big[0].save(os.path.join(out, f'{ship}.gif'), save_all=True, append_images=big[1:], duration=50, loop=0, optimize=False, disposal=1)
        pick = [frames[round(i * (len(frames) - 1) / 7)].crop(CROP[ship]) for i in range(8)]
        rows.append((ship, pick, 1 if ship == 'meridian' else 2))
        print(ship, len(frames), 'frames', f'{scale}x', frames[0].size)
    # Contact sheet: one row per ship, eight frames at 2x (Meridian One at 1x: it is three Kestrels long).
    pad = 8
    label = 18
    width = max(pad + len(p) * (p[0].width * S + pad) for _, p, S in rows)
    height = sum(label + p[0].height * S + pad for _, p, S in rows) + pad
    sheet = Image.new('RGB', (width, height), (21, 33, 55))
    dr = ImageDraw.Draw(sheet)
    y = pad
    for ship, pick, S in rows:
        dr.text((pad, y + 3), NAMES[ship] + f': eight moments of its signature motion, {S}x', fill=(215, 224, 222))
        y += label
        x = pad
        for f in pick:
            sheet.paste(f.resize((f.width * S, f.height * S), Image.NEAREST), (x, y))
            x += f.width * S + pad
        y += pick[0].height * S + pad
    sheet.save(os.path.join(out, 'contact-sheet.png'))
    print('contact sheet', sheet.size)


if __name__ == '__main__':
    main()
