/**
 * Check every result file before it reaches the table.
 *
 *   npm run validate
 */

import fs from 'node:fs';
import path from 'node:path';
import { ROOT, answerKey, toolRegistry, readYaml } from './lib.mjs';

const key = answerKey();
const registry = toolRegistry();
const RESULTS = path.join(ROOT, 'yaml', 'results');

const knownTools = new Set([...registry.auto, ...registry.manual].map((t) => t.id));
const bugKeys = key.issues.map((i) => i.key);

const errors = [];
const warnings = [];

const files = fs.existsSync(RESULTS) ? fs.readdirSync(RESULTS).filter((f) => f.endsWith('.yaml')) : [];
if (!files.length) {
  console.error('\nNo result files in yaml/results/. Run `npm run collect`, or fill in a copy of yaml/TEMPLATE.yaml.\n');
  process.exit(1);
}

for (const file of files) {
  const id = file.replace(/\.yaml$/, '');
  let r;
  try {
    r = readYaml(path.join(RESULTS, file));
  } catch (e) {
    errors.push(`${file} — not valid YAML: ${String(e).split('\n')[0]}`);
    continue;
  }

  if (!knownTools.has(id)) errors.push(`${file} — "${id}" is not a tool in tools.yaml.`);
  if (r.tool !== id) errors.push(`${file} — declares tool "${r.tool}" but the filename says "${id}".`);

  const bugs = r.bugs ?? {};
  for (const k of bugKeys) {
    if (!(k in bugs)) {
      errors.push(`${file} — missing bug "${k}". All 14 must be present, or the tool is silently credited with a pass.`);
      continue;
    }
    const b = bugs[k];
    if (typeof b?.caught !== 'boolean') {
      errors.push(`${file} — bug "${k}": caught must be true or false.`);
    }
    if (b?.caught && !b.quote) {
      errors.push(`${file} — bug "${k}" is marked caught with no quote. The quote is the evidence; without it this is an opinion.`);
    }
    if (b?.caught && /^<.*>$/.test(String(b.quote))) {
      errors.push(`${file} — bug "${k}" still has the template placeholder as its quote.`);
    }
  }
  for (const k of Object.keys(bugs)) {
    if (!bugKeys.includes(k)) errors.push(`${file} — "${k}" is not one of the 14 bugs (see ANSWER-KEY.md).`);
  }

  const fps = r.false_positives ?? [];
  if (!Array.isArray(fps)) {
    errors.push(`${file} — false_positives must be a list (use [] if the tool flagged nothing on the clean page).`);
  } else if (fps.some((f) => /^<.*>$/.test(String(f)))) {
    errors.push(`${file} — false_positives still contains the template placeholder. Use [] if there were none.`);
  }

  const n = r.pages_scanned;
  if (typeof n !== 'number' || n < 0 || n > key.fixture.pages.length) {
    errors.push(`${file} — pages_scanned must be a number 0-${key.fixture.pages.length}.`);
  } else if (n < key.fixture.pages.length) {
    warnings.push(`${file} — only ${n}/${key.fixture.pages.length} pages. Will be marked partial: its recall is a floor, not a score.`);
  }

}

console.log(`\nchecked ${files.length} tool file(s)\n`);
for (const w of warnings) console.log(`  WARN   ${w}`);
for (const e of errors) console.log(`  ERROR  ${e}`);
console.log('');

if (errors.length) {
  console.error(`FAILED — ${errors.length} error(s).\n`);
  process.exit(1);
}
console.log('ok\n');
