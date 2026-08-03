# rrweb-browser-test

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
