# Small SEO Tools

**https://smallseotools.com/website-seo-score-checker/** · no account · page-level

Submitting raises a reCAPTCHA image challenge. You solve it, once per scan.

Follow [README.md](README.md) for the steps. Specific to this tool:

## Where to look in its report

The report lists checks as passed / failed with a short explanation each. Paste
the failed ones into `quote`.

The page is full of **ads and widgets for other tools**, some with SEO-sounding
text. Only read the report region for the URL you submitted.

## Steps

```bash
npm run new-entry -- --tool smallseotools
```

1. Open the SEO score checker, paste URL 1 from the table in
   [README.md](README.md), submit.
2. Solve the reCAPTCHA. Wait for all checks to finish.
3. Repeat for all 12 URLs — expect a CAPTCHA each time. This is the slowest tool
   in the set.
4. Fill in the 14 bugs and the false positives from `/page-clean-control.html`.
5. `npm run validate && npm run compose`
