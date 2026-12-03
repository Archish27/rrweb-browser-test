---
'rrweb-browser-test': minor
---

Fix `[data-id="undefined"]` and wrong-element selectors in generated web tests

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
- Escape recorded values in the mobile generators: Kotlin `$` templates and
  invalid `R.id` names in Espresso, raw newlines in Appium, Detox and
  XCUITest, and unescaped quotes inside Appium `UiSelector` strings.
- Resolve mobile node ids against the snapshot that was live at the time,
  like the web generators.
- Accept events as JSON strings or as stored rows with stringified fields,
  in any order.
