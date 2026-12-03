# ArşivCanlan - Devpost submission (Kiroween 2026, category: Resurrection)

## Title
ArşivCanlan: resurrect dead Turkish product-export CSVs

## Tagline
Old, broken e-commerce exports come back to life in your browser: encoding, prices, HTML and titles fixed, scored, and exported to eBay, Shopify and Etsy files.

## Links
- Live app: https://digitalmarketmentoring.github.io/arsivcanlan/
- Public repo (MIT, `.kiro/` committed): https://github.com/digitalmarketmentoring/arsivcanlan
- Demo video (under 3 minutes, YouTube): https://youtu.be/kE533O-eVpc
- No login needed. Judges: open the live app, click "Load the sample dead files", then "Resurrect".

## Inspiration
Every online seller has one: a product export from a platform or tool that no longer exists. Semicolon-separated, saved in the old Windows-1254 Turkish code page, prices like "1.249,90 TL", HTML stuck in the descriptions, ALL-CAPS titles far past the 80-character limit most marketplaces enforce. Open it in a modern tool and the Turkish letters turn to garbage. The listings are not dead, the format is. We wanted to resurrect that data so a small seller can relist in minutes instead of retyping hundreds of products.

## What it does
Drop one or more old CSV/TSV files into the graveyard and press Resurrect. ArşivCanlan:
- detects the encoding (UTF-8 with or without BOM, Windows-1254 / ISO-8859-9) and the delimiter (`; , tab |`) separately for every file,
- reads Turkish and English price notation without ever converting currency; an unreadable price stays empty and is flagged, never invented,
- strips HTML, repairs mojibake, turns shouting titles into readable Title Case and cuts titles to 80 characters at a word boundary,
- gives every row a Listing Quality Score (0-100) with reasons, and shows a dashboard (rows resurrected, average score, fixes by kind),
- shows a before/after view where every changed cell is highlighted,
- reports duplicate SKUs, empty titles, missing columns and missing images,
- exports a clean CSV or one-click eBay File Exchange, Shopify and Etsy files; any field with no source data stays empty,
- downloads an Issues Report: every problem the app really found, errors first, with file, row, SKU, a plain-language explanation and a suggested fix, in English or Turkish.
Everything runs in the browser. No server, no account, no upload. The interface is English with a Turkish switch.

## How we built it with Kiro
All of this is visible in the repo under `.kiro/`.
- Spec-driven development: `.kiro/specs/arsiv-canlan/` (v1) and `.kiro/specs/arsiv-canlan-v2/` hold EARS-style requirements with acceptance criteria. v2 has 16 numbered requirements (R1-R16), a design document that maps each one to code and records the interpretations we had to make (for example the Listing Quality Score rule "title > 80 characters after clean" can never fire on an already-cleaned title, so it is applied to the raw title), and a task list.
- Steering: `.kiro/steering/` (product, tech, structure) fixes the hard rules once: never convert currency, never invent missing data, zero dependencies, core logic only in `lib.js`.
- Agent hooks: `.kiro/hooks/test-on-save.kiro.hook` asks the agent to run the tests whenever `lib.js` or a test changes; `spec-sync.kiro.hook` asks it to keep tasks aligned with requirements when a requirements file changes.
- Kiro CLI, spec mode, end to end: the Issues Report feature (`.kiro/specs/issues-report/`) was built with Kiro CLI 3.8.1. Kiro wrote `requirements.md`, then `design.md` and `tasks.md`, then the code in `lib.js`, `app.js` and `index.html` and 16 new tests, following the steering files. We reviewed the requirements before any code existed and asked for two changes: carry the SKU on the issue itself (two uploaded files can share a name), and guard cells that a spreadsheet could run as a formula. Both became numbered requirements with their own tests.
- Property-style tests: CSV round trip, title length <= 80, price round trip for tr-TR and en-GB formatting, score always within 0-100, N files x M rows = N*M output rows, marketplace headers equal after every conversion, and eight properties for the Issues Report (no invented rows, errors before warnings, stable order, formula guard and others). 34 tests, run with `npm test`.

Who wrote what, plainly: the version 2 code and its 18 tests were written with Claude Code against the Kiro spec format. The Issues Report spec, code and tests were written by Kiro CLI; the prompts to Kiro were written and its output reviewed with Claude Code. Custom agents, MCP, Powers, Kiro Web and Crew were not used.

## Challenges
- Price ambiguity: "1.234" is one thousand two hundred thirty-four in Turkish notation but 1.234 in English. We treat a dot followed by exactly three digits as a thousands separator and document it.
- Real exports are messy: unquoted HTML entities such as "&amp;" contain the delimiter in semicolon files, so the sample keeps that mess on purpose.
- Refusing to guess: the hardest product decision was leaving unreadable prices and unknown marketplace fields empty instead of filling plausible values.
- Spec ambiguity: several acceptance criteria could not be read literally; we wrote the interpretation into `design.md` instead of hiding it.

## What's next
- Optional AI-assisted title rewriting for English-language marketplaces (bring-your-own key, off by default).
- More legacy encodings and header dialects, and a check against each marketplace's current upload template.

## Built with
JavaScript (ES modules), HTML, CSS, Node test runner, GitHub Pages, Kiro (specs, steering, hooks, Kiro CLI).

## Disclosures
- The repository was created during the Submission Period (first commit 1 December 2026).
- The demo voice-over is AI-generated (HeyGen); the screen footage is a real recording of the live app and the repo's `.kiro/` files.
