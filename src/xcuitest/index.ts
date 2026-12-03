import type { eventWithTime } from '@rrweb/types';
import { indent, swiftString } from '../utils';
import { extractMobileActions, type MobileLocator } from '../mobile/shared';

/** Swift XCUIElement query for a tap target. */
const tapTarget = (loc?: MobileLocator): string => {
  if (!loc) return `app.buttons["TODO_add_accessibility_identifier"]`;
  if (loc.strategy === 'text')
    return `app.staticTexts[${swiftString(loc.value)}]`;
  return `app.buttons[${swiftString(loc.value)}]`;
};

const inputTarget = (loc?: MobileLocator): string => {
  if (!loc) return `app.textFields["TODO_add_accessibility_identifier"]`;
  return `app.textFields[${swiftString(loc.value)}]`;
};

const swipeFn = (direction: 'up' | 'down' | 'left' | 'right') =>
  ({
    up: 'swipeUp',
    down: 'swipeDown',
    left: 'swipeLeft',
    right: 'swipeRight',
  })[direction];

/** XCUITest (Swift) mobile test from a session recording. */
export const generateXcuiTests = (
  events: Array<eventWithTime | string>,
): string => {
  const actions = extractMobileActions(events);
  let code = '';

  code += `// XCUITest (Swift) — generated from a session recording\n`;
  code += `func testReplaySession() {\n`;
  code += `${indent(2)}let app = XCUIApplication()\n`;
  code += `${indent(2)}app.launch()\n`;

  actions.forEach((a) => {
    switch (a.kind) {
      case 'launch':
        break; // already launched above
      case 'tap':
        code += `${indent(2)}${tapTarget(a.locator)}.tap()\n`;
        break;
      case 'input':
        code += `${indent(2)}${inputTarget(a.locator)}.tap()\n`;
        code += `${indent(2)}${inputTarget(a.locator)}.typeText(${swiftString(a.text)})\n`;
        break;
      case 'swipe':
        code += `${indent(2)}app.${swipeFn(a.direction)}()\n`;
        break;
    }
  });

  code += `}\n`;
  return code;
};
