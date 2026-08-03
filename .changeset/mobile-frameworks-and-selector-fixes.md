---
'rrweb-browser-test': minor
---

Add mobile test framework generators and fix selector/event handling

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
