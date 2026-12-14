# Self-hosted fonts

Both faces served from `/fonts/` (the `@font-face` rules in
`portal/src/styles/tokens.css`, ADR-020) are licensed under the SIL Open Font
License, Version 1.1. The licence copies ship next to them, byte-for-byte as
published upstream:

- `archivo-black-subset.woff2` - Archivo Black (display, `font-weight: 400`);
  licence `OFL-ArchivoBlack.txt`, project
  https://github.com/Omnibus-Type/ArchivoBlack
- `inter-var-subset.woff2` - Inter variable (UI, `font-weight: 100 900`);
  licence `OFL-Inter.txt`, project https://github.com/rsms/inter

The `.woff2` files are Latin-subset builds, i.e. Modified Versions under OFL
section 1: subsetting is a modification, so they stay under the OFL (section
5), are never sold alone (section 1), and the copyright notice plus licence
travel with every copy (section 2).

Reserved Font Name: neither upstream licence declares one (the copyright lines
name none), so OFL section 3 imposes no renaming duty and the subsets keep the
upstream family names ("Archivo Black", "Inter").

Nothing links or requests this file. Astro copies all of `portal/public/` into
the upload tree, so it is also reachable at `/fonts/README.md` - unreferenced,
never loaded by a page, and harmless if fetched.
