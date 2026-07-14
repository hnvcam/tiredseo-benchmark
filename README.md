# An SEO tool benchmark you can re-run yourself

A website with **14 deliberate bugs in it**, published in advance, and the exact
procedure for scoring any SEO tool on how many of them it finds — and on how many
things it invents about a page that has nothing wrong with it.

The fixture is live:
**https://tiredseo-benchmark.idealweek-net.workers.dev**

The bugs are in [ANSWER-KEY.md](ANSWER-KEY.md), written down before anything was
measured. The results are in [RESULTS.md](RESULTS.md).

---

## Who publishes this, and why you should be suspicious

This benchmark is published by **TiredSEO**, which is one of the tools in it.

That is a conflict of interest, so everything here is arranged so you do not have to
take our word for anything:

- **The answer key came first**, and none of the 14 bugs was chosen because we are
  good at it. All 14 are classic technical SEO — the ground every tool in the
  comparison already competes on. Nothing in the key touches the AI-readiness work
  that is actually our product. On this fixture, our differentiator scores **zero
  points**, by construction.
- **We fail several of them.** Our misses are in the results table, by name, with
  the competitors that beat us named next to them.
- **Our own tool is collected by the same procedure as everyone else's** — the
  public product, through its public UI, with a free account, scored by the same
  scorer. No internal API. No privileged path. See [guides/tiredseo.md](guides/tiredseo.md).
- **The matching is deliberately generous to competitors.** If a tool's wording
  plausibly refers to a seeded bug, it gets the point.
- **Tools we could not run are listed, with the reason** — not quietly dropped.
- **Every number here is reproducible by you**, on your machine, with a browser.
  That is the only claim this repo really makes.

If you find us cheating, the receipts are all in this repo. Open an issue.

---

## What is in here

| | |
|---|---|
| [`host/`](host/) | The fixture site — the **exact bytes** currently deployed. 12 pages, the 404 page, `robots.txt`, `sitemap.xml`, and the redirect rules. Read the source of every bug. |
| [ANSWER-KEY.md](ANSWER-KEY.md) | The 14 bugs, what page each is on, and how a tool earns credit for finding one. |
| [RESULTS.md](RESULTS.md) | The generated comparison. Do not edit — `npm run compose` writes it. |
| [`guides/`](guides/) | Step-by-step: how to run a tool **by hand** when it refuses a script. |
| [`yaml/results/`](yaml/results/) | **One file per tool** — its verdict on each of the 14 bugs, with the tool's own words as the quote. This is the whole evidence base. |
| [`yaml/TEMPLATE.yaml`](yaml/TEMPLATE.yaml) | What to fill in, and what counts as "caught". |
| [`yaml/answer-key.yaml`](yaml/answer-key.yaml) | The 14 bugs and the patterns that score them. |
| [`scripts/`](scripts/) | The collector, the validator, the scorer. |
| [HOSTING.md](HOSTING.md) | Only if you want to self-host the fixture rather than trust ours. |

---

## Reproducing it

```bash
npm install
npx playwright install chromium   # real Chrome, not the headless shell — see below
```

The benchmark comes in two halves, because **some tools cannot be scripted** and we
do not pretend otherwise.

### Part 1 — the tools a script can drive

```bash
npm run collect      # writes yaml/results/<tool>.yaml
```

Runs **SEO Site Checkup**, **Seobility**, **PageSpeed Insights** and the **W3C
validator** over all 12 pages. No API keys, no logins, no credentials of any kind —
if it needed a key you would have to go mint one, and then nobody would ever check
our numbers.

Two things it does that are worth knowing:

- **It runs real, headed Google Chrome.** Not Playwright's headless shell, which
  announces itself as `HeadlessChrome` with zero plugins. This matters enormously
  and we got it wrong once: an early version of this benchmark drove a headless
  shell wearing a hand-written fake user-agent, and then **excluded six tools**
  because they "blocked" it. Of course they did. That is not evidence a tool refuses
  ordinary users; it is evidence its bot wall works. Every exclusion was re-checked
  with a real browser, and one of them turned out to be simply wrong.
