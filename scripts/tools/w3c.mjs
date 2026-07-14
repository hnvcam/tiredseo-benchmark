/**
 * W3C Nu HTML Checker — the other REFEREE, not a competitor.
 *
 * It does not sell an SEO audit, and it is authoritative on exactly the axis it
 * measures: HTML validity. When it disagrees with us about the markup, we are
 * wrong.
 *
 * Stays on its HTTP API deliberately. The reason the other tools moved to a
 * browser was to shed a shared credential, and this API has none to shed: no key,
 * no login, no per-IP quota, and it is a documented, stable, public endpoint that
 * returns the same JSON its own UI renders. Scraping its web form instead would
 * add a breakable surface in exchange for nothing.
 *
 * It is a public good. We run it serially and identify ourselves in the UA.
 */

import { ok, blocked } from '../lib.mjs';

export const w3c = {
  id: 'w3c',
  kind: 'api',

  async run(target) {
    const t0 = Date.now();
    const api = new URL('https://validator.w3.org/nu/');
    api.searchParams.set('doc', target);
    api.searchParams.set('out', 'json');

    let body;
    try {
      const resp = await fetch(api, {
        headers: { 'User-Agent': 'tiredseo-benchmark/1.0 (+https://github.com/hnvcam/tiredseo-benchmark)' },
        signal: AbortSignal.timeout(60_000),
      });
      if (!resp.ok) return blocked(this.id, target, 'http_error', `validator returned ${resp.status}`, t0);
      body = await resp.json();
    } catch (e) {
      return blocked(this.id, target, 'http_error', String(e).slice(0, 140), t0);
    }

    const messages = (body.messages ?? []).filter((m) => m.type === 'error' || m.subType === 'warning');

    return ok(this.id, target, {
      score: null, // the validator has no score concept. Never invent one.
      issues: messages.map((m) => ({
        raw: m.message ?? '',
        status: m.type === 'error' ? 'failed' : 'warning',
      })),
      checkCount: null,
      startedAt: t0,
    });
  },
};
