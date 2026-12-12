import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const scriptsRoot = path.join(root, 'cocos', 'assets', 'scripts');
const assetsRoot = path.join(root, 'cocos', 'assets');
const violations = [];

async function collectFiles(directory, predicate) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...await collectFiles(absolute, predicate));
    } else if (predicate(absolute)) {
      files.push(absolute);
    }
  }
  return files;
}

function relative(file) {
  return path.relative(root, file).replaceAll('\\', '/');
}

const pureDirectories = ['core', 'content', 'application']
  .map((name) => path.join(scriptsRoot, name));

for (const directory of pureDirectories) {
  try {
    const files = await collectFiles(directory, (file) => file.endsWith('.ts'));
    for (const file of files) {
      const source = await readFile(file, 'utf8');
      if (/from\s+['"]cc['"]|require\s*\(\s*['"]cc['"]\s*\)/.test(source)) {
        violations.push(`${relative(file)} imports the Cocos runtime from a pure TypeScript layer.`);
      }
      if (/\bMath\.random\s*\(|\bDate\.now\s*\(/.test(source)) {
        violations.push(`${relative(file)} uses non-deterministic global time or randomness.`);
      }
    }
  } catch (error) {
    if (error?.code !== 'ENOENT') throw error;
  }
}

async function readScript(relativePath) {
  return readFile(path.join(scriptsRoot, ...relativePath.split('/')), 'utf8');
}

try {
  const uiRouter = await readScript('presentation/UiRouter.ts');
  const lineCount = uiRouter.split(/\r?\n/).length;
  if (lineCount > 250) {
    violations.push(`cocos/assets/scripts/presentation/UiRouter.ts has ${lineCount} lines and is regressing toward a presentation god class.`);
  }
  if (/\bEventKeyboard\b|\bEventTouch\b|\bEventMouse\b|\binput\s*,|\binput\.|\bInput\.EventType\b/.test(uiRouter)) {
    violations.push('cocos/assets/scripts/presentation/UiRouter.ts directly handles Cocos input; input state belongs in input/InputAdapter.ts.');
  }
  if (/\bGraphics\b/.test(uiRouter)) {
    violations.push('cocos/assets/scripts/presentation/UiRouter.ts directly references Graphics; drawing belongs in presentation/view renderers.');
  }
} catch (error) {
  if (error?.code !== 'ENOENT') throw error;
}

try {
  const inputAdapter = await readScript('input/InputAdapter.ts');
  if (/type\s*:\s*['"]run\.(?:skip-stage|restart-stage)['"]/.test(inputAdapter)) {
    violations.push('cocos/assets/scripts/input/InputAdapter.ts exposes test-only stage skip/restart commands to normal player input.');
  }
} catch (error) {
  if (error?.code !== 'ENOENT') throw error;
}

try {
  const commands = await readScript('core/contracts/commands.ts');
  if (/type\s*:\s*['"]equipment\.(?:merge|replace|abandon|specialize|overclock)['"]/.test(commands)) {
    violations.push('core/contracts/commands.ts exposes direct equipment mutation outside the reward transaction.');
  }
} catch (error) {
  if (error?.code !== 'ENOENT') throw error;
}

try {
  const runtimeFiles = await collectFiles(path.join(scriptsRoot, 'runtime'), (file) => file.endsWith('.ts'));
  for (const file of runtimeFiles) {
    const source = await readFile(file, 'utf8');
    if (/\bGraphics\b|\.circle\s*\(|\.rect\s*\(|\.lineTo\s*\(|\.moveTo\s*\(|\.stroke\s*\(|\.fill\s*\(/.test(source)) {
      violations.push(`${relative(file)} contains concrete Graphics drawing; runtime must only assemble adapters and lifecycle.`);
    }
  }
} catch (error) {
  if (error?.code !== 'ENOENT') throw error;
}

try {
  const systemsDirectory = path.join(scriptsRoot, 'core', 'combat', 'systems');
  const simulationFile = path.join(scriptsRoot, 'core', 'CombatSimulation.ts');
  const applicationFiles = await collectFiles(path.join(scriptsRoot, 'application'), (file) => file.endsWith('.ts'));
  const systemFiles = await collectFiles(systemsDirectory, (file) => file.endsWith('.ts'));
  const simulationSource = await readFile(simulationFile, 'utf8');
  const applicationSources = await Promise.all(applicationFiles.map((file) => readFile(file, 'utf8')));
  if (!applicationSources.some((source) => /\bCombatSimulation\b/.test(source))) {
    violations.push('core/CombatSimulation.ts is not referenced by the application layer; combat systems would be isolated from the composition root.');
  }
  for (const file of systemFiles) {
    const source = await readFile(file, 'utf8');
    if (/@experimental\b/.test(source)) continue;
    const className = path.basename(file, '.ts');
    if (!new RegExp(`\\b${className}\\b`).test(simulationSource)) {
      violations.push(`${relative(file)} is not composed by core/CombatSimulation.ts and must be referenced there or marked @experimental.`);
    }
  }
} catch (error) {
  if (error?.code !== 'ENOENT') throw error;
}

const metaFiles = await collectFiles(assetsRoot, (file) => file.endsWith('.meta'));
const uuidOwners = new Map();
for (const file of metaFiles) {
  let metadata;
  try {
    metadata = JSON.parse(await readFile(file, 'utf8'));
  } catch {
    violations.push(`${relative(file)} is not valid JSON.`);
    continue;
  }
  if (!metadata.uuid) continue;
  const existing = uuidOwners.get(metadata.uuid);
  if (existing) {
    violations.push(`duplicate Cocos UUID ${metadata.uuid}: ${relative(existing)} and ${relative(file)}.`);
  } else {
    uuidOwners.set(metadata.uuid, file);
  }
}

try {
  await readFile(path.join(root, 'cocos', 'settings', 'v2', 'packages', 'cocos-service.json'));
  violations.push('cocos/settings/v2/packages/cocos-service.json is local generated service state and must not be committed.');
} catch (error) {
  if (error?.code !== 'ENOENT') throw error;
}

if (violations.length > 0) {
  console.error('Cocos architecture guard failed:');
  for (const violation of violations) console.error(`- ${violation}`);
  process.exit(1);
}

console.log(`Cocos architecture guard passed: ${metaFiles.length} unique asset UUIDs and pure deterministic core layers.`);
