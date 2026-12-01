# Demo video script (target 2:40, hard limit 3:00, upload public to YouTube)

Rules: show it working on the device it was built for (laptop browser). No third-party logos, no copyrighted music (use silence or royalty-free you own). Narration in English.

| Time | Screen | Narration |
|---|---|---|
| 0:00-0:15 | Open `sample/eski_ihracat.csv` in a text editor: broken Turkish letters, semicolons, "1.249,90 TL". | "Every seller has a file like this: an export from a tool that no longer exists. Garbled letters, odd prices, titles too long to list." |
| 0:15-0:30 | Title card: ArsivCanlan, Resurrection category. Show the app homepage. | "ArsivCanlan resurrects these dead exports in the browser. Nothing is uploaded." |
| 0:30-1:10 | Click "Ornek eski dosyayi canlandir". Preview table appears. Point at title, price 1249.90, HTML gone. | "It detects the old Windows-1254 encoding and the semicolon format, reads the Turkish price, strips the HTML and trims titles to 80 characters." |
| 1:10-1:40 | Zoom on the warnings list: unreadable price left empty, duplicate SKU. | "It never guesses. An unreadable price stays empty and is flagged. Duplicates are reported. And it never converts currency." |
| 1:40-1:55 | Click download, open the CSV: clean UTF-8. | "One click, and you get a clean CSV ready for relisting." |
| 1:55-2:30 | Switch to Kiro IDE: show `.kiro/specs` (requirements/tasks), `.kiro/steering`, the hook, then terminal with `npm test` passing 6 tests. [Record only what you really did in Kiro.] | "We drove the build with a Kiro spec, steering rules that forbid inventing data, a hook that runs tests on every change, and property tests over hundreds of random prices and titles." |
| 2:30-2:45 | Back to app, drop in a second file of your own. End card with repo URL. | "Old data, new life. ArsivCanlan, built with Kiro for Kiroween." |

Recording checklist: 1080p, browser zoom 125%, close other tabs, read the script once before recording, export under 3:00.
