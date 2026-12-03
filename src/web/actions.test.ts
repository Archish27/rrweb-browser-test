import { describe, expect, test } from 'vitest';
import { generateBrowserTests } from '../core';
import { TestFramework } from '../types';
import {
  addNode,
  asApiRow,
  click,
  dblclick,
  el,
  focus,
  input,
  media,
  meta,
  removeNode,
  scroll,
  snapshot,
  txt,
} from '../test/fixtures';
import { extractWebActions } from './actions';

const WEB = [
  TestFramework.PLAYWRIGHT,
  TestFramework.CYPRESS,
  TestFramework.PUPPETEER,
  TestFramework.SELENIUM,
] as const;

/** Throws if `code` is not syntactically valid JavaScript. */
const parse = (code: string) => new Function(code.replace(/^import .*$/m, ''));

const kinds = (events: unknown[]) =>
  extractWebActions(events).map((a) => a.kind);

describe('node resolution', () => {
  test('ids reused by a later snapshot resolve to the node at event time', () => {
    const events = [
      meta('https://example.com/login'),
      snapshot(el(10, 'input', { placeholder: 'Email' })),
      focus(10),
      input(10, 'me@example.com'),
      meta('https://example.com/home'),
      // Same id, different element, after a page load.
      snapshot(el(10, 'div', { class: 'banner' })),
    ];
    const code = generateBrowserTests(events, { framework: 'playwright' });
    expect(code).toContain(
      `page.locator('input[placeholder="Email"]').fill('me@example.com')`,
    );
    expect(code).not.toContain('undefined');
  });

  test('elements added by mutations after the snapshot are found', () => {
    const events = [
      meta(),
      snapshot(el(10, 'div', { id: 'app' })),
      addNode(10, el(20, 'input', { name: 'search' })),
      focus(20),
      input(20, 'hello'),
    ];
    const code = generateBrowserTests(events, { framework: 'playwright' });
    expect(code).toContain(
      `page.locator('input[name="search"]').fill('hello')`,
    );
  });

  test('removed nodes no longer count against uniqueness', () => {
    const events = [
      meta(),
      snapshot(
        el(10, 'button', { class: 'save' }, [txt(11, 'Save')]),
        el(12, 'button', { class: 'save' }, [txt(13, 'Save')]),
      ),
      removeNode(3, 12),
      click(10),
    ];
    const code = generateBrowserTests(events, { framework: 'playwright' });
    expect(code).toContain(`page.locator('button.save').click()`);
  });

  test('never emits the old [data-id="undefined"] selector', () => {
    const events = [
      meta(),
      snapshot(el(10, 'div', {}, [el(11, 'input', {})])),
      focus(11),
      input(11, 'x'),
      scroll(10, 0, 50),
    ];
    for (const framework of WEB) {
      const code = generateBrowserTests(events, { framework });
      expect(code).not.toMatch(/undefined|data-id=/);
    }
  });
});

describe('selectors', () => {
  test('a click on an icon inside a button targets the button', () => {
    const events = [
      meta(),
      snapshot(
        el(10, 'button', { 'data-testid': 'open-menu' }, [
          el(11, 'svg', {}, [el(12, 'path', { d: 'M0' }, [], true)], true),
        ]),
      ),
      click(12),
    ];
    const code = generateBrowserTests(events, { framework: 'playwright' });
    expect(code).toContain(
      `page.locator('button[data-testid="open-menu"]').click()`,
    );
  });

  test('ambiguous elements fall back to their text', () => {
    const events = [
      meta(),
      snapshot(
        el(10, 'div', { class: 'list-item' }, [txt(11, 'Past hour')]),
        el(12, 'div', { class: 'list-item' }, [txt(13, 'Past day')]),
      ),
      click(12),
    ];
    expect(generateBrowserTests(events, { framework: 'playwright' })).toContain(
      `page.locator('div.list-item', { hasText: 'Past day' }).click()`,
    );
    expect(generateBrowserTests(events, { framework: 'cypress' })).toContain(
      `cy.contains('div.list-item', 'Past day').click()`,
    );
    // No text-aware CSS in Puppeteer/Selenium: a structural path instead.
    expect(generateBrowserTests(events, { framework: 'puppeteer' })).toContain(
      `page.click('div.list-item:nth-of-type(2)')`,
    );
  });

  test('state and hashed classes are ignored', () => {
    const events = [
      meta(),
      snapshot(el(10, 'div', { class: 'menu is-open active css-1x2y3z' })),
      click(10),
    ];
    expect(generateBrowserTests(events, { framework: 'playwright' })).toContain(
      `page.locator('div.menu').click()`,
    );
  });

  test('generated ids are skipped, ids with special characters are quoted', () => {
    const events = [
      meta(),
      snapshot(
        el(10, 'button', { id: ':r1a:', 'aria-label': 'Close' }),
        el(11, 'input', { id: 'checkbox-0 (UNSET)', type: 'text' }),
      ),
      click(10),
      click(11),
    ];
    const code = generateBrowserTests(events, { framework: 'playwright' });
    expect(code).toContain(`page.locator('button[aria-label="Close"]')`);
    expect(code).toContain(`page.locator('input[id="checkbox-0 (UNSET)"]')`);
  });
});

