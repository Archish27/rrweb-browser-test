# Contributing

Thanks for helping out! Bug reports, fixes, new frameworks and docs are all
welcome.

## Setup

You need Node 18 or later. The version used in CI is in `.nvmrc`.

```sh
git clone https://github.com/Archish27/rrweb-browser-test.git
cd rrweb-browser-test
nvm use        # optional
npm install    # also builds dist/ via the prepare script
npm test
```

## Scripts

| Script                  | What it does                                     |
| ----------------------- | ------------------------------------------------ |
| `npm run dev`           | Vitest in watch mode                             |
| `npm test`              | Run the tests once                               |
| `npm run test:coverage` | Tests with a coverage report in `coverage/`      |
| `npm run lint`          | Type-check with `tsc` (strict)                   |
| `npm run format`        | Format with Prettier                             |
| `npm run build`         | Build ESM + CJS + types into `dist/` with tsup   |
| `npm run check-exports` | Verify the package resolves in every module mode |
| `npm run ci`            | Everything CI runs                               |

## Project layout

```
src/
  index.ts             public exports
  core.ts              generateBrowserTests: picks a generator
  types.ts             TestFramework, TestOptions
  mirror.ts            DomMirror: replays snapshots and mutations; normalizeEvents
  selector.ts          picks the element and builds a unique CSS selector
  web/actions.ts       events → ordered WebAction list (click, fill, check, …)
  playwright/ cypress/ puppeteer/ selenium/
                       render WebActions as code, one file per framework
  mobile/shared.ts     events → MobileAction list for the native frameworks
  appium/ espresso/ xcuitest/ detox/
                       render MobileActions as code
  test/fixtures.ts     helpers for building rrweb events in tests
example/               sample recording and a script that runs the generator
```

Everything that decides _what_ happened lives in `web/actions.ts` and
`selector.ts`. The framework folders decide only _how to write it_. A bug in
which element got picked belongs in the shared code. A bug in the syntax of
one framework's output belongs in that framework's file.

## Adding a web framework

1. Add the id to `TestFramework` and `TestOptions` in `src/types.ts`.
2. Create `src/<framework>/index.ts` that calls `extractWebActions(events)` and
   renders each `WebAction`. Copy an existing generator as a template.
   - Pass every recorded value through `q()` from `utils.ts`, so quotes and
     newlines can't break the output.
   - Use `target.withText` if the framework has a text-aware locator.
     Otherwise use `target.css`.
   - Handle every `WebAction` kind. TypeScript flags any you miss in the
     `switch`.
3. Wire it into `src/core.ts`.
4. Add it to the `WEB` list in `src/web/actions.test.ts`, which checks that
   every framework produces code that parses.
5. Add a row to the framework table in the README.

## Tests

Tests use [Vitest](https://vitest.dev) and build small recordings with the
helpers in `src/test/fixtures.ts`:

```ts
const events = [
  meta('https://example.com/'),
  snapshot(el(10, 'button', { 'data-testid': 'save' }, [txt(11, 'Save')])),
  click(10),
];
expect(generateBrowserTests(events)).toContain(
  `page.locator('button[data-testid="save"]').click()`,
);
```

Every bug fix should come with a test that fails without it.

> **Never commit real recordings.** rrweb captures page content, URLs and
> input values, which often include personal data. Reduce a bug to a
> synthetic recording built with the fixtures, or anonymise it completely.

## Changesets and releases

This repo uses [Changesets](https://github.com/changesets/changesets) for
versioning and the changelog. If your PR changes `src/`, add one:

```sh
npx changeset
```

Pick `patch` for fixes, `minor` for new features or changes to generated
output, and `major` for breaking API changes. Then describe the change for
users. The text goes into `CHANGELOG.md` as written.

PRs that only touch docs, CI or tests don't need a changeset. A maintainer
adds the `skip-changeset` label.

Releases are automated. After a merge to `main`, the release workflow opens a
"Version Packages" PR. Merging that PR publishes to npm with provenance and
creates a GitHub release.

## Pull requests

- Keep PRs focused. Open an issue first for large changes.
- Make sure `npm run ci` passes locally.
- For generator changes, paste a before/after snippet of the generated code in
  the PR description.
- Follow the [Code of Conduct](CODE_OF_CONDUCT.md).
