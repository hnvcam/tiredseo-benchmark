# TiredSEO

**https://tiredseo.com** · **free account** · page-level

Ours. Collected by the same steps as every other tool: the public product, through
the public UI, scored by the same scorer. No internal API.

A free account is needed for volume — anonymous scanning allows one free scan per
IP address, and the fixture is 12 pages.

Follow [README.md](README.md) for the steps. Specific to this tool:

## Where to look in the report

The report has three scores (SEO, AI Readiness, AI Visibility) and a findings
list. The 14 planted bugs are all classic SEO — read the findings list.

**Transcribe the AI-readiness findings too, but they earn nothing here.** None of
the 14 bugs is about AI, and our AI flags on the control page are excluded from
the false-positive count — exactly as every other tool's structured-data and
social-meta flags are. On this fixture our differentiator is worth zero points.

## Steps

```bash
npm run new-entry -- --tool tiredseo
```

1. Sign in to a free TiredSEO account.
2. Scan URL 1 from the table in [README.md](README.md). Wait for the report to
   finish rendering.
3. Repeat for all 12 URLs.
4. Fill in the 14 bugs and the false positives from `/page-clean-control.html`.
5. `npm run validate && npm run compose`
