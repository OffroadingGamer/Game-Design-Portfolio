// Fails the build if the JS loaded up front (before the lazy 3D chunk) exceeds the budget.
import { readFileSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const BUDGET_KB = 200;
const html = readFileSync('dist/index.html', 'utf-8');
const entries = [...html.matchAll(/<script[^>]+type="module"[^>]+src="([^"]+)"/g), ...html.matchAll(/<link[^>]+rel="modulepreload"[^>]+href="([^"]+)"/g)]
  .map((m) => m[1].replace(/^\/Game-Design-Portfolio\//, ''));
let total = 0;
for (const f of new Set(entries)) {
  const gz = gzipSync(readFileSync(`dist/${f}`)).length;
  total += gz;
  console.log(`  initial ${f}: ${(gz / 1024).toFixed(1)} KB gz`);
}
const htmlKb = statSync('dist/index.html').size / 1024;
console.log(`  index.html: ${htmlKb.toFixed(1)} KB`);
console.log(`Initial JS: ${(total / 1024).toFixed(1)} KB gz (budget ${BUDGET_KB} KB)`);
if (total / 1024 > BUDGET_KB) {
  console.error('Bundle budget exceeded.');
  process.exit(1);
}
