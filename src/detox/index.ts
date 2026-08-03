import type { eventWithTime } from '@rrweb/types';
import { indent } from '../utils';
import { extractMobileActions, type MobileLocator } from '../mobile/shared';

const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/'/g, "\\'");

const matcher = (loc?: MobileLocator): string => {
  if (!loc) return `by.id('TODO_add_testID')`;
  switch (loc.strategy) {
    case 'id':
      return `by.id('${esc(loc.value)}')`;
    case 'accessibility':
      return `by.label('${esc(loc.value)}')`;
    case 'text':
      return `by.text('${esc(loc.value)}')`;
  }
};

/** Detox (JavaScript) mobile test from a session recording. */
export const generateDetoxTests = (
  events: Array<eventWithTime | string>,
): string => {
  const actions = extractMobileActions(events);
  let code = '';

  code += `// Detox — generated from a session recording\n`;
  code += `describe('replayed session', () => {\n`;
  code += `${indent(2)}it('replays the recorded user flow', async () => {\n`;

  actions.forEach((a) => {
    switch (a.kind) {
      case 'launch':
        code += `${indent(4)}await device.launchApp({ newInstance: true });\n`;
        break;
      case 'tap':
        code += `${indent(4)}await element(${matcher(a.locator)}).tap();\n`;
        break;
      case 'input':
        code += `${indent(4)}await element(${matcher(a.locator)}).typeText('${esc(a.text)}');\n`;
        break;
      case 'swipe':
        code += `${indent(4)}await element(by.id('scrollView')).swipe('${a.direction}');\n`;
        break;
    }
  });

  code += `${indent(2)}});\n`;
  code += `});\n`;
  return code;
};
