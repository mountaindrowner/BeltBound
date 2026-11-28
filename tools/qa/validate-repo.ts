/**
 * npm run validate:repo
 *
 * Verifies the repository contract for the current phase (masterplan §04.5):
 * required paths exist, no case-colliding names, no forbidden tracked paths,
 * required npm scripts are real, and the toolchain pin is consistent.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '../..');
const errors: string[] = [];

/** Paths that must exist at M0. Extend this list as milestones add files. */
const REQUIRED_M0 = [
  'README.md', 'CLAUDE.md', 'CONTRIBUTING.md', 'SECURITY.md', 'CHANGELOG.md', 'THIRD_PARTY_NOTICES.md',
  '.gitignore', '.gitattributes', '.editorconfig', '.nvmrc', 'package.json', 'package-lock.json',
  'index.html', 'tsconfig.json', 'vite.config.ts', 'vitest.config.ts', 'eslint.config.js',
  '.github/workflows/ci.yml', '.github/pull_request_template.md', '.github/ISSUE_TEMPLATE/bug.yml', '.github/ISSUE_TEMPLATE/feature.yml',
  '.claude/rules/domain.md', '.claude/rules/art.md', '.claude/rules/security.md',
  'docs/BELTBORN_MASTERPLAN.md', 'docs/architecture/REPOSITORY_MAP.md', 'docs/architecture/SYSTEM_MAP.md',
  'docs/adr/0001-stack-and-pixel-pipeline.md',
  'docs/production/STATUS.md', 'docs/production/NEXT.md', 'docs/production/DECISIONS.md', 'docs/production/ART_REVIEW.md',
  'art/style/palette.json', 'art/style/design-languages.md', 'art/review/fleet-candidates.png', 'art/review/ship-catalogue.png', 'art/recipes/expected-hashes.json', 'art/provenance/m0-local-generation.json', 'art/review/m0-candidates.png',
  'src/app/main.ts', 'src/domain/commands.ts', 'src/application/game.ts', 'tools/art/compile.ts', 'tools/content/validate.ts',
  'content/systems.json', 'src/domain/world.ts', 'src/application/navigation.ts', 'src/ui/map-draw.ts', 'tests/integration/world.test.ts', 'tests/fixtures/save-v5-fleet-in-flight.json',
  'tests/integration/hangar.test.ts', 'tests/fixtures/save-v4-docked-damaged.json',
  'src/domain/boarding.ts', 'tests/integration/boarding.test.ts', 'tests/fixtures/save-v6-shale-with-pirate.json',
  'content/factions.json', 'src/domain/reputation.ts', 'tests/integration/reputation.test.ts',
  'src/domain/scanner.ts', 'tests/integration/scanner.test.ts', 'tests/fixtures/save-v8-trusted-with-contracts.json',
  'tools/balance/agents.ts', 'tools/balance/run.ts', 'docs/balance/FINDINGS.md', 'docs/testing/evidence/performance.md',
  'content/missions.json', 'content/supplies.json', 'src/domain/missions.ts', 'tests/integration/missions.test.ts', 'tests/fixtures/save-v11-colony-before-campaign.json',
  'src/domain/colony-flow.ts', 'tests/integration/chapter2.test.ts', 'tests/integration/colony-advice.test.ts', 'tests/unit/touch-controls.test.ts',
  'src/domain/trade.ts', 'src/domain/encounters.ts', 'tests/integration/drift.test.ts', 'tests/integration/chapter3.test.ts', 'tests/integration/chapter3-trade.test.ts', 'tests/integration/chapter3-encounters.test.ts', 'tests/fixtures/save-v12-shale-raider-after-trading.json',
  'content/audio.json', 'src/audio/routing.ts', 'src/platform/audio/web-audio-engine.ts', 'tests/unit/audio.test.ts',
  'content/languages.json', 'src/domain/language.ts', 'tests/integration/language.test.ts', 'tests/fixtures/save-v10-docked-in-cinder.json',
  'src/domain/hazards.ts', 'tests/integration/cinder.test.ts', 'art/recipes/stations/foundry-exchange.json', 'art/recipes/backgrounds/cinder-ember-ring.json',
  'content/fleet.json', 'src/domain/fleet.ts', 'tests/integration/fleet.test.ts', 'tests/fixtures/save-v9-fleet-and-colony.json',
  'content/contracts.json', 'src/domain/contracts.ts', 'tests/integration/contracts.test.ts', 'tests/fixtures/save-v7-mid-boarding.json',
  'content/enemies.json', 'src/domain/combat.ts', 'tests/integration/combat.test.ts', 'tests/fixtures/save-v3-drones-out.json',
  'content/drones.json', 'src/domain/drones.ts', 'src/domain/offline.ts', 'tests/integration/drones.test.ts', 'tests/integration/migrations.test.ts', 'tests/fixtures/save-v2-colony-mid-batch.json',
  'content/buildings.json', 'content/recipes.json', 'src/domain/colony.ts', 'tests/integration/colony.test.ts', 'tests/fixtures/save-v1-after-first-loop.json',
  'content/resources.json', 'content/modules.json', 'content/sectors.json', 'content/new-game.json',
  'tests/unit/simulation.test.ts', 'tests/integration/first-loop.test.ts', 'tests/integration/saves.test.ts',
  'content/tutorial.json', 'src/domain/tutorial.ts', 'src/application/coach.ts', 'src/ui/coach.ts', 'src/ui/coach.css', 'tests/integration/tutorial.test.ts', 'tests/fixtures/save-v13-chapter1-done-at-the-rock.json', 'tests/fixtures/save-v13-onboarding-docked-before-selling.json',
];

