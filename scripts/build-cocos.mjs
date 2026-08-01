import { access, cp, mkdir, rm } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const project = path.join(root, 'cocos');
const generatedBuild = path.join(project, 'build', 'web-desktop');
const preview = path.join(root, 'dist', 'cocos-preview');
const creator = process.env.COCOS_CREATOR;

if (!creator) {
  console.error('Set COCOS_CREATOR to the Cocos Creator 3.8.8 executable path before building the Cocos preview.');
  process.exit(1);
}

try {
  await access(creator);
} catch {
  console.error(`Cocos Creator 3.8.8 was not found at ${creator}. Set COCOS_CREATOR to the executable path.`);
  process.exit(1);
}

await new Promise((resolve, reject) => {
  const child = spawn(creator, ['--project', project, '--build', 'platform=web-desktop;debug=false'], { stdio: 'inherit', windowsHide: true });
  child.once('error', reject);
  child.once('exit', (code) => code === 0 || code === 36
    ? resolve()
    : reject(new Error(`Cocos Creator exited with code ${code}.`)));
});

await access(path.join(generatedBuild, 'index.html'));
await rm(preview, { recursive: true, force: true });
await mkdir(path.dirname(preview), { recursive: true });
await cp(generatedBuild, preview, { recursive: true });
console.log(`Built Cocos Web preview at ${path.relative(root, preview).replaceAll('\\', '/')}.`);
