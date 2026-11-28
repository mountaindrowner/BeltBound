# PixelLab batch M5-ART-01 (portraits and intro scenes)

Batch-level record. Each cleaned asset has its own record, `art/provenance/<asset-id>.md`; this page only sums them up.

- Manifest: `art/pixellab/manifest.json`, written before generation. It records the owner's approval of this batch on 2026-11-28 and a cap of 400 generation calls.
- Raw results: `art/pixellab/raw/<asset-id>/<n>.png`, each with its request sidecar `<n>.json`. They are kept unmodified (118 images).
- Cleaned picks: `art/pixellab/clean/<asset-id>.png`. There are 28 portraits (96×112, transparent) and 5 intro scenes (480×270, opaque). `npm run art:compile` copies them into `public/assets/portraits/` and `public/assets/scenes/`. It checks the size, the hard alpha, the colour budget and that a provenance record exists. It never calls PixelLab.
- Calls: 34. That is 14 to `generate-image-v2`, 19 to `edit-images-v2` (expression edits of the cleaned neutral portraits) and 1 to `create-image-pixen` (an alternative for the first scene).
- Usage: 406 subscription generations in total. This is the sum of the sidecars' per-call `usage.generations`, and it matches the count the coordinator measured from the account balance. The responses also report `usage_cost_usd` (about 3.01 in total) with `billing_usage.usd` 0: billing was in subscription generations.
- Not generated: `scene.title.keyart` and the `scene.intro.02-meridian.fail` variant listed in the manifest. The title keeps its procedural scene. The Meridian beat now shows the gate failing as a runtime dither over the bespoke image; the image file itself is not changed.
- Approval: everything is **candidate** until the owner decides in `docs/production/ART_REVIEW.md`.
- Terms: neither the manifest nor the sidecars record PixelLab's terms or a licence. The terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise until that record exists.
- Generation ran from throwaway scratch scripts in the previous art session, never from repo scripts or CI. The integration session made no PixelLab calls.
