/**
 * Shared plumbing: paths, YAML read/write, the result shape, and the browser.
 *
 * ── The browser section is the important part of this file ──
 *
 * Every browser-driven tool here runs in REAL Google Chrome, headed, sending its
 * own real user-agent. That is not a detail, it is what makes the exclusion list
 * trustworthy, and this benchmark got it wrong once already:
 *
 *   `chromium.launch({ headless: true })` does NOT give you Chrome. Playwright
 *   substitutes `chromium_headless_shell`, a stripped build that announces
 *   itself as `HeadlessChrome` with `navigator.plugins.length === 0`. An earlier
 *   version of this harness did that, then papered over it by overriding the
 *   user-agent with a hand-written "Chrome/149" string — fingerprint spoofing,
 *   and useless spoofing at that, since everything except the UA still said
 *   headless shell. Six tools were recorded as "bot wall" / "CAPTCHA" / 403 and
 *   dropped from the comparison on the strength of a probe run by an obvious
 *   robot telling an obvious lie. That is not evidence a tool refuses ordinary
 *   users. It is evidence that a bot wall works.
 *
 * So: real Chrome, real UA, visible window. And the line we do not cross —
 * `navigator.webdriver` stays `true`. No stealth flags, no CAPTCHA solving, no
 * IP rotation. Being an ordinary browser is fair; HIDING that a robot is at the
 * keyboard is evasion, and a tool that refuses honest automation is entitled to.
 * It goes in the manual list and a human runs it, in the open.
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import YAML from 'yaml';
import { chromium } from 'playwright';

export const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
export const YAML_DIR = path.join(ROOT, 'yaml');
/** Debug artifacts (adapter failure screenshots). Not published — .cache is gitignored. */
export const SHOT_DIR = path.join(ROOT, '.cache', 'screenshots');

export const readYaml = (p) => YAML.parse(fs.readFileSync(p, 'utf8'));
export const writeYaml = (p, data) => {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, YAML.stringify(data, { lineWidth: 100 }));
};

export const answerKey = () => readYaml(path.join(YAML_DIR, 'answer-key.yaml'));
export const toolRegistry = () => readYaml(path.join(YAML_DIR, 'tools.yaml'));

/**
 * Strip URLs and HTML out of a tool's text before matching the answer key
 * against it.
 *
 * THIS IS NOT COSMETIC. The fixture's filenames contain the names of the bugs
 * they carry — `page-duplicate-title-a.html`, `page-broken-links.html` — and
 * tools quote the URL back at you inside unrelated findings. SEO Site Checkup's
 * "URL Canonicalization Test" prints the full URL twice, so a raw match credited
 * it with catching `duplicate-title` and `broken-internal-link` on the strength
 * of the filename alone. It had reported neither.
 *
 * Every free point that buys goes to a COMPETITOR, so the error does not flatter
 * us — but a number that is wrong in our disfavour is still a number that is
 * wrong, and anyone who checked would find it.
 *
 * So: match on what the tool SAID, never on the address of the page it said it
 * about.
 */