describe('inputs', () => {
  test('programmatic value changes (no focus or click) are not replayed', () => {
    const events = [
      meta(),
      snapshot(el(10, 'input', { placeholder: 'Start time' })),
      input(10, '08:54 AM'),
    ];
    expect(kinds(events)).not.toContain('fill');
  });

  test('rrweb userTriggered overrides the focus heuristic', () => {
    const events = [
      meta(),
      snapshot(el(10, 'input', { name: 'q' })),
      {
        ...input(10, 'typed'),
        data: { ...input(10, 'typed').data, userTriggered: true },
      },
    ];
    expect(kinds(events)).toContain('fill');
  });

  test('keystrokes collapse into the final value', () => {
    const events = [
      meta(),
      snapshot(el(10, 'input', { name: 'q' })),
      focus(10),
      input(10, 'h'),
      input(10, 'he'),
      input(10, 'hel'),
    ];
    const fills = extractWebActions(events).filter((a) => a.kind === 'fill');
    expect(fills).toHaveLength(1);
    expect(fills[0]).toMatchObject({ value: 'hel' });
  });

  test('masked values become a TODO instead of literal asterisks', () => {
    const events = [
      meta(),
      snapshot(el(10, 'input', { type: 'password', name: 'pw' })),
      focus(10),
      input(10, '********'),
    ];
    const code = generateBrowserTests(events, { framework: 'playwright' });
    expect(code).toContain('TODO: this value was masked');
    expect(code).toContain(`.fill('TODO_MASKED_VALUE')`);
    expect(code).not.toContain('********');
    expect(code).not.toContain('toHaveValue');
  });

  test('checkboxes toggled through their label become setChecked', () => {
    const events = [
      meta(),
      snapshot(
        el(10, 'label', {}, [
          el(11, 'input', { type: 'checkbox', id: 'remember' }),
          txt(12, 'Remember me'),
        ]),
      ),
      click(10),
      input(11, 'on', true),
    ];
    const code = generateBrowserTests(events, { framework: 'playwright' });
    expect(code).toContain(
      `page.locator('input#remember').setChecked(true, { force: true })`,
    );
    expect(code).not.toContain(`fill('on')`);
  });

  test('quotes, backslashes and newlines are escaped', () => {
    const value = `it's a "test" \\ with\nnewline`;
    const events = [
      meta(`https://example.com/?q=it's`),
      snapshot(el(10, 'textarea', { name: 'note' })),
      focus(10),
      input(10, value),
    ];
    for (const framework of WEB) {
      const code = generateBrowserTests(events, { framework });
      expect(() => parse(code), framework).not.toThrow();
    }
  });

  test('selenium declares one element per input without redeclaring', () => {
    const events = [
      meta(),
      snapshot(el(10, 'input', { name: 'a' }), el(11, 'input', { name: 'b' })),
      focus(10),
      input(10, '1'),
      focus(11),
      input(11, '2'),
    ];
    const code = generateBrowserTests(events, { framework: 'selenium' });
    expect(() => parse(code)).not.toThrow();
  });
});

describe('other events', () => {
  test('scrolls at x=0 are kept; document scrolls use window', () => {
    const events = [
      meta(),
      snapshot(el(10, 'div', { class: 'list' })),
      scroll(10, 0, 300),
      scroll(1, 0, 900),
    ];
    const code = generateBrowserTests(events, { framework: 'playwright' });
    expect(code).toContain(
      `page.locator('div.list').evaluate((el) => el.scrollTo(0, 300))`,
    );
    expect(code).toContain(`page.evaluate(() => window.scrollTo(0, 900))`);
  });

  test('a double-click replaces its two click events', () => {
    const events = [
      meta(),
      snapshot(el(10, 'span', { class: 'cell' })),
      click(10),
      click(10),
      dblclick(10),
    ];
    expect(kinds(events)).toEqual(['navigate', 'viewport', 'dblclick']);
  });

  test('media play (enum value 0) is emitted as a method call', () => {
    const events = [
      meta(),
      snapshot(el(10, 'video', { id: 'intro' })),
      media(10, 0),
      media(10, 2, 12.5),
    ];
    const code = generateBrowserTests(events, { framework: 'puppeteer' });
    expect(code).toContain(`page.$eval('video#intro', (el) => el.play())`);
    expect(code).toContain('el.currentTime = 12.5');
  });

  test('repeated Meta events for the same page do not navigate twice', () => {
    const events = [meta(), meta(), snapshot(), snapshot()];
    expect(kinds(events)).toEqual(['navigate', 'viewport']);
  });
});

describe('input formats', () => {
  test('accepts stringified rows and JSON strings, in any order', () => {
    const events = [
      meta(),
      snapshot(el(10, 'button', { 'data-testid': 'go' })),
      click(10),
    ];
    const rows = [...events].reverse().map((e) => asApiRow(e as any));
    const strings = events.map((e) => JSON.stringify(e));
    for (const source of [rows, strings]) {
      expect(kinds(source as any)).toEqual(['navigate', 'viewport', 'click']);
    }
  });

  test('every web framework produces parseable code', () => {
    const events = [
      meta(),
      snapshot(
        el(10, 'button', { 'data-testid': 'go' }),
        el(11, 'select', { name: 'country' }),
        el(12, 'input', { type: 'range', name: 'volume' }),
      ),
      click(10),
      focus(11),
      input(11, 'IN'),
      focus(12),
      input(12, '40'),
      scroll(1, 0, 10),
    ];
    for (const framework of WEB) {
      expect(
        () => parse(generateBrowserTests(events, { framework })),
        framework,
      ).not.toThrow();
    }
  });
});
