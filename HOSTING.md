# Self-hosting the fixture

You do **not** need to do this to reproduce the benchmark. The fixture is live at
**https://tiredseo-benchmark.idealweek-net.workers.dev** and every script and guide
points at it by default.

Host your own copy if you want to be certain we are not serving one site to our own
scanner and a different one to everybody else's. That is a reasonable thing to want
to check, and it is the whole reason `host/` is in this repo: those files are the
**exact bytes** currently served — byte-for-byte, canonicals and sitemap already
pointing at the live origin.

## The host contract

Three behaviours are load-bearing. A default static host gets at least two of them
wrong, and when it does, the fixture stops testing what the answer key says it
tests — **while still looking fine**. Every one of these is a bug this fixture
actually shipped.

### 1. Serve `.html` files exactly as named

No "pretty URL" rewrite, no `/foo.html` → `/foo` redirect.

Every sitemap entry, canonical and internal link in this fixture is a `.html` URL.
A host that redirects them hands **every tool** a pile of "sitemap contains
redirects" and "canonical points at a redirect" findings that **nobody seeded** —
inventing bugs that are not in the answer key, for everyone at once.

*(Cloudflare Pages does this rewrite and offers no way to turn it off. That is why
the live fixture is served by a Workers static-assets project instead, with
`html_handling: "none"`.)*

### 2. A missing path must return a real 404

`/page-does-not-exist.html` must answer **404**, with the `404.html` body.

Many static hosts default to single-page-app behaviour: they answer `index.html`
with a **200** for any unknown path. If yours does, the seeded broken internal link
(**bug 4**) *resolves fine* — the bug silently evaporates and every tool
"correctly" fails to report it.

### 3. `/` must answer 200, and must not redirect

The root must **serve** `index.html` (a 200 rewrite), not **bounce** to it.

Two different failures hide here:

- A root that 404s makes the site look **dead** to every domain-level tool — they
  take a domain, not a page. They then get recorded as "could not audit" rather
  than "audited a broken site". This is not hypothetical: it is exactly what
  happened, and Ubersuggest reported `Unable to process URL, status code: (404)`
  for months while we assumed the tool was at fault.
- A root that **redirects** to `/index.html` is itself a finding nobody seeded.

The live host does this with a `_redirects` rule — `/ /index.html 200`, a rewrite,
not a 3xx. That file is in [`host/_redirects`](host/_redirects) and also carries
the three 301 hops that make up bug 14.

### And one thing your host must NOT do

**Never send `X-Robots-Tag: noindex`.**

It is a tempting idea — this is a deliberately broken SEO site, so why let Google
index it? Because it destroys the benchmark. Tools match `noindex` against the raw
response header, so a site-wide one flags **all 12 pages, clean control included**,
for every tool at once. The seeded `page-noindex.html` bug (**bug 7**) stops
discriminating, and worse, SEO tools routinely downgrade or skip their other checks
on a page they believe is excluded from indexing — so the remaining bugs get quietly
contaminated too. You would be measuring your hosting, not the fixture.

A `_headers` file cannot dodge this either: it matches on **path**, and Googlebot
fetches the same paths the tools do.

The real fix is the one the live fixture uses: **do not put it on a domain you care
about.** Off a brand's registrable domain there is no `site:` association, no link
equity and no brand SERP to protect — so the fixture can be served pristine, and
Google and the SEO tools see the identical site. Which is the entire point.

## Verifying your copy

```bash
BASE=https://your-host.example

curl -so /dev/null -w '%{http_code}\n'          $BASE/                          # 200, no redirect
curl -so /dev/null -w '%{http_code}\n'          $BASE/index.html                # 200
curl -so /dev/null -w '%{http_code}\n'          $BASE/page-does-not-exist.html  # 404
curl -so /dev/null -w '%{http_code} %{redirect_url}\n' $BASE/redirect-hop-1     # 301 -> hop-2
curl -sI $BASE/page-clean-control.html | grep -i x-robots-tag                   # nothing
```

Then point everything at it:

```bash
npm run collect -- --base-url https://your-host.example
```

Note that the committed `host/` files hard-code the live origin in their canonicals
and `sitemap.xml`. Serving them from a different origin makes every canonical a
**cross-host** canonical — which is a real bug, but a *different* one from the
seeded `canonical-conflict`, and tools will report it. If you self-host, rewrite
that origin string throughout `host/` first, or read your results knowing it is
there.
