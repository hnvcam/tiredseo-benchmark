# WooRank

**https://www.woorank.com/** · no account · page-level

A script gets a bare `403 Forbidden`. A normal browser gets the site.

Follow [README.md](README.md) for the steps. Specific to this tool:

## Where to look in its report

The review is a list of checks with pass / warning / fail markers. Only the
warnings and fails are findings — paste those into `quote`.

Its free review mixes findings about your page with **WooRank marketing copy**.
If a line is selling the product rather than describing the URL you submitted, it
is not a finding. Leave it out.

If the review is cut off by a signup prompt, record what you could read and say so
in `notes`.

## Steps

```bash
npm run new-entry -- --tool woorank
```

1. Open https://www.woorank.com/ and submit URL 1 from the table in
   [README.md](README.md).
2. Wait for the review to finish rendering.
3. Repeat for all 12 URLs.
4. Fill in the 14 bugs and the false positives from `/page-clean-control.html`.
5. `npm run validate && npm run compose`
