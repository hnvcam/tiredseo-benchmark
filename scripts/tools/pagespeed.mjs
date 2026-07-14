/**
 * Google PageSpeed Insights (Lighthouse) — driven through the real UI at
 * pagespeed.web.dev, exactly as a human uses it. No API key, no login.
 *
 * A REFEREE, not a competitor: it does not sell an SEO audit, and it is
 * authoritative on Core Web Vitals — the axis where it judges US. It is the
 * ground truth for the fixture's two layout-shift bugs.
 *
 * ── Why the UI and not the API ──
 * The `runPagespeed` API is keyless only in theory: its anonymous quota is ONE
 * Google project shared with every unauthenticated caller on earth, so in
 * practice it answers 429 and the referee is simply ABSENT from the comparison.
 * The fix used to be an API key that everyone reproducing this had to go mint in
 * a Google Cloud console first — which means almost nobody ever would.
 *
 * ── The trap this adapter exists to avoid ──
 * The page holds TWO complete Lighthouse reports at once, mobile AND desktop,
 * five categories each. `querySelector('.lh-gauge__percentage')` has 22 matches
 * and the first is not the one you asked for. They are NOT distinguished by
 * `hidden`, `aria-hidden`, or a tabpanel id — the only discriminator is which one
 * is actually laid out. So: take the single VISIBLE `.lh-root`, and refuse to
 * guess if there is not exactly one.
 *
 * Scope is `#performance` only. Silently widening it to all five categories would
 * quietly change what the comparison means.
 */

import { ok, blocked, snapshot } from '../lib.mjs';

const REPORT_TIMEOUT_MS = 240_000; // cold Lighthouse on throttled Slow-4G. It is slow.

/**
 * Fast-path error strings. EVERY pattern here must be absent from the app's
 * STATIC copy, or it fires on a perfectly healthy run — and that is not
 * hypothetical. This list once contained /Enter a valid URL/, which is the URL
 * field's own PLACEHOLDER, present from first paint on every load. It failed 100%
 * of healthy runs in four seconds. Same disease as scraping a landing page's
 * marketing numbers and calling them a score: static UI chrome is not a result.
 *
 * So this list is short and specific. Anything not in it falls through to the
 * timeout path, which screenshots what the tool was actually showing. A slower,
 * honest failure beats a fast, wrong label.
 */
const ERROR_COPY = [
  { re: /Lighthouse returned error/i, reason: 'http_error', detail: 'Lighthouse could not audit the URL' },
  { re: /ERRORED_DOCUMENT_REQUEST|FAILED_DOCUMENT_REQUEST/i, reason: 'http_error', detail: 'Lighthouse could not fetch the URL' },
  { re: /DNS servers could not resolve/i, reason: 'http_error', detail: 'PSI could not resolve the host' },
];

export const pagespeed = {
  id: 'pagespeed',
  kind: 'browser',

  async run(target, page) {
    const t0 = Date.now();
    const fail = async (reason, detail) => {
      const shot = await snapshot(page, this.id, target);
      return blocked(this.id, target, reason, shot ? `${detail} (screenshot: ${shot})` : detail, t0);
    };

    const url = `https://pagespeed.web.dev/analysis?url=${encodeURIComponent(target)}&form_factor=mobile&hl=en`;
    try {
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 90_000 });
    } catch (e) {
      return fail('http_error', `navigation failed: ${String(e).split('\n')[0].slice(0, 120)}`);
    }

    const deadline = Date.now() + REPORT_TIMEOUT_MS;
    let ready = false;
    while (Date.now() < deadline) {
      const state = await page
        .evaluate(() => ({
          audits: document.querySelectorAll('.lh-root .lh-audit').length,
          text: document.body.innerText.slice(0, 6000),
        }))
        .catch(() => null);

      if (state) {
        for (const { re, reason, detail } of ERROR_COPY) {
          if (re.test(state.text)) return fail(reason, detail);
        }
        if (state.audits > 0) {
          ready = true;
          break;
        }
      }
      await page.waitForTimeout(3000);
    }
    if (!ready) {
      return fail(
        'timeout',
        `no Lighthouse report within ${REPORT_TIMEOUT_MS / 1000}s — read the screenshot: if PSI is showing a ` +
          'throttling/error notice, add its exact wording to ERROR_COPY',
      );
    }

    await page.waitForTimeout(3000); // let both form factors finish painting

    const data = await page.evaluate(() => {
      const roots = Array.from(document.querySelectorAll('.lh-root')).filter((r) => r.offsetParent !== null);
      if (roots.length !== 1) return { visibleRoots: roots.length, score: null, issues: [], checkCount: 0 };

      const perf = roots[0].querySelector('#performance');
      if (!perf) return { visibleRoots: 1, score: null, issues: [], checkCount: 0 };

      // The perf gauge is the "experimental" component, whose textContent is the
      // score followed by metric weightings ("100 FCP+10LCP+25…"). Other
      // categories use the classic .lh-gauge__percentage. Try both.
      const gauge =
        perf.querySelector('.lh-exp-gauge-component')?.textContent ??
        perf.querySelector('.lh-gauge__percentage')?.textContent ??
        '';
      const m = gauge.trim().match(/^(\d{1,3})\b/);

      const issues = [];

      // Core Web Vitals: any metric Lighthouse did not score as good. This is what
      // makes PSI the layout-shift referee — the metric name must appear verbatim
      // ("Cumulative Layout Shift") for the answer key to match it.
      for (const metric of roots[0].querySelectorAll('.lh-metric')) {
        const title = metric.querySelector('.lh-metric__title')?.textContent?.trim();
        const value = metric.querySelector('.lh-metric__value')?.textContent?.trim();
        if (!title || !value) continue;
        const isFail = metric.classList.contains('lh-metric--fail');
        if (isFail || metric.classList.contains('lh-metric--average')) {
          issues.push({ raw: `${title}: ${value}`, status: isFail ? 'failed' : 'warning' });
        }
      }

      for (const audit of perf.querySelectorAll('.lh-audit--fail, .lh-audit--average')) {
        const title = audit.querySelector('.lh-audit__title')?.textContent?.trim();
        if (!title) continue;
        const disp = audit.querySelector('.lh-audit__display-text')?.textContent?.trim();
        issues.push({
          raw: disp ? `${title}: ${disp}` : title,
          status: audit.classList.contains('lh-audit--fail') ? 'failed' : 'warning',
        });
      }

      return { visibleRoots: 1, score: m ? Number(m[1]) : null, issues, checkCount: perf.querySelectorAll('.lh-audit').length };
    });

    if (data.visibleRoots !== 1) {
      return fail(
        'extraction_failed',
        `expected exactly 1 visible .lh-root (the selected form factor), found ${data.visibleRoots} — ` +
          'their layout changed; do NOT guess which report is mobile',
      );
    }
    if (data.score === null || data.checkCount === 0) {
      return fail('extraction_failed', 'report rendered but the score/audits could not be read — re-probe; do not record a zero');
    }

    return ok(this.id, target, {
      score: data.score,
      issues: data.issues,
      checkCount: data.checkCount,
      startedAt: t0,
    });
  },
};
