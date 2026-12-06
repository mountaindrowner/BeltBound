import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { heatIcon, HUD_ICONS } from '../../src/application/selectors.ts';
import { OUTAGE_ICON } from '../../src/application/combat-clarity.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { BLAST_TONES, flierMagic, MAGIC_GREEN, MAGIC_RED, MAGIC_VIOLET, OUR_MARKS, PRISM } from '../../src/render/magic-palette.ts';
import { emptyFacet, mayShed, shedFacet, WAKE, wakeKind } from '../../src/render/magic-wake.ts';
import { BLAST_COLOURS, blastTicks, muzzleBlast } from '../../src/render/muzzle-blast.ts';
import { flierShipMagic, shipMagic } from '../../src/render/magic-wake.ts';
import { SIGIL_PIXELS, SIGILS, sigilForIcon, sigilForModule, sigilMask } from '../../src/ui/sigils.ts';

/**
 * Magitech retrofit R3 (docs/adr/0003-magitech-direction.md): the HUD's ward and heat bars, our reticle and marks, the
 * menus' sigils and crystal, the R1 leftovers (allies' and traffic's fire, the cannon blast). Presentation only.
 */

const palette = JSON.parse(readFileSync('art/style/palette.json', 'utf8')) as { ramps: Record<string, string[]> };
const ramp = (name: string): number[] => palette.ramps[name]!.map((h) => parseInt(h.slice(1), 16));
const onPalette = new Set(Object.values(palette.ramps).flat().map((h) => parseInt(h.slice(1), 16)));
const css = (path: string): string => readFileSync(path, 'utf8');
const hudCss = css('src/ui/hud.css');
const flightCss = css('src/ui/flight-hud.css');
const menusCss = css('src/ui/menus.css');
const monitorCss = css('src/ui/monitor.css');
const content = bundledContent();

/** A custom property's value as declared in a stylesheet (first declaration). */
function cssVar(sheet: string, name: string): string {
  const m = new RegExp(`${name}:\\s*([^;]+);`).exec(sheet);
  if (!m) throw new Error(`${name} not declared`);
  return m[1]!.trim();
}
const hex = (s: string): number => parseInt(s.replace('#', ''), 16);
/** The colour a `var(--magic-n)` (or a hex) in flight-hud.css resolves to through hud.css. */
const resolve = (value: string): number => {
  const v = /^var\((--[a-z0-9-]+)\)$/.exec(value);
  return v ? hex(cssVar(hudCss, v[1]!)) : hex(value);
};

// ---- Colour maths for the readability checks (WCAG luminance; Machado et al. 2009 full-severity CVD matrices; CIELAB). ----
const lin = (c: number): number => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const rgb = (c: number): [number, number, number] => [((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255];
const luminance = (c: number): number => {
  const [r, g, b] = rgb(c).map(lin) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: number, b: number): number => (Math.max(luminance(a), luminance(b)) + 0.05) / (Math.min(luminance(a), luminance(b)) + 0.05);
const CVD: Record<string, number[][]> = {
  protan: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  deutan: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
  tritan: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]],
};
function lab(linear: number[]): [number, number, number] {
  const [r, g, b] = linear.map((v) => Math.max(0, Math.min(1, v))) as [number, number, number];
  const f = (t: number): number => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047);
  const y = f(0.2126 * r + 0.7152 * g + 0.0722 * b);
  const z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
/** Colour difference (CIE76) between two colours as seen with `vision` (normal, or a full-severity colour-vision deficiency). */
function distance(a: number, b: number, vision: 'normal' | keyof typeof CVD): number {
  const see = (c: number): number[] => {
    const v = rgb(c).map(lin);
    return vision === 'normal' ? v : CVD[vision]!.map((row) => row[0]! * v[0]! + row[1]! * v[1]! + row[2]! * v[2]!);
  };
  const [p, q] = [lab(see(a)), lab(see(b))];
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
}
/** The HUD panel over space (rgb(9 15 30 / 66%) on the navy sky), near enough. */
const HUD_BG = 0x0b1120;
const OLD_SHIELD = 0x7fb4ff;

