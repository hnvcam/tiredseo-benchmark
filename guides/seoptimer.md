# SEOptimer

**https://www.seoptimer.com/** · no account · page-level

A script gets HTTP 403 and a Cloudflare "Verifying you are human" screen. In a
normal browser it clears by itself.

Follow [README.md](README.md) for the steps. Specific to this tool:

## Where to look in its report

It grades in sections: **SEO**, **Usability**, **Performance**, **Social**,
**Security**. The planted bugs will be under **SEO** and **Usability**. Expand
every recommendation — the detail text is what you paste into `quote`.

## The score

SEOptimer shows a **letter grade** (A+ … F), not a number. There is no honest way
to turn a letter into a percentage, so do not put one anywhere. Put the letter in
`notes` if you want it recorded:

```yaml
notes: "Grades: index A-, missing-title C+, broken-links C."
```

## Steps

```bash
npm run new-entry -- --tool seoptimer
```

1. Open https://www.seoptimer.com/ and let the Cloudflare check pass.
2. Paste URL 1 from the table in [README.md](README.md), run it, wait for all
   five sections to finish.
3. Repeat for all 12 URLs.
4. Fill in the 14 bugs and the false positives from `/page-clean-control.html`.
5. `npm run validate && npm run compose`
