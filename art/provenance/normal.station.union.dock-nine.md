# normal.station.union.dock-nine

Provenance record for a PixelLab normal map (experiment data, not a sprite; masterplan §09.1). Written from the request sidecars in `art/pixellab/raw/normal.station.union.dock-nine/`.

- Asset: `normal.station.union.dock-nine` (normal map of the atlas sprite `station.union.dock-nine`, same size; RGB = surface direction, OpenGL convention: red right, green up, blue toward the viewer; alpha where the sprite is)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/normal-map`)
- Batch: M6-ART-EXP, manifest `art/pixellab/manifest-m6-art-exp.json` (committed before the first call; owner approval 2026-12-01, cap 80, normal maps at most 10)
- Input: the sprite's pixels exactly as `npm run art:compile` puts them in the sprite atlas (sent as PNG; not stored in the sidecar)
- Requests:
  - `lite`: background job `d4968c2f-0538-4f8f-8574-669cd20b23a2`, generation `03fc17ce-ae6e-4a7c-9dab-1891bf9a3aed`, requested 2026-12-02T00:04:49.989051+00:00, kind `object`, convention `opengl`, look {"strength": 1.0, "part_shapes": 0.3, "surface_detail": 1.0, "detail_softness": 0.6, "outline_rounding": 1.0}; charged 0.1 generation (job usage {"type": "generations", "generations": 0.1})
  - `pro`: background job `55df19db-0446-459c-b8da-d557329700c9`, generation `de3e4846-64f3-4f7d-a733-5d9ccc5aecb6`, requested 2026-12-02T00:05:22.195235+00:00, kind `object`, convention `opengl`, look {"strength": 1.0, "part_shapes": 0.3, "surface_detail": 1.0, "detail_softness": 0.6, "outline_rounding": 1.0}; charged 0.5 generation (job usage {"type": "generations", "generations": 0.5}) (pro planned 27 parts)
- Raw results (unmodified): `art/pixellab/raw/normal.station.union.dock-nine/lite.png`, `art/pixellab/raw/normal.station.union.dock-nine/pro.png`, sidecars `lite.json`, `pro.json`
- Used: `pro.png`, copied unchanged to `art/pixellab/normal/station.union.dock-nine.png`. `npm run art:compile` builds `sprites-light-normal.png` from it (the sprite's light data with its tilt taken from this map); the game uses that atlas only with the URL flag `?normals=1`. The default look does not use it.
- Alpha matches the sprite exactly (0 differing pixels for both modes).
- Recorded by: M6-ART-EXP session, 2026-12-02

## Review

- Compared lit with and without at five star directions (`docs/testing/evidence/m6-art-exp/normal-lighting.png`) and in the running game (`docs/testing/evidence/m6-art-exp/`). Lite and pro differ little for these sprites.
- Experiment only; candidate until the owner decides. Terms: see `art/provenance/pixellab-m6-art-exp.md`.
