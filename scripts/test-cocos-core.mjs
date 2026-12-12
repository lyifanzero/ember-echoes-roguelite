import { existsSync } from 'node:fs';
import { readdir, rm } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const cocosRoot = path.join(root, 'cocos');
const repositoryCompiler = path.join(root, 'node_modules', 'typescript', 'lib', 'tsc.js');
const creatorRoot = process.env.COCOS_CREATOR_ROOT
  ?? (process.platform === 'win32' ? 'D:\\cocos-creator\\Creator\\3.8.8' : '');
const creatorCompiler = creatorRoot ? path.join(
  creatorRoot,
  'resources',
  'app.asar.unpacked',
  'node_modules',
  'typescript',
  'lib',
  'tsc.js',
) : '';
const compiler = existsSync(repositoryCompiler) ? repositoryCompiler : creatorCompiler;
const cocosDeclarations = creatorRoot ? path.join(
  creatorRoot,
  'resources',
  'resources',
  '3d',
  'engine',
  'bin',
  '.declarations',
  'cc.d.ts',
) : '';

if (!compiler || !existsSync(compiler)) {
  throw new Error('TypeScript compiler not found. Run npm install before testing.');
}

async function collectTypeScriptFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...await collectTypeScriptFiles(absolute));
    } else if (entry.name.endsWith('.ts')) {
      files.push(absolute);
    }
  }
  return files;
}

await rm(path.join(cocosRoot, '.test-build'), { recursive: true, force: true });

const compile = spawnSync(process.execPath, [compiler, '-p', 'tsconfig.core.json'], {
  cwd: cocosRoot,
  encoding: 'utf8',
});

if (compile.stdout) process.stdout.write(compile.stdout);
if (compile.stderr) process.stderr.write(compile.stderr);
if (compile.status !== 0) process.exit(compile.status ?? 1);

if (cocosDeclarations && existsSync(cocosDeclarations)) {
  const runtimeFiles = await collectTypeScriptFiles(path.join(cocosRoot, 'assets'));
  const runtimeCheck = spawnSync(process.execPath, [
    compiler,
    '--noEmit',
    '--target', 'ES2020',
    '--module', 'ESNext',
    '--moduleResolution', 'Node',
    '--experimentalDecorators',
    '--useDefineForClassFields', 'false',
    '--skipLibCheck',
    cocosDeclarations,
    ...runtimeFiles,
  ], {
    cwd: cocosRoot,
    encoding: 'utf8',
  });

  if (runtimeCheck.stdout) process.stdout.write(runtimeCheck.stdout);
  if (runtimeCheck.stderr) process.stderr.write(runtimeCheck.stderr);
  if (runtimeCheck.status !== 0) process.exit(runtimeCheck.status ?? 1);
} else {
  console.log('Skipped Cocos runtime type check: Creator declarations unavailable.');
}

for (const testFile of [
  '.test-build/tests/combat-core.test.js',
  '.test-build/tests/audio-settings.test.js',
  '.test-build/tests/charger-scenario.test.js',
  '.test-build/tests/pet-rules.test.js',
  '.test-build/tests/pointer-release.test.js',
  '.test-build/tests/pet-loadout-guidance.test.js',
  '.test-build/tests/boss-scenario.test.js',
  '.test-build/tests/threat-assessment.test.js',
  '.test-build/tests/combat-attention.test.js',
  '.test-build/tests/combat-reward-feedback.test.js',
  '.test-build/tests/damage-feedback.test.js',
  '.test-build/tests/drop-readability.test.js',
  '.test-build/tests/pickup-feedback.test.js',
  '.test-build/tests/enemy-readability.test.js',
  '.test-build/tests/encounter-briefing.test.js',
  '.test-build/tests/stage-entry-briefing.test.js',
  '.test-build/tests/combat-pause.test.js',
  '.test-build/tests/route-effects.test.js',
  '.test-build/tests/route-decision-preview.test.js',
  '.test-build/tests/route-salvage-economy.test.js',
  '.test-build/tests/expedition-crafting-preview.test.js',
  '.test-build/tests/route-scene-readability.test.js',
  '.test-build/tests/skill-progression.test.js',
  '.test-build/tests/route-balance-matrix.test.js',
  '.test-build/tests/equipment-specialization.test.js',
  '.test-build/tests/equipment-visual-readability.test.js',
  '.test-build/tests/expansion-weapon-specialization.test.js',
  '.test-build/tests/equipment-effect-feedback.test.js',
  '.test-build/tests/equipment-cadence.test.js',
  '.test-build/tests/equipment-contribution.test.js',
  '.test-build/tests/home-core.test.js',
  '.test-build/tests/home-editor-undo.test.js',
  '.test-build/tests/home-edit-shortcut.test.js',
  '.test-build/tests/home-placement-preview.test.js',
  '.test-build/tests/home-edit-navigation.test.js',
  '.test-build/tests/home-edit-dirty.test.js',
  '.test-build/tests/home-recipe-tracking.test.js',
  '.test-build/tests/home-room-style.test.js',
  '.test-build/tests/home-multi-pet.test.js',
  '.test-build/tests/home-layout-slots.test.js',
  '.test-build/tests/home-atmosphere.test.js',
  '.test-build/tests/home-arrival-guidance.test.js',
  '.test-build/tests/home-furniture-journey.test.js',
  '.test-build/tests/home-interaction-readability.test.js',
  '.test-build/tests/home-trophy-memory.test.js',
  '.test-build/tests/home-trophy-catalog.test.js',
  '.test-build/tests/home-wall-interaction.test.js',
  '.test-build/tests/home-pet-preference.test.js',
  '.test-build/tests/home-pet-play.test.js',
  '.test-build/tests/home-pet-social.test.js',
  '.test-build/tests/normal-expedition-flow.test.js',
  '.test-build/tests/three-pet-expedition-flow.test.js',
  '.test-build/tests/game-coordinator.test.js',
  '.test-build/tests/replay-diagnostics.test.js',
  '.test-build/tests/run-outcome-feedback.test.js',
  '.test-build/tests/clipboard-adapter.test.js',
  '.test-build/tests/run-session.test.js',
  '.test-build/tests/expansion-core.test.js',
]) {
  const test = spawnSync(process.execPath, [testFile], {
    cwd: cocosRoot,
    encoding: 'utf8',
  });
  if (test.stdout) process.stdout.write(test.stdout);
  if (test.stderr) process.stderr.write(test.stderr);
  if (test.status !== 0) process.exit(test.status ?? 1);
}
