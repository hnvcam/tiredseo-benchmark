/**
 * Run the scriptable tools and write one result file per tool.
 *
 *   npm run collect
 *   npm run collect -- --only seobility
 *
 * Output: yaml/results/<tool>.yaml — the same shape a human fills in by hand
 * (yaml/TEMPLATE.yaml). The script does the reading and the matching; a human
 * does it by eye. Same file, same scorer.
 *
 * Per-page raw output is cached in .cache/ so a tool that runs out of free
 * checks mid-run can resume tomorrow instead of starting over. Seobility allows
 * 3 checks/day/IP and the fixture is 12 pages, so it takes 4 days. Recording
 * "found nothing" for the pages it never saw would be a lie, so it does not.
 */

import fs from 'node:fs';
import path from 'node:path';
import { ROOT, answerKey, toolRegistry, writeYaml, matchable, launchChrome, newContext, describeBrowser } from './lib.mjs';
import { seositecheckup } from './tools/seositecheckup.mjs';
import { seobility } from './tools/seobility.mjs';
import { pagespeed } from './tools/pagespeed.mjs';
import { w3c } from './tools/w3c.mjs';

const ADAPTERS = { seositecheckup, seobility, pagespeed, w3c };
const CACHE = path.join(ROOT, '.cache');

const args = process.argv.slice(2);
const flag = (n) => {
  const i = args.indexOf(`--${n}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : null;
};
const ONLY = flag('only');

const key = answerKey();
const registry = toolRegistry();
const BASE = flag('base-url') ?? key.fixture.origin;
const OUT_OF_SCOPE = new RegExp(key.out_of_scope_on_control, 'i');

if (/localhost|127\.0\.0\.1/.test(BASE)) {
  console.error(`\nFATAL: ${BASE} is local. These tools fetch the page from THEIR servers and cannot reach your machine.`);
  console.error('Every page would come back unreachable, which reads in the table as "found no issues".\n');
  process.exit(1);
}

const selected = ONLY ? [ONLY] : registry.auto.map((t) => t.id);
for (const id of selected) {
  if (!ADAPTERS[id]) {
    console.error(`\nFATAL: no adapter for "${id}". Known: ${Object.keys(ADAPTERS).join(', ')}\n`);
    process.exit(1);
  }
}

const cachePath = (tool, page) => path.join(CACHE, tool, `${page}.json`);
const readCache = (tool, page) => {
  const p = cachePath(tool, page);
  if (!fs.existsSync(p)) return null;
  const r = JSON.parse(fs.readFileSync(p, 'utf8'));
  // Only successes are durable. A failure is retried, never cached as a result.
  return r.ok && r.url?.startsWith(BASE) ? r : null;
};
const writeCacheEntry = (tool, page, r) => {
  fs.mkdirSync(path.dirname(cachePath(tool, page)), { recursive: true });
  fs.writeFileSync(cachePath(tool, page), JSON.stringify(r, null, 2));
};
const spentToday = (tool) => {
  const dir = path.join(CACHE, tool);
  if (!fs.existsSync(dir)) return 0;
  const today = new Date().toISOString().slice(0, 10);
  return fs.readdirSync(dir).filter((f) => {
    try {
      const r = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
      return r.ok && r.fetched_at.slice(0, 10) === today;
    } catch {
      return false;
    }
  }).length;
};

console.log(`\nfixture: ${BASE}`);
console.log(`browser: ${describeBrowser()}`);
console.log(`tools:   ${selected.join(', ')}\n`);

const browser = await launchChrome();

for (const id of selected) {
  const adapter = ADAPTERS[id];
  const budget = registry.auto.find((t) => t.id === id)?.daily_budget ?? null;
  let spent = budget === null ? 0 : spentToday(id);
  const pages = new Map();

  console.log(`-- ${id}${budget !== null ? `  (${budget}/day, ${spent} spent today)` : ''}`);

  for (const page of key.fixture.pages) {
    const target = `${BASE}/${page}`;

    const cached = readCache(id, page);
    if (cached) {
      pages.set(page, cached);
      console.log(`   ${page.padEnd(30)} cached (${cached.issues.length} issues)`);
      continue;
    }
    if (budget !== null && spent >= budget) {
      console.log(`   ${page.padEnd(30)} skipped — daily budget spent, resume tomorrow`);
      continue;
    }

    let r;
    if (adapter.kind === 'browser') {
      const ctx = await newContext(browser);
      const p = await ctx.newPage();
      r = await adapter.run(target, p);
      await ctx.close();
    } else {
      r = await adapter.run(target, null);
    }

    if (r.ok) {
      spent += 1;
      pages.set(page, r);
      writeCacheEntry(id, page, r);
      console.log(`   ${page.padEnd(30)} ok — ${r.issues.length} issues`);
    } else {
      console.log(`   ${page.padEnd(30)} ${r.blocked.reason} — ${r.blocked.detail.slice(0, 60)}`);
      if (r.blocked.reason === 'rate_limited') break;
    }
  }

  // ── score it: same 14 bugs, same patterns, as a human uses by eye ──
  const bugs = {};
  for (const issue of key.issues) {
    const page = pages.get(issue.page);
    const patterns = issue.match.map((m) => new RegExp(m, 'i'));
    // Match on what the tool SAID, not on the url it echoed back — the fixture
    // filenames contain the bug names. See matchable() in lib.mjs.
    const hit = page?.issues.find((i) => patterns.some((re) => re.test(matchable(i.raw))));
    bugs[issue.key] = { caught: Boolean(hit), quote: hit ? hit.raw.slice(0, 300) : null };
  }

  const control = pages.get(key.fixture.control_page);
  const falsePositives = (control?.issues ?? [])
    .filter((i) => !OUT_OF_SCOPE.test(i.raw))
    .map((i) => i.raw.slice(0, 200));

  writeYaml(path.join(ROOT, 'yaml', 'results', `${id}.yaml`), {
    tool: id,
    collection: 'auto',
    scanned_on: new Date().toISOString().slice(0, 10),
    pages_scanned: pages.size,
    bugs,
    false_positives: falsePositives,
    notes: pages.size < key.fixture.pages.length
      ? `Only ${pages.size}/${key.fixture.pages.length} pages — free-tier daily limit. Re-run to resume.`
      : null,
  });

  const caught = Object.values(bugs).filter((b) => b.caught).length;
  console.log(`   -> yaml/results/${id}.yaml  (${caught}/14 bugs, ${falsePositives.length} false positives)\n`);
}

await browser.close();
console.log('Next: npm run validate && npm run compose\n');