export function matchable(raw) {
  return String(raw ?? '')
    .replace(/https?:\/\/\S+/gi, ' ')      // absolute urls
    .replace(/<[^>]+>/g, ' ')              // html tags (and any href inside them)
    .replace(/\b[\w-]+\.html?\b/gi, ' ')   // bare filenames: page-broken-links.html
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * A tool ran and produced a report.
 *
 * `score: null` means "this tool has no score, or none was shown" — never 0.
 * A zero that reads as a real score is the one failure this whole repo is built
 * to prevent: in a competitor's column it is a lie, and it flatters us.
 */
export const ok = (tool, url, { score = null, issues = [], checkCount = null, startedAt }) => ({
  tool,
  url,
  collection: 'auto',
  ok: true,
  score,
  check_count: checkCount,
  issues,
  duration_ms: Date.now() - startedAt,
  fetched_at: new Date().toISOString(),
});

/**
 * A tool did NOT produce a report. This is a first-class outcome, not an error
 * to swallow: "rate limited" and "found no issues" look identical in a table
 * unless you record the difference, and one of them is a lie.
 *
 * reason ∈ captcha | bot_wall | login_wall | rate_limited | http_error |
 *          timeout | extraction_failed
 */
export const blocked = (tool, url, reason, detail, startedAt) => ({
  tool,
  url,
  collection: 'auto',
  ok: false,
  score: null,
  check_count: null,
  issues: [],
  blocked: { reason, detail },
  duration_ms: Date.now() - startedAt,
  fetched_at: new Date().toISOString(),
});

// ── browser ────────────────────────────────────────────────────────────────

/** Playwright's bundled "Chrome for Testing" builds — real Chrome, and NOT the
 *  `chromium_headless_shell-*` directories (different prefix, so the filter
 *  cannot pick one up by accident). Newest first. */
function bundledChrome() {
  const base =
    process.platform === 'win32'
      ? path.join(process.env.LOCALAPPDATA ?? path.join(os.homedir(), 'AppData', 'Local'), 'ms-playwright')
      : process.platform === 'darwin'
        ? path.join(os.homedir(), 'Library', 'Caches', 'ms-playwright')
        : path.join(os.homedir(), '.cache', 'ms-playwright');
  if (!fs.existsSync(base)) return [];

  const leaf =
    process.platform === 'win32'
      ? [['chrome-win', 'chrome.exe']]
      : process.platform === 'darwin'
        ? [['chrome-mac', 'Chromium.app', 'Contents', 'MacOS', 'Chromium']]
        : [['chrome-linux64', 'chrome'], ['chrome-linux', 'chrome']];

  return fs
    .readdirSync(base)
    .filter((d) => /^chromium-\d+$/.test(d))
    .sort((a, b) => Number(b.split('-')[1]) - Number(a.split('-')[1]))
    .flatMap((d) => leaf.map((l) => path.join(base, d, ...l)))
    .filter((p) => fs.existsSync(p));
}

export function findChrome() {
  const found = [
    process.env.CHROME_PATH ?? '',
    ...bundledChrome(),
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  ].filter((p) => p && fs.existsSync(p))[0];

  if (!found) {
    // Loud, up front, once — not twenty minutes into a run.
    throw new Error(
      'No real Google Chrome found.\n' +
        '  This benchmark will NOT fall back to Playwright\'s headless shell: it announces itself\n' +
        '  as HeadlessChrome with 0 plugins, and judging a tool\'s bot wall with it is how half the\n' +
        '  tool list got wrongly excluded once already.\n' +
        '  Fix: `npx playwright install chromium` (ships Chrome for Testing), or install Google\n' +
        '  Chrome, or point CHROME_PATH at an existing binary.',
    );
  }
  return found;
}

export async function launchChrome() {
  // Headless is opt-in, because even REAL Chrome puts "HeadlessChrome" in its own
  // user-agent when headless. A tool that accepts a visible window may refuse a
  // headless one — that is the tool's call to make, not something to hide from it.
  const headless = process.env.HEADLESS === '1';
  return chromium.launch({
    executablePath: findChrome(),
    headless,
    args: headless ? ['--window-size=1600,1000'] : ['--start-maximized'],
  });
}

/** No user-agent override. Chrome sends its own. Overriding it is the lie that
 *  invalidated the first version of this benchmark. */
export const newContext = (browser) => browser.newContext({ viewport: null, locale: 'en-US' });

export const describeBrowser = () =>
  `${findChrome()}  (${process.env.HEADLESS === '1' ? 'headless' : 'headed'})`;

/**
 * Screenshot whatever the tool was showing when an adapter gave up.
 *
 * Without it, "extraction_failed" is a dead end: you re-run a 90-second scan
 * blind, guessing at selectors. These tools change their markup without notice,
 * so "their DOM moved" is the failure you will actually be debugging, and the
 * PNG says so at a glance. Best-effort — a screenshot problem must never mask
 * the real failure underneath it.
 */
export async function snapshot(page, tool, target) {
  if (!page) return null;
  const slug = target.replace(/^https?:\/\//, '').replace(/[^a-z0-9.-]+/gi, '_');
  const file = path.join(SHOT_DIR, `${tool}__${slug}.png`);
  try {
    fs.mkdirSync(SHOT_DIR, { recursive: true });
    await page.screenshot({ path: file, fullPage: false });
    return path.relative(ROOT, file);
  } catch {
    return null;
  }
}
