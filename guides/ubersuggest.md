# Ubersuggest / Neil Patel SEO Analyzer

**https://neilpatel.com/seo-analyzer/** · free account · **domain-level**

This tool discards the URL path — give it any page and it audits the whole site.
So it is scanned **once**, against the site root, and it appears in its own table
in RESULTS.md rather than in the per-page comparison.

## Steps

```bash
npm run new-entry -- --tool ubersuggest
```

1. Run the analyzer against the root:
   `https://tiredseo-benchmark.idealweek-net.workers.dev/`
2. Wait for the crawl to finish (it crawls the whole site, so give it time).
3. Fill in the 14 bugs from what it reported **anywhere on the site**. Its issues
   are usually phrased site-wide ("3 pages have duplicate title tags") — that
   counts.
4. `false_positives: []` — it does not audit the control page on its own, so
   there is nothing to count here.
5. `pages_scanned: 12` — it crawled the site.
6. `npm run validate && npm run compose`
