import { describe, expect, test } from 'vitest';
import { generateBrowserTests } from '../core';
import { click, el, focus, input, meta, snapshot } from '../test/fixtures';
import { kotlinString, q, swiftString } from '../utils';

const hostile = `a"b'c\\d\n$\{x}\\(y)`;

describe('string literal helpers', () => {
  test('q round-trips through JavaScript', () => {
    expect(new Function(`return ${q(hostile)}`)()).toBe(hostile);
  });

  test('kotlinString escapes template markers and newlines', () => {
    const out = kotlinString(hostile);
    expect(out).toBe(`"a\\"b'c\\\\d\\n\\$\{x}\\\\(y)"`);
    expect(out).not.toMatch(/[^\\]\$\{/);
  });

  test('swiftString neutralises \\( interpolation', () => {
    expect(swiftString(hostile)).toBe(`"a\\"b'c\\\\d\\n$\{x}\\\\(y)"`);
  });
});

describe('mobile generators escape recorded values', () => {
  const events = [
    meta('app://main'),
    snapshot(
      el(10, 'button', { 'content-desc': hostile }),
      el(11, 'input', { 'resource-id': 'com.app:id/bad id!' }),
    ),
    click(10),
    focus(11),
    input(11, hostile),
  ];

  test('appium and detox output parses as JavaScript', () => {
    for (const framework of ['appium', 'detox'] as const) {
      const code = generateBrowserTests(events, { framework });
      expect(() => new Function(code), framework).not.toThrow();
    }
  });

  test('espresso never emits a raw `${` or an invalid R.id', () => {
    const code = generateBrowserTests(events, { framework: 'espresso' });
    expect(code).not.toMatch(/[^\\]\$\{x\}/);
    expect(code).toContain('withResourceName("bad id!")');
  });

  test('no generator emits a raw newline inside a string', () => {
    for (const framework of [
      'appium',
      'detox',
      'espresso',
      'xcuitest',
    ] as const) {
      const code = generateBrowserTests(events, { framework });
      expect(code, framework).not.toMatch(/\n\$\{x\}/);
    }
  });
});
