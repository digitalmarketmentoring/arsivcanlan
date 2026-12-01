# ArşivCanlan - Devpost submission (Kiroween 2026, category: Resurrection)

Status: DRAFT for Akin's review. Do not submit before the open points at the bottom are settled.

## Title
ArşivCanlan: resurrect dead Turkish product-export CSVs

## Tagline
Old, broken e-commerce exports come back to life in your browser: encoding, prices, HTML and titles fixed, scored, and exported to eBay, Shopify and Etsy files.

## Links
- Live app: https://digitalmarketmentoring.github.io/arsivcanlan/
- Public repo (MIT, `.kiro/` committed): https://github.com/digitalmarketmentoring/arsivcanlan
- Demo video (under 3 minutes, YouTube): https://youtu.be/kE533O-eVpc  (currently UNLISTED; the rules require it to be publicly visible)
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
- exports a clean CSV or one-click eBay File Exchange, Shopify and Etsy files; any field with no source data stays empty.
Everything runs in the browser. No server, no account, no upload. The interface is English with a Turkish switch.

## How we built it with Kiro
All of this is visible in the repo under `.kiro/`.
- Spec-driven development: `.kiro/specs/arsiv-canlan/` (v1) and `.kiro/specs/arsiv-canlan-v2/` hold EARS-style requirements with acceptance criteria. v2 has 16 numbered requirements (R1-R16), a design document that maps each one to code and records the interpretations we had to make (for example the Listing Quality Score rule "title > 80 characters after clean" can never fire on an already-cleaned title, so it is applied to the raw title), and a task list.
- Steering: `.kiro/steering/` (product, tech, structure) fixes the hard rules once: never convert currency, never invent missing data, zero dependencies, core logic only in `lib.js`.
- Agent hooks: `.kiro/hooks/test-on-save.kiro.hook` asks the agent to run the tests whenever `lib.js` or a test changes; `spec-sync.kiro.hook` asks it to keep tasks aligned with requirements when a requirements file changes.
- Property-style tests: CSV round trip, title length <= 80, price round trip for tr-TR and en-GB formatting, score always within 0-100, N files x M rows = N*M output rows, and marketplace headers equal after every conversion. 18 tests, run with `npm test`.
- Custom agents, MCP, Powers, Kiro CLI/Web/Crew: not used. We are not claiming them.
- EMİN DEĞİLİM: which parts of the v1/v2 implementation were produced inside the Kiro IDE chat versus written outside it, and what the hooks actually caught during development. Akin must fill this in from what really happened before submitting; the version 2 code and tests in the final commit were written with Claude Code against the Kiro spec.

## Challenges
- Price ambiguity: "1.234" is one thousand two hundred thirty-four in Turkish notation but 1.234 in English. We treat a dot followed by exactly three digits as a thousands separator and document it.
- Real exports are messy: unquoted HTML entities such as "&amp;" contain the delimiter in semicolon files, so the sample keeps that mess on purpose.
- Refusing to guess: the hardest product decision was leaving unreadable prices and unknown marketplace fields empty instead of filling plausible values.
- Spec ambiguity: several acceptance criteria could not be read literally; we wrote the interpretation into `design.md` instead of hiding it.

## What's next
- Optional AI-assisted title rewriting for English-language marketplaces (bring-your-own key, off by default).
- More legacy encodings and header dialects, and a check against each marketplace's current upload template.
- A shareable issues report.

## Built with
JavaScript (ES modules), HTML, CSS, Node test runner, GitHub Pages, Kiro.

## Disclosures
- The repository was created during the Submission Period (first commit 1 December 2026).
- The demo voice-over is AI-generated (HeyGen); the screen footage is a real recording of the live app and the repo's `.kiro/` files.

## Open points before submitting (for Akin)
1. Video visibility: Devpost rules say the YouTube video must be publicly visible; it is unlisted now. Set it to Public (or confirm unlisted is acceptable) before the final Submit.
2. Kiro usage: fill the EMİN DEĞİLİM line above truthfully. "Insufficient use of Kiro" is a disqualification reason; consider running the remaining work or a few spec tasks in the Kiro IDE and adding a short screen clip.
3. Optional bonuses: Social Blitz post (must start with #KiroweenHackathon26) and a blog post mentioning Kiroween 2026 were not made.
4. Deadline: 4 December 2026, 2:00 pm Pacific (22:00 UK).
