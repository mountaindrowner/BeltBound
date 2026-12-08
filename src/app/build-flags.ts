/**
 * Build-time switches, set by Vite's `define` (vite.config.ts). Each defaults to its value for this candidate build
 * when the build does not define it (tests, tools).
 */
declare const __BELTBORN_COMBAT_TESTER__: boolean | undefined;

/**
 * The combat tester on the title menu (owner, 2026-12-08). On for candidate builds; a release build turns it off with
 * `BELTBORN_COMBAT_TESTER=0 npm run build` (recorded in docs/production/DECISIONS.md).
 */
export const COMBAT_TESTER: boolean = typeof __BELTBORN_COMBAT_TESTER__ === 'boolean' ? __BELTBORN_COMBAT_TESTER__ : true;
