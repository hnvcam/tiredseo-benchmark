/**
 * Seobility SEO Checker — https://www.seobility.net/en/seocheck/
 *
 * Two quirks, both found by probing, both load-bearing:
 *
 * 1. THE REPORT LIVES IN A SHADOW ROOT (`<seobility-freetools-seo-check>`).
 *    `document.body.innerText` and `page.content()` return the page WITHOUT the
 *    report — which looks exactly like "the tool found nothing". We deep-walk
 *    the shadow root instead.
 *
 * 2. FREE RUNS ARE 3/DAY/IP. When the budget is spent, the tool renders "No more
 *    checks available today" and no report — again indistinguishable from "found
 *    nothing" unless you look for it. We look for it and return `rate_limited`.
 *    Their own /dapi/live-tools/credits endpoint is NOT trustworthy here: it
 *    returns count: 3 even when exhausted (it is the quota, not the remainder).
 *    Trusting it would have scored Seobility as finding zero issues on every page.
 *
 * The upsell filter below is also not cosmetic. Their sidebar literally reads
 * "Tip: Each page should have a unique meta title … to find duplicate page titles
 * use Seobility's Website Audit". A naive full-text regex would credit Seobility
 * with catching the fixture's duplicate title — a bug this tool does not check
 * for on a single page. We would have handed a competitor a point it never earned,
 * which is the same class of error as taking one for ourselves.
 */

import { ok, blocked, snapshot } from '../lib.mjs';

const RESULT_TIMEOUT_MS = 150_000;

const NOT_A_FINDING =
  /^(tip:|learn more|share|pdf|home|seo checker|log in|try it free|plan\b|premium|basic|agency|sign up|start free|contact|questions\?|prices exclude|need more checks|not sure how|analyze any web page|activate ongoing|skip to content)/i;
const UPSELL = /(seobility|website audit|14-day|free trial|per month|\$\d)/i;
const RATE_LIMIT_COPY = /No more checks available today|maximum number of free (queries|checks)/i;

export const seobility = {
  id: 'seobility',
  kind: 'browser',
  dailyBudget: 3,

  async run(target, page) {
    const t0 = Date.now();

    // Every give-up path leaves a PNG of what the tool was actually showing.
    const fail = async (reason, detail) => {
      const shot = await snapshot(page, this.id, target);
      return blocked(this.id, target, reason, shot ? `${detail} (screenshot: ${shot})` : detail, t0);
    };

    try {
      await page.goto('https://www.seobility.net/en/seocheck/', { waitUntil: 'domcontentloaded', timeout: 60_000 });
      await page.waitForTimeout(2500);
      await page.locator('input[type=text]:visible, input[type=url]:visible').first().fill(target);
      await page
        .locator('form button[type=submit]:visible, button:has-text("Check"):visible')
        .first()
        .click({ timeout: 10_000 });
    } catch (e) {
      return fail('http_error', `form submit failed: ${String(e).slice(0, 120)}`);
    }

    const readReport = () =>
      page.evaluate(() => {
        const host = document.querySelector('seobility-freetools-seo-check');
        const root = host?.shadowRoot ?? host ?? null;
        if (!root) return null;
        const lines = [];
        const walk = (node) => {
          if (node.nodeType === Node.TEXT_NODE) {
            const t = (node.textContent ?? '').trim();
            if (t) lines.push(t);
            return;
          }
          if (node.shadowRoot) node.shadowRoot.childNodes.forEach(walk);
          node.childNodes.forEach(walk);
        };
        root.childNodes.forEach(walk);
        return lines;
      });

    const isRateLimited = async () => {
      const light = await page.evaluate(() => document.body.innerText).catch(() => '');
      if (RATE_LIMIT_COPY.test(light)) return true;
      const shadow = (await readReport().catch(() => null))?.join('\n') ?? '';
      return RATE_LIMIT_COPY.test(shadow);
    };

    const deadline = Date.now() + RESULT_TIMEOUT_MS;
    let lines = null;
    while (Date.now() < deadline) {
      await page.waitForTimeout(3000);
      if (await isRateLimited()) {
        return fail('rate_limited', 'tool rendered "No more checks available today" — free daily quota (3/IP) is spent');
      }
      lines = await readReport().catch(() => null);
      if (lines && lines.some((l) => /\d{1,3}\s*%/.test(l)) && lines.length > 30) break;
    }

    if (!lines || lines.length < 30) {
      return fail(
        'extraction_failed',
        `report region empty after ${RESULT_TIMEOUT_MS / 1000}s and no rate-limit notice — re-probe; do NOT assume zero issues`,
      );
    }

    const body = lines.filter((l) => !NOT_A_FINDING.test(l) && !UPSELL.test(l));
    const scoreLine = body.find((l) => /^\d{1,3}\s*%$/.test(l)) ?? lines.find((l) => /^\d{1,3}\s*%$/.test(l));

    return ok(this.id, target, {
      score: scoreLine ? Number(scoreLine.replace('%', '').trim()) : null,
      issues: body.filter((l) => l.length > 25).map((raw) => ({ raw, status: 'warning' })),
      checkCount: null, // they group into 6 sections and publish no check count
      startedAt: t0,
    });
  },
};
