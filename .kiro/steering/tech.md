# Tech
- Plain ES modules, zero dependencies, no build step. Runs in browser and Node 22.
- Core logic only in lib.js (pure functions). UI code only in app.js.
- No network calls; files never leave the browser.
- Tests: `node --test test/lib.test.js`. Every parser change needs a property test.
