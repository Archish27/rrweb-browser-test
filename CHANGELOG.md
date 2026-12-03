# rrweb-browser-test

## 2.3.0

### Minor Changes

- b2bffe6: Fix `[data-id="undefined"]` and wrong-element selectors in generated web tests

  - Resolve every node id against the DOM as it was when the event fired. rrweb
    restarts ids on each page load and adds most elements through Mutation
    events, but the generators flattened every FullSnapshot into one map and
    ignored mutations, so inputs, scrolls and media events either resolved to
    nothing (`[data-id="undefined"]`) or to an unrelated element from another
    page.
  - Build selectors from stable attributes (`data-testid`, non-generated `id`,
    `name`, `placeholder`, `aria-label`, `href`), checked for uniqueness, then
    fall back to text (`hasText` / `cy.contains`), an anchored ancestor, or an
    `:nth-of-type` path. Clicks on icons and inner spans target the enclosing
    button, link or control. Hashed and state classes (`css-1x2y`, `active`,
    `is-open`) are ignored.
  - Skip input events the user didn't cause (React/antd setting values) unless
    the element was focused or clicked, or rrweb marks it `userTriggered`.
    Collapse keystrokes into one fill.
  - Render checkboxes and radios as check/uncheck, `<select>` as select, and
    slider/picker inputs by setting their value. Masked values (`****`) become a
    TODO placeholder instead of literal asterisks.
  - Fix scrolls at `x = 0` being dropped, the invalid Playwright
    `page.mouse.wheel(() => …)` call, `MediaInteraction` emitting `el.0()`,
    Selenium redeclaring `const input`, and unescaped quotes breaking the
    generated file.
  - Escape recorded values in the mobile generators: Kotlin `# rrweb-browser-test templates and
invalid `R.id`names in Espresso, raw newlines in Appium, Detox and
XCUITest, and unescaped quotes inside Appium`UiSelector` strings.
  - Resolve mobile node ids against the snapshot that was live at the time,
    like the web generators.
  - Accept events as JSON strings or as stored rows with stringified fields,
    in any order.

## 2.2.0

### Minor Changes

- ac0b3b1: Add mobile test framework generators and fix selector/event handling

  - Add Appium, Espresso, XCUITest and Detox generators, backed by a shared
    `src/mobile/shared.ts` helper, plus a `MOBILE_FRAMEWORKS` export for
    distinguishing native-app targets from browser ones.
  - Export the `TestOptions` type from the package entrypoint.
  - Fix `IncrementalSource.MouseMove || IncrementalSource.TouchMove` in the
    switch statements of every web generator — the `||` collapsed to a single
    case, so touch-move events were never handled.
  - Replace ad-hoc `tag.class` selector building with a shared `cssSelector`
    helper that prefers `id`, handles multiple space-separated classes, escapes
    classes that aren't valid bare selectors, and never emits `tag.undefined`.

## 2.1.4

### Patch Changes

- 25667dc: :art: Removed console log line

## 2.1.3

### Patch Changes

- ab9f474: indent fixes

## 2.1.2

### Patch Changes

- 105d878: :bug: fix in generating click tests

## 2.1.1

### Patch Changes

- 39e5ed9: Bug fix for generating tests

## 2.1.0

### Minor Changes

- 5ecdf00: :sparle: Support for puppeteer, cypress and selenium

## 2.0.1

### Patch Changes

- 76f7ce2: Exporting browser test function

## 2.0.0

### Major Changes

- e5ae4fa: :sparkle: Playwright auto-generation script code from rrweb events"

## 1.0.1

### Patch Changes

- 39106c0: Initial release
