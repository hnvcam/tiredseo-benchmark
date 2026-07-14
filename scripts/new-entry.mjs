/**
 * Start a hand-collected result file.
 *
 *   npm run new-entry -- --tool woorank
 *
 * Copies yaml/TEMPLATE.yaml to yaml/results/<tool>.yaml. Refuses to overwrite.
 */

import fs from 'node:fs';
import path from 'node:path';
import { ROOT, toolRegistry } from './lib.mjs';

const args = process.argv.slice(2);
const i = args.indexOf('--tool');
const tool = i >= 0 ? args[i + 1] : null;

const manual = toolRegistry().manual.map((t) => t.id);
if (!tool || !manual.includes(tool)) {
  console.error(`\nusage: npm run new-entry -- --tool <id>`);
  console.error(`  hand-collected tools: ${manual.join(', ')}`);
  console.error(`  (the rest are scripted: npm run collect)\n`);
  process.exit(1);
}

const out = path.join(ROOT, 'yaml', 'results', `${tool}.yaml`);
if (fs.existsSync(out)) {
  console.error(`\n${path.relative(ROOT, out)} already exists — not overwriting it.\n`);
  process.exit(1);
}

const body = fs
  .readFileSync(path.join(ROOT, 'yaml', 'TEMPLATE.yaml'), 'utf8')
  .replace('tool: <tool-id>', `tool: ${tool}`)
  .replace('scanned_on: <YYYY-MM-DD>', `scanned_on: ${new Date().toISOString().slice(0, 10)}`);

fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, body);

console.log(`\ncreated yaml/results/${tool}.yaml`);
console.log(`now follow guides/${tool}.md, then: npm run validate && npm run compose\n`);
