#!/usr/bin/env node
/**
 * Composes all 5 independently built product apps into one deployable dist/ tree:
 *   dist/                <- apps/laplace (Core User Product)
 *   dist/admin/          <- apps/admin (Operator Portal)
 *   dist/developers/     <- apps/developers (Developer Portal)
 *   dist/chess/          <- apps/chess (Laplace Chess)
 *   dist/arena/          <- apps/arena (Arena & Events)
 *   dist/laplace-ui.manifest.json
 */
import crypto from 'node:crypto';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT = path.join(ROOT, 'dist');

const APPS = [
  { name: 'laplace', mount: '' },
  { name: 'admin', mount: 'admin' },
  { name: 'developers', mount: 'developers' },
  { name: 'chess', mount: 'chess' },
  { name: 'arena', mount: 'arena' },
  { name: 'writer', mount: 'writer' },
];

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dst, entry.name);
    if (entry.isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}

function hashDir(dir) {
  const hash = crypto.createHash('sha256');
  function walk(d) {
    for (const entry of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const full = path.join(d, entry.name);
      if (entry.isDirectory()) walk(full);
      else {
        const rel = path.relative(dir, full).replaceAll('\\', '/');
        hash.update(rel);
        hash.update(fs.readFileSync(full));
      }
    }
  }
  walk(dir);
  return hash.digest('hex');
}

const appHashes = {};
for (const app of APPS) {
  const src = path.join(ROOT, 'apps', app.name, 'dist');
  if (!fs.existsSync(src)) {
    throw new Error(`Missing built output for apps/${app.name} at ${src}. Run npm run build first.`);
  }
  const dest = app.mount ? path.join(OUT, app.mount) : OUT;
  copyDir(src, dest);
  appHashes[app.name] = hashDir(src);
}

let gitSha = 'uncommitted';
try {
  gitSha = execSync('git rev-parse HEAD', { cwd: ROOT, encoding: 'utf8' }).trim();
} catch {
  /* initial uncommitted tree */
}

const manifest = {
  schema: 1,
  product: 'Laplace-UI',
  version: JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version,
  git_sha: gitSha,
  apps: appHashes,
};

fs.writeFileSync(path.join(OUT, 'laplace-ui.manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log(`Composed unified Laplace-UI deploy tree at ${OUT} (${APPS.length} apps).`);
