# normal.asteroid.ferrite.large

Provenance record for a PixelLab normal map (experiment data, not a sprite; masterplan §09.1). Written from the request sidecars in `art/pixellab/raw/normal.asteroid.ferrite.large/`.

- Asset: `normal.asteroid.ferrite.large` (normal map of the atlas sprite `asteroid.ferrite.large`, same size; RGB = surface direction, OpenGL convention: red right, green up, blue toward the viewer; alpha where the sprite is)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/normal-map`)
- Batch: M6-ART-EXP, manifest `art/pixellab/manifest-m6-art-exp.json` (committed before the first call; owner approval 2026-12-01, cap 80, normal maps at most 10)
- Input: the sprite's pixels exactly as `npm run art:compile` puts them in the sprite atlas (sent as PNG; not stored in the sidecar)
- Requests:
  - `lite`: background job `1da863cb-d1ad-44af-a94d-7b9958d06c42`, generation `c5bd55ae-6fa7-4f2e-aff3-4b5f8760eda7`, requested 2026-12-02T00:04:59.188585+00:00, kind `object`, convention `opengl`, look {"strength": 1.0, "part_shapes": 0.3, "surface_detail": 1.0, "detail_softness": 0.6, "outline_rounding": 1.0}; charged 0.1 generation (job usage {"type": "generations", "generations": 0.1})
  - `pro`: background job `f92d1447-85cb-4bed-9591-0011d5f7c98d`, generation `def57193-c1e9-431c-8083-8e30c7fc6351`, requested 2026-12-02T00:07:00.893494+00:00, kind `object`, convention `opengl`, look {"strength": 1.0, "part_shapes": 0.3, "surface_detail": 1.0, "detail_softness": 0.6, "outline_rounding": 1.0}; charged 0.5 generation (job usage {"type": "generations", "generations": 0.5}) (pro planned 1 parts)
- Raw results (unmodified): `art/pixellab/raw/normal.asteroid.ferrite.large/lite.png`, `art/pixellab/raw/normal.asteroid.ferrite.large/pro.png`, sidecars `lite.json`, `pro.json`
- Used: `pro.png`, copied unchanged to `art/pixellab/normal/asteroid.ferrite.large.png`. `npm run art:compile` builds `sprites-light-normal.png` from it (the sprite's light data with its tilt taken from this map); the game uses that atlas only with the URL flag `?normals=1`. The default look does not use it.
- Alpha matches the sprite exactly (0 differing pixels for both modes).
- Recorded by: M6-ART-EXP session, 2026-12-02

## Review

- Compared lit with and without at five star directions (`docs/testing/evidence/m6-art-exp/normal-lighting.png`) and in the running game (`docs/testing/evidence/m6-art-exp/`). Lite and pro differ little for these sprites.
- Experiment only; candidate until the owner decides. Terms: see `art/provenance/pixellab-m6-art-exp.md`.
