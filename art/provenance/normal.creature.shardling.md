# normal.creature.shardling

Provenance record for a PixelLab normal map (experiment data, not a sprite; masterplan §09.1). Written from the request sidecars in `art/pixellab/raw/normal.creature.shardling/`.

- Asset: `normal.creature.shardling` (normal map of the atlas sprite `creature.shardling`, same size; RGB = surface direction, OpenGL convention: red right, green up, blue toward the viewer; alpha where the sprite is)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/normal-map`)
- Batch: M6-ART-EXP, manifest `art/pixellab/manifest-m6-art-exp.json` (committed before the first call; owner approval 2026-12-01, cap 80, normal maps at most 10)
- Input: the sprite's pixels exactly as `npm run art:compile` puts them in the sprite atlas (sent as PNG; not stored in the sidecar)
- Requests:
  - `lite`: background job `48bfdaa2-cd94-43d9-949b-bb4480b28974`, generation `4d5f622b-a9a5-4751-afce-c2915ebb6065`, requested 2026-12-02T00:05:13.654914+00:00, kind `character`, convention `opengl`, look {"strength": 1.0, "part_shapes": 0.3, "surface_detail": 1.0, "detail_softness": 0.6, "outline_rounding": 1.0}; charged 0.1 generation (job usage {"type": "generations", "generations": 0.1})
  - `pro`: background job `adc0df22-10f0-4c4f-93a6-0069a33539df`, generation `60c506d4-95c0-4d13-a253-1f72db38c76f`, requested 2026-12-02T00:07:53.208147+00:00, kind `character`, convention `opengl`, look {"strength": 1.0, "part_shapes": 0.3, "surface_detail": 1.0, "detail_softness": 0.6, "outline_rounding": 1.0}; charged 0.5 generation (job usage {"type": "generations", "generations": 0.5}) (pro planned 7 parts)
- Raw results (unmodified): `art/pixellab/raw/normal.creature.shardling/lite.png`, `art/pixellab/raw/normal.creature.shardling/pro.png`, sidecars `lite.json`, `pro.json`
- Used: `pro.png`, copied unchanged to `art/pixellab/normal/creature.shardling.png`. `npm run art:compile` builds `sprites-light-normal.png` from it (the sprite's light data with its tilt taken from this map); the game uses that atlas only with the URL flag `?normals=1`. The default look does not use it.
- Alpha matches the sprite exactly (0 differing pixels for both modes).
- Recorded by: M6-ART-EXP session, 2026-12-02

## Review

- Compared lit with and without at five star directions (`docs/testing/evidence/m6-art-exp/normal-lighting.png`) and in the running game (`docs/testing/evidence/m6-art-exp/`). Lite and pro differ little for these sprites.
- Experiment only; candidate until the owner decides. Terms: see `art/provenance/pixellab-m6-art-exp.md`.
