# The answer key

A website with **14 deliberate bugs**, published in advance, so that any SEO tool
can be scored on what it actually finds instead of on what its marketing says.

This is the human-readable version. The scorer reads
[`yaml/answer-key.yaml`](yaml/answer-key.yaml), which is the same content in a form
a script can use. **If the two ever disagree, this file is the one that is wrong** —
the YAML is what produced the numbers.

The site is live at:

**https://tiredseo-benchmark.idealweek-net.workers.dev**

and its exact bytes are in [`host/`](host/), so you can read the source of every bug.

---

## The 12 pages

| URL | What is wrong with it |
|---|---|
| `index.html` | Nothing seeded. It exists so the site has a root and so crawlers have somewhere to start. |
| `page-missing-title.html` | **1.** No `<title>` at all. |
| `page-duplicate-title-a.html` | **2.** Its `<title>` is identical to page B's. **3.** Its meta description is too. |
| `page-duplicate-title-b.html` | The other half of bugs 2 and 3. Neither bug exists on either page alone. |
| `page-broken-links.html` | **4.** A link to `/page-does-not-exist.html`, which really 404s. **5.** A link to `https://example.org/this-definitely-does-not-exist-9x8z7`, which really 404s off-site. **6.** An `ftp://` link and an empty `href=""`. |
| `page-noindex.html` | **7.** Carries `noindex`, yet is listed in `sitemap.xml` — the site says "index this" and "do not index this" at the same time. |
| `page-thin-content.html` | **8.** Almost no body text. **9.** It is `Disallow`ed in `robots.txt` **and** listed in `sitemap.xml` — the same contradiction as bug 7, by a different route. |
| `page-canonical-conflict.html` | **10.** Its canonical tag points at a different, unrelated page. |
| `page-missing-alt.html` | **11.** Content images with missing or empty `alt`. |
| `page-heavy-cls.html` | **12.** An image with no width/height, so the layout jumps. **13.** Content injected by `setTimeout` with no space reserved. |
| `page-clean-control.html` | **Nothing.** See below — this page is the most important one here. |
| `redirect-hop-1` | **14.** Not a file: a URL that 301s three times before landing on the clean control page. |

That is 14 bugs across 12 URLs.

---

## The control page is the point

`page-clean-control.html` has **no seeded bugs**. Anything a tool reports about it,
the tool invented.

Without it, this benchmark would reward the wrong thing. "Which tool found the most
bugs?" has a trivially cheating answer: **flag everything**. A tool that reports
every page as broken has perfect recall and is completely useless. The control page
is what tells those two apart, and it is why the results table has a
false-positive column sitting right next to the recall column. Read them together
or not at all.

The redirect chain also lands on this page on purpose: the destination is clean, so
the only thing detectable at `redirect-hop-1` is the chain itself.

---

## How a tool gets credit

A tool "caught" a bug if its own words match one of the patterns for that bug in
[`yaml/answer-key.yaml`](yaml/answer-key.yaml).

The patterns are **deliberately generous**. If a tool's wording plausibly refers to
the seeded bug, it scores the point. Ambiguity is resolved in the competitor's
favour, every time, on purpose: this benchmark is published by the vendor of one of
the tools in it, so the only version of it worth publishing is one that leans
against its author.

Two things that follow, and that you should hold us to:

- **A ❌ is not always a failing.** `duplicate-title` and
  `duplicate-meta-description` cannot be seen by any tool that audits one URL at a
  time — the bug exists only *across* two pages. Single-page checkers are expected
  to miss them. That is a fair miss and we do not spin it as a win.

- **No bug in this key was chosen because we are good at it.** All 14 are classic
  technical SEO — the axis every tool in the comparison already competes on. None
  of them is about AI readiness or AI citation, which is the thing TiredSEO
  actually sells. Writing the answer key around our own feature list would have
  been trivial, and transparent, and worthless. On this fixture, our differentiator
  scores **zero points**.

  We currently fail several of these 14 outright. Those gaps are in
  [RESULTS.md](RESULTS.md), by name.

---

## Two bugs that need a real server

They are why this fixture is *deployed* rather than shipped as a folder of HTML you
open from disk, and both were once "documented" in a fixture that never actually
contained them:

- **The redirect chain** (bug 14) needs something to issue three 301s.
- **The broken internal link** (bug 4) needs the missing page to answer a real
  **404** — not a soft 404, not an SPA fallback returning 200.

If you self-host a copy of `host/`, your host must reproduce both, plus one more
subtlety. See [HOSTING.md](HOSTING.md) — a default static host will silently break
this fixture in ways that change the answers.
