import { expect, test } from 'vitest';
import { click, el, meta, snapshot, txt } from '../test/fixtures';
import { extractMobileActions } from './shared';

test('taps resolve against the snapshot that was live at the time', () => {
  const events = [
    meta('app://login'),
    snapshot(el(10, 'button', { 'resource-id': 'com.app:id/login' })),
    click(10),
    meta('app://home'),
    snapshot(el(10, 'text', {}, [txt(11, 'Welcome')])),
    click(10),
  ];
  const taps = extractMobileActions(events).filter((a) => a.kind === 'tap');
  expect(taps.map((t) => t.kind === 'tap' && t.locator)).toEqual([
    { strategy: 'id', value: 'com.app:id/login' },
    { strategy: 'text', value: 'Welcome' },
  ]);
});
