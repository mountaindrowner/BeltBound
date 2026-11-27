---
paths:
  - "src/domain/**"
  - "src/application/**"
  - "content/**"
  - "tests/**"
---
# Domain rules (masterplan §05)
- `src/domain` is pure simulation: no Phaser, DOM, storage, `Date`, `performance`, `Math.random` or imports from `render/`, `ui/`, `platform/`, `app/`. ESLint enforces this; do not disable the rule.
- The simulation advances only in fixed 30 Hz steps (`src/domain/clock.ts`). Never derive game quantities from frame delta.
- All randomness comes from an injected `RandomSource`; same seed + same command stream must give identical state (there is a test for this — keep it passing).
- Reject NaN/Infinity/unknown values at boundaries. Inventory, credits and counts (from M1) are validated non-negative safe integers.
- State transitions return new state or apply one atomic delta; render and UI never mutate domain state.
- Every domain change ships with a deterministic Vitest test, including invalid-input cases.
- All state changes go through `applyCommand` (player intents) or `stepWorld` (ticks) and are reached from UI/render only via `src/application/game.ts`. Commands validate everything first, then return a new state; a failed command returns the original state untouched.
- Every command carries an id; replaying an id is a no-op. Market and fitting commands carry the quote/fit version they were made against and are refused if stale.
- UI previews must use the same functions as the commands (`evaluateFit`, `checkFit`, `quoteSell`, `quoteBuy`) through `src/application/selectors.ts`; never re-derive a rule in the UI.
- Game data lives in `content/*.json`, is validated by `src/content/load.ts`, and uses immutable namespaced ids. Saves are validated on load (`src/application/save-codec.ts`); adding a state field means bumping the save schema and writing a migration with a fixture.
