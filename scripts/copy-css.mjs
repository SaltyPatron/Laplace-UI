#!/usr/bin/env node
/** Copies co-located .module.css files from src/ into dist/ after tsc -b. */
import fs from 'node:fs';
import path from 'node:path';

const pkgDir = process.cwd();
const srcDir = path.join(pkgDir, 'src');
const distDir = path.join(pkgDir, 'dist');

function copyTree(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) copyTree(full);
    else if (entry.name.endsWith('.css')) {
      const rel = path.relative(srcDir, full);
      const dest = path.join(distDir, rel);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.copyFileSync(full, dest);
    }
  }
}

if (fs.existsSync(srcDir)) copyTree(srcDir);
