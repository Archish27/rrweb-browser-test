import type { eventWithTime } from '@rrweb/types';
import { doubleQuoted, indent, q } from '../utils';
import { extractMobileActions, type MobileLocator } from '../mobile/shared';

const selector = (loc?: MobileLocator): string => {
  if (!loc) return `$('~TODO_add_accessibility_id')`;
  switch (loc.strategy) {
    case 'id':
      return `$(${q(`android=new UiSelector().resourceId(${doubleQuoted(loc.value)})`)})`;
    case 'accessibility':
      return `$(${q(`~${loc.value}`)})`;
    case 'text':
      return `$(${q(`android=new UiSelector().text(${doubleQuoted(loc.value)})`)})`;
  }
};

/** Appium (WebdriverIO) mobile test from a session recording. */
export const generateAppiumTests = (
  events: Array<eventWithTime | string>,
): string => {
  const actions = extractMobileActions(events);
  let code = '';

  code += `// Appium + WebdriverIO — generated from a session recording\n`;
  code += `describe('replayed session', () => {\n`;
  code += `${indent(2)}it('replays the recorded user flow', async () => {\n`;

  actions.forEach((a) => {
    switch (a.kind) {
      case 'launch':
        code += `${indent(4)}await driver.launchApp();\n`;
        break;
      case 'tap':
        code += `${indent(4)}await ${selector(a.locator)}.click();\n`;
        break;
      case 'input':
        code += `${indent(4)}await ${selector(a.locator)}.setValue(${q(a.text)});\n`;
        break;
      case 'swipe':
        code += `${indent(4)}await driver.execute('mobile: swipeGesture', { direction: '${a.direction}', percent: 0.75 });\n`;
        break;
    }
  });

  code += `${indent(2)}});\n`;
  code += `});\n`;
  return code;
};
