# ArsivCanlan - Devpost submission draft (Kiroween 2026, category: Resurrection)

> DRAFT NOTE FOR AKIN (delete before pasting): the "How we built it with Kiro" section
> below must describe what you REALLY did in Kiro. The rules disqualify "insufficient use of Kiro".
> Lines marked [FILL] need your real Kiro experience. Do not paste claims you did not run.

## Inspiration
Every online seller has one: a product export from a platform or tool that no longer exists.
Semicolon-separated, saved in the old Windows-1254 Turkish code page, prices like "1.249,90 TL",
HTML stuck in the descriptions, ALL-CAPS titles far past the 80-character limit most marketplaces enforce.
Open it in a modern tool and the Turkish letters turn to garbage. The listings are not dead, the format is.
We wanted to resurrect that data so a small seller can relist in minutes instead of retyping hundreds of products.

## What it does
ArsivCanlan is a browser app. Drop in an old CSV and it:
- detects UTF-8 vs Windows-1254 and the delimiter,
- reads Turkish and English price notation without ever converting currency (unreadable prices stay empty and are flagged, never invented),
- strips HTML, repairs mojibake, turns shouting titles into readable Title Case, and cuts titles to 80 characters at a word boundary,
- reports duplicate SKUs, empty titles and missing columns,
- exports a clean UTF-8 CSV (SKU, Title, Description, Price, Currency, Quantity, ImageURL).
Files never leave the browser. No account, no API key.

## How we built it with Kiro
- Spec-driven development: `.kiro/specs/arsiv-canlan/` holds requirements (EARS-style), design and tasks. [FILL: how you ran the tasks in Kiro, what the spec caught that vibe coding would have missed.]
- Steering: `.kiro/steering/` (product, tech, structure) fixes the hard rules once: never convert currency, never invent missing data, zero dependencies. [FILL: which steering rule changed Kiro's output most.]
- Agent hooks: `.kiro/hooks/test-on-save.kiro.hook` asks the agent to run the tests whenever `lib.js` or a test changes. [FILL: what it caught.]
- Property-based style tests: CSV round trip, title length <= 80, and price round trip for tr-TR and en-GB formatting over hundreds of random inputs. [FILL: any bug these found.]
- MCP / Powers / Kiro IDE vs CLI vs Crew: [FILL or delete if unused. Do not claim what you did not use.]

## Challenges
- Price ambiguity: "1.234" is one thousand two hundred thirty-four in Turkish notation but 1.234 in English. We treat a dot followed by exactly three digits as a thousands separator and document it.
- Unquoted HTML entities such as "&amp;" contain the delimiter character in semicolon files; real exports are messy, so the sample file keeps that mess on purpose.
- Refusing to guess: the hardest product decision was leaving unreadable prices empty instead of filling a plausible number.

## What's next
- Optional AI-assisted title rewriting for English-language marketplaces (bring-your-own key, off by default).
- More legacy encodings and more header dialects, plus a template check for the user's target marketplace upload format.
- Batch mode for many files and a shareable "issues" report.

## Built with
JavaScript (ES modules), HTML, CSS, Node test runner, Kiro.

## Links to fill
- Public GitHub repo: [FILL after push]
- Live app URL (e.g. GitHub Pages): [FILL]
- YouTube demo (public, < 3 min): [FILL]
- Optional bonuses: blog post (must say it is for Kiroween 2026), social post starting with #KiroweenHackathon26.
