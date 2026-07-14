/**
 * SEO Site Checkup — driven through the public JSON API its own front-end calls.
 * No key, no login, no CAPTCHA on it.
 *
 *   POST /report                  -> { url, guid, sections: [...] }
 *   GET  /report/{guid}/{section} -> { title, result: { status, message } }
 *
 * ── Why the API, when every other tool here is browser-driven ──
 * Not a shortcut — there is no credential to shed, and the UI actively lies. Both
 * of these are observed, not theoretical:
 *
 *  1. It refuses an automated submit. The button sticks on "Free Checkup
 *     Checking…" forever and no report ever renders.
 *  2. Its landing page already displays "0/100 · 52 Passed · 10 Failed" as static
 *     marketing decoration. A scraper polling for a score finds that instantly
 *     and records a confident, fabricated 0/100 for every page. Its live report
 *     has the same disease from the other end: at 7% complete it shows "SEO SCORE
 *     100/100 · 0 FAILED", so a scrape that reads a moment too early records a
 *     PERFECT score for a deliberately broken page.
 *
 * Section statuses from the API are authoritative. Do not "upgrade" this to a DOM
 * scrape without re-checking both of the above: the failure mode is silent, and
 * it flatters us.
 */

import { ok, blocked } from '../lib.mjs';

const API = 'https://fes-analysis.ssc-app-services.com';
const ORIGIN = 'https://seositecheckup.com';
const POLL_TIMEOUT_MS = 180_000;

const HEADERS = {
  'content-type': 'application/json',
  origin: ORIGIN,
  referer: `${ORIGIN}/`,
};

export const seositecheckup = {
  id: 'seositecheckup',
  kind: 'api',

  async run(target) {
    const t0 = Date.now();
    let guid;
    let sections;

    try {
      const resp = await fetch(`${API}/report`, {
        method: 'POST',
        headers: HEADERS,
        body: JSON.stringify({ url: target }),
        signal: AbortSignal.timeout(60_000),
      });
      if (resp.status === 429) {
        return blocked(this.id, target, 'rate_limited', 'API returned 429 (too many runs from this IP)', t0);
      }
      if (!resp.ok) return blocked(this.id, target, 'http_error', `POST /report -> ${resp.status}`, t0);

      const body = await resp.json();
      if (!body.guid || !Array.isArray(body.sections) || body.sections.length === 0) {
        return blocked(this.id, target, 'extraction_failed', 'POST /report returned no guid/sections', t0);
      }
      guid = body.guid;
      sections = body.sections;
    } catch (e) {
      return blocked(this.id, target, 'http_error', String(e).slice(0, 140), t0);
    }

    // Each section is computed server-side and becomes readable independently.
    const done = new Map();
    const deadline = Date.now() + POLL_TIMEOUT_MS;
    while (Date.now() < deadline && done.size < sections.length) {
      const pending = sections.filter((s) => !done.has(s));
      const batch = await Promise.all(
        pending.map(async (s) => {
          try {
            const r = await fetch(`${API}/report/${guid}/${s}`, {
              headers: HEADERS,
              signal: AbortSignal.timeout(30_000),
            });
            if (!r.ok) return null;
            const b = await r.json();
            // No `result` yet = still computing. Retry it; do not record a pass.
            return b?.result?.status ? { key: s, body: b } : null;
          } catch {
            return null;
          }
        }),
      );
      for (const item of batch) if (item) done.set(item.key, item.body);
      if (done.size < sections.length) await new Promise((r) => setTimeout(r, 4000));
    }

    if (done.size === 0) {
      return blocked(this.id, target, 'timeout', `no section completed within ${POLL_TIMEOUT_MS / 1000}s`, t0);
    }

    const issues = [];
    for (const body of done.values()) {
      const status = (body.result?.status ?? '').toLowerCase();
      if (status !== 'failed' && status !== 'warning') continue;
      issues.push({
        raw: `${body.title ?? body.section ?? ''}: ${body.result?.message ?? ''}`.trim(),
        status,
      });
    }

    return ok(this.id, target, {
      // Their headline score is computed client-side from their own weighting.
      // We report the per-check statuses we can verify instead of reverse-
      // engineering a number: `null` beats a value we made up.
      score: null,
      issues,
      // Their own check catalogue — the honest source for "how many checks does
      // this tool run", rather than a number off their marketing page.
      checkCount: sections.length,
      startedAt: t0,
    });
  },
};
