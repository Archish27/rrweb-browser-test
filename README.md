# rrweb-browser-test

[![CI](https://github.com/Archish27/rrweb-browser-test/actions/workflows/ci.yml/badge.svg)](https://github.com/Archish27/rrweb-browser-test/actions/workflows/ci.yml)
[![npm version](https://img.shields.io/npm/v/rrweb-browser-test.svg)](https://www.npmjs.com/package/rrweb-browser-test)
[![npm downloads](https://img.shields.io/npm/dm/rrweb-browser-test.svg)](https://www.npmjs.com/package/rrweb-browser-test)
[![types](https://img.shields.io/npm/types/rrweb-browser-test.svg)](https://www.npmjs.com/package/rrweb-browser-test)
[![bundle size](https://img.shields.io/bundlephobia/minzip/rrweb-browser-test)](https://bundlephobia.com/package/rrweb-browser-test)
[![node](https://img.shields.io/node/v/rrweb-browser-test.svg)](https://www.npmjs.com/package/rrweb-browser-test)
[![license](https://img.shields.io/github/license/Archish27/rrweb-browser-test.svg)](LICENSE)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md)

Turn an [rrweb](https://github.com/rrweb-io/rrweb) session recording into an
end-to-end test. Record a real user journey once, get a Playwright, Cypress,
Puppeteer or Selenium script back (or a mobile test for Appium, Espresso,
XCUITest or Detox).

```ts
await page.locator('button[data-testid="header-datepicker"]').click();
await page.locator('div.list-item', { hasText: 'Past week' }).click();
await page.locator('input[name="email"]').fill('jane@example.com');
await page.locator('input#remember').setChecked(true, { force: true });
```

## Install

```sh
npm install --save-dev rrweb-browser-test
```

Works in Node 18+ and ships ESM, CommonJS and TypeScript types.

## Usage

```ts
import { generateBrowserTests, TestFramework } from 'rrweb-browser-test';

const events = await loadRecording(); // the rrweb events array

const code = generateBrowserTests(events, {
  framework: TestFramework.PLAYWRIGHT,
});
// write `code` to tests/recorded.spec.ts
```

`generateBrowserTests` returns the test file as a string. Without options it
generates Playwright.

Try it on the bundled sample recording:

```sh
npm run build
node example/generate.mjs                          # Playwright
node example/generate.mjs example/events.json cypress
```

### Frameworks

| `framework`  | Target                 | Output                      |
| ------------ | ---------------------- | --------------------------- |
| `playwright` | Browser                | `@playwright/test` spec     |
| `cypress`    | Browser                | Cypress spec                |
| `puppeteer`  | Browser                | Jest + Puppeteer            |
| `selenium`   | Browser                | Jest + `selenium-webdriver` |
| `appium`     | Android / iOS (native) | WebdriverIO + Appium        |
| `espresso`   | Android (native)       | Espresso (Kotlin)           |
| `xcuitest`   | iOS (native)           | XCUITest (Swift)            |
| `detox`      | React Native           | Detox                       |

`MOBILE_FRAMEWORKS` lists the native ones, if you need to tell them apart.

### Input formats

`events` can be any of:

- rrweb `eventWithTime` objects, as emitted by `rrweb.record()`
- JSON strings of those events
- stored rows with stringified fields, such as
  `{ "type": "3", "timestamp": "1700000000000", "data": "{\"source\":2,…}" }`

Events are sorted by timestamp, so the order of the input doesn't matter.

## How it works

1. **Replays the DOM.** rrweb identifies elements by numeric ids that restart
   on every page load and change with every DOM mutation. The generator
   replays each full snapshot and mutation in order, so every click, input or
   scroll is resolved against the page as it was at that moment.
2. **Finds the element the user meant.** A click on an icon or a `<span>`
   inside a button targets the button (or the nearest link, input, label,
   `role="button"` element, or element with a test id).
3. **Builds a selector that is unique at that moment,** in this order:
   1. `data-testid` / `data-test` / `data-cy` / `data-qa`
   2. `id`, unless it looks generated (`:r1:`, `rc_…`, uuids)
   3. `name`, `placeholder`, `aria-label`, `title`, `alt`, or `href` for links
   4. tag plus stable classes, ignoring hashed and state classes such as
      `css-1x2y3z`, `active` or `is-open`
   5. the element's text (`hasText` in Playwright, `cy.contains` in Cypress)
   6. a unique ancestor plus the element, then an `:nth-of-type` path
4. **Keeps only what the user did.** rrweb also records value changes made by
   page scripts. Input events count only on elements the user focused or
   clicked (or that rrweb marks `userTriggered`). Keystrokes collapse into a
   single fill, and scroll ticks into the final position.

### Masked inputs

When rrweb masks an input (`maskAllInputs`, password fields), the recording
holds `********` instead of the value. The generator writes a placeholder and
a TODO instead of typing asterisks:

```ts
// TODO: this value was masked in the recording — replace with test data
await page.locator('input[name="password"]').fill('TODO_MASKED_VALUE');
```

### Tips for stable tests

- Add `data-testid` attributes to the elements users interact with. They
  always win.
- Generated tests are a starting point. Rename the test, replace masked
  values, and add assertions for what the journey should prove.
- Mouse moves are kept so hover menus work. Delete them if your flow doesn't
  need them.

## Contributing

Contributions are welcome! Read [CONTRIBUTING.md](CONTRIBUTING.md) for setup,
the project layout and how to add a framework. Please follow the
[Code of Conduct](CODE_OF_CONDUCT.md).

Found a security issue? See [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE) © Archish Thakkar