describe('the ward bar (Magitech R3: the shield bar, violet, same rule)', () => {
  it('declares the magic colours once, equal to the palette ramps', () => {
    for (let i = 0; i < 6; i++) expect(hex(cssVar(hudCss, `--magic-${i}`)), `--magic-${i}`).toBe(MAGIC_VIOLET[i]);
    expect(hex(cssVar(hudCss, '--prism-pink'))).toBe(PRISM[0]);
    expect(hex(cssVar(hudCss, '--prism-cyan'))).toBe(PRISM[1]);
    expect([...MAGIC_VIOLET]).toEqual(ramp('magic-violet'));
  });

  it('fills violet: a pale crest over a violet body, a prism pixel at its edge, a pale ring when hit', () => {
    expect(resolve(cssVar(flightCss, '--shield-c'))).toBe(MAGIC_VIOLET[3]);
    expect(resolve(cssVar(flightCss, '--ward-body'))).toBe(MAGIC_VIOLET[2]);
    expect(resolve(cssVar(flightCss, '--ward-hit'))).toBe(MAGIC_VIOLET[4]);
    expect(flightCss).toMatch(/#shield-fill \{\s*background: linear-gradient\(var\(--shield-c\) 0 2px, var\(--ward-body\) 2px\);/);
    expect(flightCss).toMatch(/#shield-fill::after \{[^}]*background: var\(--prism-cyan\);/);
    expect(flightCss).toMatch(/#shieldbar\.hit \.bar \{[^}]*var\(--ward-hit\)/);
    expect(flightCss).not.toContain('#7fb4ff');
  });

  it('wears the hexagon (ward) on phone and PC alike, the crystal on heat, and the ward on a shield outage', () => {
    const html = readFileSync('index.html', 'utf8');
    expect(html).toMatch(/<div id="shieldbar"[^>]*><i class="ico" data-icon="ward">/);
    expect(html).toMatch(/id="heat-icon" data-icon="crystal"/);
    expect(HUD_ICONS).toContain('ward');
    expect(HUD_ICONS).toContain('crystal');
    // The rule's states keep their own icons: throttled guns warn, the lockout locks.
    expect([heatIcon('cool'), heatIcon('warm'), heatIcon('hot'), heatIcon('locked')]).toEqual(['crystal', 'crystal', 'warn', 'lock']);
    expect(OUTAGE_ICON.shields).toBe('ward');
  });

  it('draws the new icons from the magic ramps only (and a steel clasp), at 16 and 24', () => {
    for (const name of ['ward', 'crystal']) {
      for (const size of [16, 24]) {
        const recipe = JSON.parse(readFileSync(`art/recipes/icons/${name}-${size}.json`, 'utf8')) as { id: string; size: number[]; approval: string; legend: Record<string, { ramp: string }>; rows: string[] };
        expect(recipe.id).toBe(`icon.hud.${name}.${size}`);
        expect(recipe.size).toEqual([size, size]);
        expect(recipe.approval).toBe('candidate');
        expect(recipe.rows).toHaveLength(size);
        for (const e of Object.values(recipe.legend)) expect(['magic-violet', 'magic-prism', 'steel']).toContain(e.ramp);
        if (name === 'ward') expect(Object.values(recipe.legend).some((e) => e.ramp === 'steel')).toBe(false);
      }
    }
  });

  it('reads apart from the teal hull bar for every kind of colour vision, better than the old blue did', () => {
    const hull = hex(cssVar(hudCss, '--teal-3'));
    const [crest, body] = [MAGIC_VIOLET[3], MAGIC_VIOLET[2]];
    // Against the panel: the crest well past text contrast, the body past the 3:1 asked of bars and icons.
    expect(contrast(crest, HUD_BG)).toBeGreaterThan(7);
    expect(contrast(body, HUD_BG)).toBeGreaterThan(3);
    for (const vision of ['normal', 'protan', 'deutan', 'tritan'] as const) {
      // The body is the bar's bulk: far from the hull's teal for everyone.
      expect(distance(body, hull, vision), vision).toBeGreaterThan(35);
      expect(distance(body, hull, vision), vision).toBeGreaterThan(distance(OLD_SHIELD, hull, vision));
      expect(distance(crest, hull, vision), vision).toBeGreaterThan(distance(OLD_SHIELD, hull, vision));
    }
  });
});

describe('the heat bar reads as the crystal ringing (rule unchanged)', () => {
  const stops = (): { colour: number; from: number; to: number }[] => {
    const v = cssVar(flightCss, '--heat-ramp');
    return [...v.matchAll(/var\((--[a-z0-9-]+)\)\s*(\d+)%?(?:\s+(\d+)%)?/g)].map((m) => ({ colour: hex(cssVar(hudCss, m[1]!)), from: Number(m[2]), to: m[3] === undefined ? 100 : Number(m[3]) }));
  };

  it('ramps violet, white-violet, pale hot, hot, each step on the palette, the hot step where the soft limit is', () => {
    const s = stops();
    expect(s.map((x) => x.colour)).toEqual([MAGIC_VIOLET[3], MAGIC_VIOLET[4], 0xffe1a0, 0xef8269]);
    for (const x of s) expect(onPalette.has(x.colour), x.colour.toString(16)).toBe(true);
    expect(s.at(-1)!.from).toBe(content.combat.heat.softAt);
    // Brighter as it rings (until the hot step): a lightness cue that holds without colour.
    expect(luminance(s[1]!.colour)).toBeGreaterThan(luminance(s[0]!.colour));
    expect(luminance(s[2]!.colour)).toBeGreaterThan(luminance(s[0]!.colour));
  });

  it('keeps hot red and the lockout striped; the comb shivers only while warm or hot and never under Reduce motion', () => {
    expect(flightCss).toMatch(/#heatbar\[data-level='hot'\] #heat-fill,\s*#heatbar\[data-level='locked'\] #heat-fill \{\s*background: var\(--red-3\);/);
    expect(flightCss).toMatch(/#heatbar\[data-level='locked'\] #heat-fill \{\s*background-image: repeating-linear-gradient/);
    const ring = /@media \(prefers-reduced-motion: no-preference\) \{\s*body:not\(\.reduce-motion\) #heatbar\[data-level='warm'\] #heat-fill::after,\s*body:not\(\.reduce-motion\) #heatbar\[data-level='hot'\] #heat-fill::after \{\s*animation: heat-ring/;
    expect(flightCss).toMatch(ring);
    expect(flightCss.match(/animation: heat-ring/g)).toHaveLength(1);
  });
});

describe('our marks in flight', () => {
  it('are violet on the palette; theirs stay coral', () => {
    for (const [k, c] of Object.entries(OUR_MARKS)) {
      expect(MAGIC_VIOLET as readonly number[], k).toContain(c);
      expect(c).not.toBe(0xef8269);
    }
    // The flash on a shot is the palest tone; the notches stand out from the firing marks.
    expect(OUR_MARKS.notchFlash).toBe(MAGIC_VIOLET[5]);
    expect(OUR_MARKS.notch).not.toBe(OUR_MARKS.firing);
  });
});

describe('who burns which fire (R1 leftovers)', () => {
  it('gives you and your allies our violet with the glint; traffic violet without it; hostiles by faction', () => {
    expect(flierMagic('player')).toEqual({ fire: 'ours', glint: true, background: false });
    expect(flierMagic('ally')).toEqual({ fire: 'ours', glint: true, background: false });
    expect(flierMagic('civilian')).toEqual({ fire: 'ours', glint: false, background: true });
    expect(flierMagic('hostile', 'faction.red-wake').fire).toBe('red');
    expect(flierMagic('hostile', 'faction.scavengers').fire).toBe('green');
    expect(flierMagic('hostile', 'faction.helix-consortium').fire).toBeNull();
  });

  it('keeps the wake by maker for allies and traffic', () => {
    expect(flierShipMagic({ style: 'union-chemical' }, 'ally')).toEqual({ fire: 'ours', wake: 'union', glint: true, background: false });
    expect(flierShipMagic({ style: 'vela-ion' }, 'civilian')).toEqual({ fire: 'ours', wake: 'vela', glint: false, background: true });
    expect(flierShipMagic({ style: 'ragline-chemical' }, 'civilian').wake).toBe('ring');
    expect(flierShipMagic({ style: 'union-chemical' }, 'hostile', 'faction.red-wake').wake).toBe(wakeKind('union-chemical', 'red'));
    // The player's own wears the same as before (shipMagic), glint on.
    expect(shipMagic({ style: 'vela-ion' }, 'ours')).toEqual(flierShipMagic({ style: 'vela-ion' }, 'player'));
  });

  it('lets a civilian Vela chevron shed no prism glint, where ours does now and then', () => {
    const own = { light: 0, mid: 0 };
    let ours = 0;
    let civilian = 0;
    for (let seq = 0; seq < 400; seq++) {
      if (shedFacet(emptyFacet(), 'vela', 0, 0, 0, 0, 0, seq, 4, own, false).glint) ours++;
      if (shedFacet(emptyFacet(), 'vela', 0, 0, 0, 0, 0, seq, 4, own, false, false).glint) civilian++;
    }
    expect(ours).toBeGreaterThan(0);
    expect(civilian).toBe(0);
  });

  it('keeps half the wake pool for you: background ships shed only into the spare half', () => {
    const half = Math.floor(WAKE.cap * WAKE.backgroundShare);
    expect(mayShed(half - 1, true)).toBe(true);
    expect(mayShed(half, true)).toBe(false);
    expect(mayShed(half, false)).toBe(true);
    expect(mayShed(WAKE.cap - 1, false)).toBe(true);
    expect(mayShed(WAKE.cap, false)).toBe(false);
  });
});

describe('the cannon blast in magic (R1 leftover)', () => {
  it('is violet with prism sparks for yours, red or green without the prism for theirs, a brass casing for all', () => {
    expect(BLAST_COLOURS).toBe(BLAST_TONES.ours);
    for (const tones of Object.values(BLAST_TONES)) for (const c of Object.values(tones)) expect(onPalette.has(c), c.toString(16)).toBe(true);
    expect(BLAST_TONES.ours.spark).toBe(PRISM[1]);
    const brass = 0xba7b38;
    for (const [kind, own] of [['red', MAGIC_RED], ['green', MAGIC_GREEN]] as const) {
      for (const c of Object.values(BLAST_TONES[kind])) expect([...own, brass], `${kind} ${c.toString(16)}`).toContain(c);
    }
    for (const c of Object.values(BLAST_TONES.ours)) expect([...MAGIC_VIOLET, ...PRISM, brass]).toContain(c);
  });

  it('draws the same pixels in each magic, only the colours change; yours by default', () => {
    for (const heavy of [false, true]) {
      for (let since = 0; since < blastTicks(heavy); since++) {
        const ours = muzzleBlast(since, 0.7, heavy, 11, false);
        expect(muzzleBlast(since, 0.7, heavy, 11, false, 'ours')).toEqual(ours);
        for (const kind of ['red', 'green'] as const) {
          const theirs = muzzleBlast(since, 0.7, heavy, 11, false, kind);
          expect(theirs.map((p) => [p.x, p.y, p.size])).toEqual(ours.map((p) => [p.x, p.y, p.size]));
          for (const p of theirs) expect(Object.values(BLAST_TONES[kind])).toContain(p.colour);
          expect(theirs.some((p) => (PRISM as readonly number[]).includes(p.colour))).toBe(false);
        }
      }
    }
    // Reduce motion still keeps only the first frame, whoever fires.
    expect(muzzleBlast(1, 0, false, 1, true, 'red')).toEqual([]);
  });
});

describe('menus: sigils and the crystal on the bezel', () => {
  it('has four distinct 9x9 job shapes, each a crisp SVG mask', () => {
    const drawn = new Set<string>();
    for (const s of SIGILS) {
      const px = SIGIL_PIXELS[s];
      expect(px).toHaveLength(9);
      for (const row of px) expect(row).toMatch(/^[.#]{9}$/);
      drawn.add(px.join('/'));
      const mask = sigilMask(s);
      expect(mask.startsWith('url("data:image/svg+xml,')).toBe(true);
      expect(decodeURIComponent(mask)).toContain("shape-rendering='crispEdges'");
    }
    expect(drawn.size).toBe(4);
    // A split circle: one full row across the middle.
    expect(SIGIL_PIXELS.mining[4]).toBe('#########');
  });

  it('marks a button with a shape only when its job is one of the four', () => {
    expect(sigilForIcon('undock')).toBe('flight');
    expect(sigilForIcon('attack')).toBe('weapons');
    expect(sigilForIcon('ward')).toBe('wards');
    expect(sigilForIcon('mine')).toBe('mining');
    for (const other of ['credits', 'objective', 'workshop', 'cargo', 'map', null] as const) expect(sigilForIcon(other)).toBeNull();
    const job = (id: string): string | null => {
      const m = content.modules.get(id)!;
      return sigilForModule(m.slotType, Object.entries(m.effects).filter(([, v]) => v !== undefined).map(([k]) => k));
    };
    expect(job('module.weapon.autocannon-mk1')).toBe('weapons');
    expect(job('module.weapon.missile-rack-mk1')).toBe('weapons');
    expect(job('module.mining.laser-mk1')).toBe('mining');
    expect(job('module.defence.shield-booster')).toBe('wards');
    expect(job('module.utility.thruster-tune')).toBe('flight');
    for (const none of ['module.utility.cargo-rack', 'module.utility.survey-scanner', 'module.defence.armour-tile', 'module.utility.boarding-pod', 'module.defence.thermal-sink']) expect(job(none), none).toBeNull();
  });

  it('colours sigils violet, the phosphor tubes in their own colour; the ward and heat meters match the HUD', () => {
    expect(menusCss).toMatch(/\.frame \{\s*--sigil-c: var\(--magic-3\);/);
    expect(monitorCss).toMatch(/#panel\[data-monitor='patched-crt'\] > \.frame,\s*#panel\[data-monitor='surplus-crt'\] > \.frame \{\s*--sigil-c: var\(--mon-bright\);/);
    for (const s of SIGILS) expect(menusCss).toContain(`[data-sigil='${s}'] { --sigil-mask: var(--sigil-${s}); }`);
    expect(menusCss).toMatch(/\.m-shield \{ background: linear-gradient\(var\(--magic-3\) 0 2px, var\(--magic-2\) 2px\); \}/);
    expect(menusCss).not.toContain('#7fb4ff');
    // The crystal's glint turns only with motion allowed and screen effects on.
    expect(monitorCss).toMatch(/@media \(prefers-reduced-motion: no-preference\) \{\s*body:not\(\.reduce-motion\):not\(\.screen-fx-off\) #panel\[data-monitor\] \.mon-gem > b::after \{\s*animation: gem-glint/);
    expect(monitorCss.match(/animation: gem-glint/g)).toHaveLength(1);
  });
});
