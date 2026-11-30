import { z } from 'zod';
import type { FactionDef, HullDef, MonitorHullRuleDef, MonitorsDef, MonitorStationRuleDef, MonitorThemeDef, SectorDef, SystemDef } from '../domain/content-types.ts';

/**
 * content/monitors.json (M6-UI-CRT-01): the cockpit monitor themes the menu sheets wear, and the rules that give each
 * hull and each station its screen. Presentation data, validated like the rest of the content: colours are hex, text
 * keeps its contrast against the screen even under the scanlines and the vignette, the opening never takes longer
 * than 400 ms, every hull and station resolves to a theme, and no rule is dead (the last rule, the catch-all for hulls
 * and stations added later, may match nothing today).
 */

const id = (prefix: string) => z.string().regex(new RegExp(`^${prefix}\\.[a-z0-9]+([.-][a-z0-9]+)*$`));
const hex = z.string().regex(/^#[0-9A-Fa-f]{6}$/);

const themeSchema = z.strictObject({
  id: id('monitor'),
  name: z.string().min(1).max(30),
  rank: z.number().int().min(1).max(9),
  description: z.string().min(1).max(200),
  bezel: z.strictObject({ style: z.enum(['patched', 'moulded', 'industrial', 'corporate', 'holo']), width: z.number().int().min(2).max(24), colour: hex, light: hex, shade: hex, trim: hex }),
  screen: z.strictObject({
    curve: z.number().int().min(0).max(32),
    vignette: z.number().min(0).max(0.7),
    scanlines: z.strictObject({ pitch: z.number().int().min(2).max(6), strength: z.number().min(0.02).max(0.3) }).nullable(),
    flicker: z.number().min(0).max(0.1),
    glow: z.number().min(0).max(1),
  }),
  palette: z.strictObject({ screen: hex, panel: hex, line: hex, faint: hex, dim: hex, text: hex, accent: hex, bright: hex, gold: hex, warn: hex }),
  boot: z.strictObject({ style: z.enum(['power-line', 'typing', 'glow-in', 'scan']), ms: z.number().int().min(120).max(400), line: z.string().min(1).max(40).regex(/^[\x20-\x7e·]+$/).nullable(), cue: z.string().regex(/^ui\.[a-z-]+$/) }),
  close: z.strictObject({ style: z.enum(['power-off', 'fade']), ms: z.number().int().min(60).max(200) }),
});

const price = z.number().int().min(0).max(100_000_000).nullable().default(null);
const hullRuleSchema = z.strictObject({
  note: z.string().min(1).max(160),
  theme: id('monitor'),
  hulls: z.array(id('hull')).default([]),
  manufacturers: z.array(z.string().regex(/^[a-z-]+$/)).default([]),
  classes: z.array(z.enum(['S', 'M', 'H', 'C'])).default([]),
  roles: z.array(z.enum(['common', 'industrial', 'raider', 'military'])).default([]),
  minPrice: price,
  maxPrice: price,
});
const stationRuleSchema = z.strictObject({
  note: z.string().min(1).max(160),
  theme: id('monitor'),
  stations: z.array(id('station')).default([]),
  factions: z.array(id('faction')).default([]),
  systems: z.array(id('system')).default([]),
});
const monitorsSchema = z.strictObject({
  note: z.string().optional(),
  themes: z.array(themeSchema).min(1),
  hulls: z.array(hullRuleSchema).min(1),
  stations: z.array(stationRuleSchema).min(1),
});

/** WCAG relative luminance of an sRGB colour, each channel first scaled by `k` (a black overlay of opacity 1 - k). */
function luminance(colour: string, k = 1): number {
  const ch = [1, 3, 5].map((i) => (parseInt(colour.slice(i, i + 2), 16) / 255) * k);
  const lin = ch.map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * lin[0]! + 0.7152 * lin[1]! + 0.0722 * lin[2]!;
}

/** WCAG contrast ratio of two colours, both seen through the same darkening `k`. */
export function contrast(a: string, b: string, k = 1): number {
  const [hi, lo] = [luminance(a, k), luminance(b, k)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * How much the glass darkens text where text sits: the scanlines averaged over their pitch, times the vignette at
 * the edge of the text area, where it reaches 30 % of its strength (src/ui/menus.css, the monitor glass: it only
 * goes darker in the rounded corners, which hold no text). The contrast checks use the colours seen through it.
 */
export function glassDarkening(t: MonitorThemeDef): number {
  const lines = t.screen.scanlines ? t.screen.scanlines.strength / t.screen.scanlines.pitch : 0;
  return (1 - lines) * (1 - 0.3 * t.screen.vignette);
}

/**
 * Contrast minimums: main text 7:1 (WCAG AAA) on the screen and 4.5:1 on panels; secondary text, accent text and
 * warnings 4.5:1; accents and the gold marks 3:1 (non-text). Checked flat and through the darkest glass.
 */
function checkContrast(t: MonitorThemeDef, errors: string[]): void {
  const p = t.palette;
  const k = glassDarkening(t);
  const need: readonly (readonly [string, string, string, number])[] = [
    ['text', p.text, p.screen, 7],
    ['text on panel', p.text, p.panel, 4.5],
    ['dim', p.dim, p.screen, 4.5],
    ['dim on panel', p.dim, p.panel, 4.5],
    ['bright', p.bright, p.screen, 4.5],
    ['warn', p.warn, p.screen, 4.5],
    ['accent', p.accent, p.screen, 3],
    ['gold', p.gold, p.screen, 3],
  ];
  for (const [what, fg, bg, min] of need) {
    const flat = contrast(fg, bg);
    const glass = contrast(fg, bg, k);
    if (flat < min || glass < min) errors.push(`${t.id}: ${what} contrast ${Math.min(flat, glass).toFixed(2)}:1 is under ${min}:1`);
  }
}

function hullMatches(r: MonitorHullRuleDef, h: HullDef): boolean {
  return (r.hulls.length === 0 || r.hulls.includes(h.id)) && (r.manufacturers.length === 0 || r.manufacturers.includes(h.manufacturer)) && (r.classes.length === 0 || r.classes.includes(h.class)) && (r.roles.length === 0 || r.roles.includes(h.role)) && (r.minPrice === null || h.price >= r.minPrice) && (r.maxPrice === null || h.price <= r.maxPrice);
}

interface StationAt {
  readonly id: string;
  readonly faction: string;
  readonly system: string;
}

function stationMatches(r: MonitorStationRuleDef, s: StationAt): boolean {
  return (r.stations.length === 0 || r.stations.includes(s.id)) && (r.factions.length === 0 || r.factions.includes(s.faction)) && (r.systems.length === 0 || r.systems.includes(s.system));
}

/** Resolve first-match rules for every item; a rule no item reaches is dead (the last, the catch-all, excepted). */
function resolve<R extends { readonly theme: string }, T extends { readonly id: string }>(kind: string, rules: readonly R[], items: readonly T[], matches: (r: R, t: T) => boolean, catchAll: (r: R) => boolean, errors: string[]): Map<string, string> {
  const out = new Map<string, string>();
  const used = new Set<number>();
  for (const item of items) {
    const i = rules.findIndex((r) => matches(r, item));
    if (i < 0) errors.push(`monitors: ${item.id} matches no ${kind} rule`);
    else {
      used.add(i);
      out.set(item.id, rules[i]!.theme);
    }
  }
  const last = rules.length - 1;
  if (!catchAll(rules[last]!)) errors.push(`monitors: the last ${kind} rule must match anything (a catch-all for ${kind}s added later)`);
  rules.forEach((_, i) => {
    if (i !== last && !used.has(i)) errors.push(`monitors: ${kind} rule ${i + 1} ("${(rules[i] as unknown as { note: string }).note}") is never reached`);
  });
  return out;
}

const NONE: MonitorsDef = { themes: new Map(), hullRules: [], stationRules: [], byHull: new Map(), byStation: new Map() };

/** content/monitors.json; absent = no monitor themes (the sheets keep their plain frame). */
export function loadMonitors(raw: unknown, hulls: ReadonlyMap<string, HullDef>, sectors: ReadonlyMap<string, SectorDef>, factions: ReadonlyMap<string, FactionDef>, systems: ReadonlyMap<string, SystemDef>, errors: string[]): MonitorsDef {
  if (raw === undefined) return NONE;
  const parsed = monitorsSchema.parse(raw);
  const themes = new Map<string, MonitorThemeDef>();
  for (const t of parsed.themes) {
    if (themes.has(t.id)) errors.push(`monitors: duplicate theme ${t.id}`);
    themes.set(t.id, t);
    checkContrast(t, errors);
  }
  const ranks = parsed.themes.map((t) => t.rank);
  if (new Set(ranks).size !== ranks.length) errors.push('monitors: two themes share a rank');
  const makers = new Set([...hulls.values()].map((h) => h.manufacturer));
  const hullRules: MonitorHullRuleDef[] = parsed.hulls;
  for (const [i, r] of hullRules.entries()) {
    const at = `monitors: hull rule ${i + 1}`;
    if (!themes.has(r.theme)) errors.push(`${at}: unknown theme ${r.theme}`);
    for (const h of r.hulls) if (!hulls.has(h)) errors.push(`${at}: unknown ${h}`);
    for (const m of r.manufacturers) if (!makers.has(m)) errors.push(`${at}: no hull is made by ${m}`);
    if (r.minPrice !== null && r.maxPrice !== null && r.minPrice > r.maxPrice) errors.push(`${at}: minPrice above maxPrice`);
  }
  const stations: StationAt[] = [...sectors.values()].flatMap((s) => s.stations.map((st) => ({ id: st.id, faction: st.faction, system: s.system })));
  const stationRules: MonitorStationRuleDef[] = parsed.stations;
  for (const [i, r] of stationRules.entries()) {
    const at = `monitors: station rule ${i + 1}`;
    if (!themes.has(r.theme)) errors.push(`${at}: unknown theme ${r.theme}`);
    for (const s of r.stations) if (!stations.some((x) => x.id === s)) errors.push(`${at}: unknown ${s}`);
    for (const f of r.factions) if (!factions.has(f)) errors.push(`${at}: unknown ${f}`);
    for (const s of r.systems) if (!systems.has(s)) errors.push(`${at}: unknown ${s}`);
  }
  const byHull = resolve('hull', hullRules, [...hulls.values()], hullMatches, (r) => r.hulls.length + r.manufacturers.length + r.classes.length + r.roles.length === 0 && r.minPrice === null && r.maxPrice === null, errors);
  const byStation = resolve('station', stationRules, stations, stationMatches, (r) => r.stations.length + r.factions.length + r.systems.length === 0, errors);
  return { themes, hullRules, stationRules, byHull, byStation };
}
