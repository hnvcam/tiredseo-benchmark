# Collecting a tool by hand

Some tools refuse a script (CAPTCHA, bot wall, login). A person runs those and
writes down what they said.

Same steps for every tool. The per-tool file only adds what is specific to it.

## Steps

**1. Create the file**

```bash
npm run new-entry -- --tool woorank      # -> yaml/results/woorank.yaml
```

**2. Run the tool against each of these 12 URLs**

All on `https://tiredseo-benchmark.idealweek-net.workers.dev`:

| # | URL | Bugs planted on it |
|---|---|---|
| 1 | `/index.html` | none |
| 2 | `/page-missing-title.html` | `missing-title` |
| 3 | `/page-duplicate-title-a.html` | `duplicate-title`, `duplicate-meta-description` |
| 4 | `/page-duplicate-title-b.html` | (the other half of those two) |
| 5 | `/page-broken-links.html` | `broken-internal-link`, `broken-external-link`, `malformed-link` |
| 6 | `/page-noindex.html` | `noindex-in-sitemap` |
| 7 | `/page-thin-content.html` | `thin-content`, `robots-blocked-in-sitemap` |
| 8 | `/page-canonical-conflict.html` | `canonical-conflict` |
| 9 | `/page-missing-alt.html` | `missing-alt` |
| 10 | `/page-heavy-cls.html` | `cls-unreserved-image`, `cls-late-injection` |
| 11 | `/page-clean-control.html` | **none — this is the control** |
| 12 | `/redirect-hop-1` | `redirect-chain` |

Wait for each report to finish before reading it. Several tools show a score
while they are still working.

**3. Fill in the 14 bugs**

For each bug, open the page it is planted on and look at what the tool reported.

- It reported the bug → `caught: true` + paste its exact words into `quote`.
- It did not → `caught: false`, leave `quote: null`.

Wording does not have to match ours. "Missing page title", "No `<title>` tag",
"Title tag is empty" all count as `missing-title`.

These do **not** count:
- a passing check ("Title tag: OK")
- generic advice, not about the page ("Tip: every page should have a title")
- the tool's own ads that happen to use the words

**4. Fill in the false positives**

Copy everything the tool said about `/page-clean-control.html` into
`false_positives`. That page has no bugs, so all of it is invented.

Skip anything about structured data / schema / llms.txt / social meta — out of
scope for every tool, ours included.

Empty list if it flagged nothing:

```yaml
false_positives: []
```

**5. Check it in**

```bash
npm run validate
npm run compose      # rewrites RESULTS.md
```

## If the tool never worked

If it hit a limit, or you could not get a report at all, say so in `notes` and
set `pages_scanned` to how many you actually got.

Do not write `caught: false` for pages you never scanned as if the tool missed
them — set `pages_scanned` lower and it gets marked ⚠️ partial instead.

## Two rules

1. **Never invent a value.** If you did not see it, it did not happen.
2. **Copy the tool's exact words into `quote`.** Do not summarise. The quote is
   the evidence that the row is real.

## The tools

| Tool | Needs a human because | Account |
|---|---|---|
| [SEOptimer](seoptimer.md) | Cloudflare "Verifying you are human" | none |
| [Small SEO Tools](smallseotools.md) | reCAPTCHA on submit | none |
| [WooRank](woorank.md) | 403 to scripts | none |
| [Ahrefs](ahrefs.md) | login | free |
| [Ubersuggest](ubersuggest.md) | domain-level, scored separately | free |
| [TiredSEO](tiredseo.md) | ours — same steps as the rest | free |
