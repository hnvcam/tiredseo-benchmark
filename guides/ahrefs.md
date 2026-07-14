# Ahrefs Website Checker

**https://ahrefs.com/website-checker** · **free account** · page-level

Results are behind a sign-in ("Continue with Google / Continue with Email"). No
card. Create a free account.

Follow [README.md](README.md) for the steps. Specific to this tool:

## Where to look in its report

Findings are grouped as **Errors**, **Warnings**, **Notices**. All three are
findings — paste them into `quote`.

## If it caps you

The free checker limits how many URLs you can audit. When you hit the limit, stop
and set:

```yaml
pages_scanned: 5          # however many you actually got
notes: "Free limit reached after 5 URLs: <quote the message it showed>."
```

Do not mark the remaining bugs `caught: false` — the tool never saw those pages.
`pages_scanned` is what tells the table to label it ⚠️ partial.

## If it will not audit a single page

If it insists on the domain and throws away your path, it is domain-level and
cannot be scored per-page. Say so in `notes` and stop — it belongs with
[Ubersuggest](ubersuggest.md) instead.

## Steps

```bash
npm run new-entry -- --tool ahrefs
```

1. Sign in to a free Ahrefs account.
2. Submit URL 1 from the table in [README.md](README.md). Wait for the audit.
3. Repeat for all 12 URLs, or until the free limit stops you.
4. Fill in the 14 bugs and the false positives from `/page-clean-control.html`.
5. `npm run validate && npm run compose`
