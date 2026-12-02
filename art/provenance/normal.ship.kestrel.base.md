# normal.ship.kestrel.base

Provenance record for a PixelLab normal map (experiment data, not a sprite; masterplan §09.1). Written from the request sidecars in `art/pixellab/raw/normal.ship.kestrel.base/`.

- Asset: `normal.ship.kestrel.base` (normal map of the atlas sprite `ship.kestrel.base`, same size; RGB = surface direction, OpenGL convention: red right, green up, blue toward the viewer; alpha where the sprite is)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/normal-map`)
- Batch: M6-ART-EXP, manifest `art/pixellab/manifest-m6-art-exp.json` (committed before the first call; owner approval 2026-12-01, cap 80, normal maps at most 10)
- Input: the sprite's pixels exactly as `npm run art:compile` puts them in the sprite atlas (sent as PNG; not stored in the sidecar)
- Requests:
  - `lite`: background job `8bc24bf3-b701-4965-b9cc-779659f2d14a`, generation `18bea106-168d-4218-89de-d1734dd38d7b`, requested 2026-12-02T00:05:09.048355+00:00, kind `object`, convention `opengl`, look {"strength": 1.0, "part_shapes": 0.3, "surface_detail": 1.0, "detail_softness": 0.6, "outline_rounding": 1.0}; charged 0.1 generation (job usage {"type": "generations", "generations": 0.1})
  - `pro`: background job `6935720f-12ea-422e-a0e8-03673469950e`, generation `c327d544-7c8f-4659-b631-252f85758db6`, requested 2026-12-02T00:07:22.823374+00:00, kind `object`, convention `opengl`, look {"strength": 1.0, "part_shapes": 0.3, "surface_detail": 1.0, "detail_softness": 0.6, "outline_rounding": 1.0}; charged 0.5 generation (job usage {"type": "generations", "generations": 0.5}) (pro planned 10 parts)
- Raw results (unmodified): `art/pixellab/raw/normal.ship.kestrel.base/lite.png`, `art/pixellab/raw/normal.ship.kestrel.base/pro.png`, sidecars `lite.json`, `pro.json`
- Used: `pro.png`, copied unchanged to `art/pixellab/normal/ship.kestrel.base.png`. `npm run art:compile` builds `sprites-light-normal.png` from it (the sprite's light data with its tilt taken from this map); the game uses that atlas only with the URL flag `?normals=1`. The default look does not use it.
- Alpha matches the sprite exactly (0 differing pixels for both modes).
- Recorded by: M6-ART-EXP session, 2026-12-02

## Review

- Compared lit with and without at five star directions (`docs/testing/evidence/m6-art-exp/normal-lighting.png`) and in the running game (`docs/testing/evidence/m6-art-exp/`). Lite and pro differ little for these sprites.
- Experiment only; candidate until the owner decides. Terms: see `art/provenance/pixellab-m6-art-exp.md`.