const REQUIRED_SCRIPTS = ['dev', 'build', 'preview', 'typecheck', 'lint', 'test', 'validate:repo', 'validate:content', 'art:compile', 'art:review', 'test:e2e', 'check'];

const FORBIDDEN_TRACKED = [
  /^node_modules\//, /^dist\//, /^public\/assets\//, /^artifacts\//, /^coverage\//,
  /(^|\/)\.env($|\.(?!example$))/, /\.(pem|key|p12|pfx|jks|keystore|mobileprovision)$/i,
  /^CLAUDE\.local\.md$/, /^\.claude\/settings\.local\.json$/,
  /\.(apk|aab|ipa)$/i,
];

for (const path of REQUIRED_M0) {
  if (!existsSync(join(ROOT, path))) errors.push(`missing required path: ${path}`);
}

let files: string[] = [];
try {
  files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { cwd: ROOT, encoding: 'utf8' }).split('\n').filter(Boolean);
} catch {
  errors.push('could not list files with git; run inside the repository checkout');
}

const seen = new Map<string, string>();
for (const file of files) {
  const lower = file.toLowerCase();
  const other = seen.get(lower);
  if (other !== undefined && other !== file) errors.push(`case-colliding paths: ${other} / ${file}`);
  seen.set(lower, file);
  if (FORBIDDEN_TRACKED.some((re) => re.test(file))) errors.push(`forbidden path is tracked or unignored: ${file}`);
  if (/\s/.test(file)) errors.push(`path contains whitespace: ${file}`);
  if (/^(art|content|public|src|tools|tests)\//.test(file) && file !== lower) errors.push(`source/asset path must be lowercase: ${file}`);
}

if (existsSync(join(ROOT, 'package.json'))) {
  const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')) as { scripts?: Record<string, string>; engines?: { node?: string }; dependencies?: Record<string, string>; devDependencies?: Record<string, string> };
  for (const name of REQUIRED_SCRIPTS) {
    const script = pkg.scripts?.[name];
    if (!script) errors.push(`package.json is missing script "${name}"`);
    else if (/\|\|\s*true|echo\s+["']?pass/i.test(script)) errors.push(`script "${name}" suppresses failures or fakes a pass`);
  }
  for (const [name, range] of Object.entries({ ...pkg.dependencies, ...pkg.devDependencies })) {
    if (/^[\^~*]|x$|latest/.test(range) && !name.startsWith('@types/')) errors.push(`dependency ${name} is not pinned exactly (${range})`);
  }
  for (const [name, script] of Object.entries(pkg.scripts ?? {})) {
    if (/^(pre|post)?install$/.test(name)) errors.push(`install lifecycle script "${name}" is not allowed (${script})`);
  }
  const nvmrc = existsSync(join(ROOT, '.nvmrc')) ? readFileSync(join(ROOT, '.nvmrc'), 'utf8').trim() : '';
  if (!/^\d+\.\d+\.\d+$/.test(nvmrc)) errors.push('.nvmrc must pin an exact Node version');
  else if (pkg.engines?.node && !pkg.engines.node.includes(`<${Number(nvmrc.split('.')[0]) + 1}`)) errors.push('.nvmrc major does not match package.json engines');
}

if (existsSync(join(ROOT, '.github/workflows/ci.yml'))) {
  const ci = readFileSync(join(ROOT, '.github/workflows/ci.yml'), 'utf8');
  for (const m of ci.matchAll(/uses:\s*(\S+)/g)) {
    if (!/@[0-9a-f]{40}$/.test(m[1]!)) errors.push(`CI action is not pinned to a full commit SHA: ${m[1]}`);
  }
  if (/pull_request_target/.test(ci)) errors.push('CI must not use pull_request_target');
}

if (errors.length > 0) {
  console.error(`validate:repo failed:\n  ${errors.join('\n  ')}`);
  process.exit(1);
}
console.log(`validate:repo ok — ${REQUIRED_M0.length} required paths, ${files.length} files checked`);
