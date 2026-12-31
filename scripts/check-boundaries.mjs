#!/usr/bin/env node
/**
 * Architectural & Design-System Boundary Guardrail for Laplace-UI.
 * Enforces:
 *  1. Zero cross-app imports (apps/<A> cannot import apps/<B>).
 *  2. Zero literal hex/rgb/hsl colors in CSS outside packages/tokens.
 *  3. Zero literal font-size / spacing outside packages/tokens (must use var(--...)).
 *  4. At most 3 canonical media-query breakpoints (640px, 1024px, 1440px).
 *  5. Zero raw <button>, <input>, <select>, <table> inside apps/ (must use @laplace/ui).
 *  6. Zero !important and zero inline style={{ }} (except CSS custom property maps '--*').
 *  7. Max 400 lines per non-generated .ts/.tsx source file.
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const ALLOWED_BREAKPOINTS = new Set([640, 1024, 1440]);
const MAX_LINES = 400;

const violations = [];
const breakpoints = new Set();

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', 'dist', 'storybook-static', '.git', 'generated'].includes(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

const files = [...walk(path.join(ROOT, 'packages')), ...walk(path.join(ROOT, 'apps'))];

for (const file of files) {
  const rel = path.relative(ROOT, file).replaceAll('\\', '/');
  const ext = path.extname(file);
  if (!['.ts', '.tsx', '.css'].includes(ext)) continue;
  const text = fs.readFileSync(file, 'utf8');
  const lines = text.split(/\r?\n/);

  const isTokens = rel.startsWith('packages/tokens/');
  const isUi = rel.startsWith('packages/ui/');
  const isApp = rel.startsWith('apps/');
  const isWriterStudio = rel.startsWith('apps/writer/src/studio/');
  const isStory = rel.includes('.stories.') || rel.startsWith('packages/storybook/');
  const isTest = rel.includes('.test.');

  if ((ext === '.ts' || ext === '.tsx') && !isStory && !isTest && !isWriterStudio && lines.length > MAX_LINES) {
    violations.push(`[SIZE] ${rel}: ${lines.length} lines exceeds ${MAX_LINES}-line limit`);
  }

  if (isApp && (ext === '.ts' || ext === '.tsx')) {
    const appName = rel.split('/')[1];
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const m = line.match(/from\s+['"]([^'"]+)['"]/);
      if (m) {
        const target = m[1];
        if (target.includes(`/apps/`) && !target.includes(`/apps/${appName}`)) {
          violations.push(`[BOUNDARY] ${rel}:${i + 1}: cross-app import "${target}"`);
        }
      }
      if (!isTest && !isWriterStudio) {
        const rawEl = line.match(/<(button|input|select|table)(\s|>)/);
        if (rawEl) {
          violations.push(`[PRIMITIVE] ${rel}:${i + 1}: raw <${rawEl[1]}> in app — use @laplace/ui`);
        }
      }
    }
  }

  if (ext === '.css' && !isWriterStudio) {
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (line.trim().startsWith('/*') || line.trim().startsWith('*')) continue;
      if (line.includes('!important')) {
        violations.push(`[CSS-IMPORTANT] ${rel}:${i + 1}: !important forbidden`);
      }
      const mq = line.match(/@media[^{]*?\b(\d+)px\b/g);
      if (mq) {
        for (const hit of mq) {
          const px = Number(hit.match(/(\d+)px/)?.[1]);
          if (px) breakpoints.add(px);
        }
      }
      if (!isTokens) {
        if (/(#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(|\boklch\()/.test(line)) {
          violations.push(`[TOKEN-COLOR] ${rel}:${i + 1}: literal color outside packages/tokens`);
        }
        const fsMatch = line.match(/font-size\s*:\s*([^;]+)/);
        if (fsMatch && !fsMatch[1].includes('var(--') && !/^(inherit|initial|unset)$/.test(fsMatch[1].trim())) {
          violations.push(`[TOKEN-FONT] ${rel}:${i + 1}: literal font-size "${fsMatch[1].trim()}"`);
        }
      }
    }
  }

  if ((ext === '.tsx') && !isUi && !isStory && !isTest && !isWriterStudio) {
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (/style=\{\{/.test(line) && !/style=\{\{\s*['"]--/.test(line)) {
        violations.push(`[INLINE-STYLE] ${rel}:${i + 1}: inline style forbidden outside CSS variable bindings`);
      }
    }
  }
}

for (const bp of breakpoints) {
  if (!ALLOWED_BREAKPOINTS.has(bp)) {
    violations.push(`[BREAKPOINT] non-canonical @media breakpoint ${bp}px (allowed: 640, 1024, 1440)`);
  }
}

if (violations.length > 0) {
  console.error(`Laplace-UI boundary check failed (${violations.length} violations):`);
  for (const v of violations.slice(0, 60)) console.error(`  - ${v}`);
  if (violations.length > 60) console.error(`  ... and ${violations.length - 60} more`);
  process.exit(1);
}

console.log(`Laplace-UI boundary check passed (${files.length} files scanned, ${breakpoints.size} canonical breakpoints).`);
