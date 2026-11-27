---
paths:
  - "src/domain/**"
  - "tests/unit/**"
---
# Domain rules (masterplan §05)
- `src/domain` is pure simulation: no Phaser, DOM, storage, `Date`, `performance`, `Math.random` or imports from `render/`, `ui/`, `platform/`, `app/`. ESLint enforces this; do not disable the rule.
- The simulation advances only in fixed 30 Hz steps (`src/domain/clock.ts`). Never derive game quantities from frame delta.
- All randomness comes from an injected `RandomSource`; same seed + same command stream must give identical state (there is a test for this — keep it passing).
- Reject NaN/Infinity/unknown values at boundaries. Inventory, credits and counts (from M1) are validated non-negative safe integers.
- State transitions return new state or apply one atomic delta; render and UI never mutate domain state.
- Every domain change ships with a deterministic Vitest test, including invalid-input cases.
