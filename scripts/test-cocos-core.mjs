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
  '.test-build/tests/game-coordinator.test.js',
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