- **Seobility's free tier is 3 checks/day/IP**, and the fixture is 12 pages — so
  that tool **cannot finish in one day**. Results are cached per page; run it again
  tomorrow and it resumes. Until it completes, its row is labelled ⚠️ **partial**,
  and a partial recall is a **floor, not a score**. The alternative — recording "no
  issues found" for the nine pages it never saw — would be a fabricated zero in a
  competitor's column, published by their competitor. That is the single thing this
  repo is most careful never to do.

### Part 2 — the tools that need a human

Some tools refuse automation: a Cloudflare interstitial, a reCAPTCHA, a bare 403, a
login screen. **We do not get around any of it.** No CAPTCHA solving, no fingerprint
spoofing, no IP rotation, and `navigator.webdriver` stays `true`. Being an ordinary
browser is fair; hiding that a robot is at the keyboard is evasion, and a tool that
refuses honest automation is entitled to.

So a person runs those tools and writes down what they said. The data is just as
real; it costs a person's time instead of a script's.

```bash
npm run new-entry -- --tool seoptimer     # -> yaml/results/seoptimer.yaml
```

Then follow that tool's guide, mark each of the 14 bugs caught or not, and paste the
tool's own words as the quote. **Start with [guides/README.md](guides/README.md)** —
it has the steps, the 12 URLs, and what counts as "caught".

| Tool | Why a human | Account |
|---|---|---|
| [SEOptimer](guides/seoptimer.md) | Cloudflare "Verifying you are human", 403 to scripts | none |
| [Small SEO Tools](guides/smallseotools.md) | reCAPTCHA image challenge | none |
| [WooRank](guides/woorank.md) | bare 403 to scripts | none |
| [Ahrefs](guides/ahrefs.md) | login wall | free |
| [Ubersuggest](guides/ubersuggest.md) | not blocked — but domain-level, so it is scored separately | free |
| [TiredSEO](guides/tiredseo.md) | ours, held to the same procedure | free |

### Part 3 — the table

```bash
npm run validate     # refuses fabricated zeros, placeholders, missing evidence
npm run compose      # writes RESULTS.md
```

Every tool is one file in `yaml/results/`, in the same shape, whether a script read it
or a person did — and **one scorer** reads them all. Our row is judged by the code that
judges everyone else's.

---

## The line we drew on what counts as a usable tool

**Free account: in scope. Card, trial, or subscription: out of scope.**

A benchmark whose numbers can only be reproduced by someone who first buys something
is not one anybody will check.

That rule is applied to us exactly as it is applied to everyone else. TiredSEO needs
a free account to scan 12 pages (the anonymous funnel allows one free scan per IP,
for life) — so Ahrefs, which also needs a free account, is **in**. Writing the rule
to let us in and keep Ahrefs out would have been fraud. **Sitechecker** is excluded
because its report sits behind a 14-day trial funnel, and it is listed as excluded
rather than silently dropped.

Every tool we touched is in [`yaml/tools.yaml`](yaml/tools.yaml), in one of three
buckets, with its reason.

---

## What this does and does not prove

**Does:** that a specific set of tools, run against a site whose bugs were written
down in advance, found what they found — and claimed what they claimed about a clean
page.

**Does not:** anything about crawling real websites at scale — JavaScript-rendered
pages, flaky servers, 5xx storms, 5,000-page crawls. A 12-page static fixture cannot
express any of that, and none of the 14 bugs pretends to. Do not read the recall
number as covering it.

Nor does it say anything about the axis TiredSEO actually sells on — whether an AI
engine can read your page and whether it gets cited. That claim lives elsewhere.
This table exists to establish something narrower and more boring first: **that we
can be trusted with a number.**
