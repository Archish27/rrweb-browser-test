import type { eventWithTime } from '@rrweb/types';
import { indent } from '../utils';
import {
  extractMobileActions,
  resourceIdLeaf,
  type MobileLocator,
} from '../mobile/shared';

const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/"/g, '\\"');

const matcher = (loc?: MobileLocator): string => {
  if (!loc) return `withContentDescription("TODO_add_content_description")`;
  switch (loc.strategy) {
    case 'id':
      return `withId(R.id.${resourceIdLeaf(loc.value)})`;
    case 'accessibility':
      return `withContentDescription("${esc(loc.value)}")`;
    case 'text':
      return `withText("${esc(loc.value)}")`;
  }
};

const swipeFn = (direction: 'up' | 'down' | 'left' | 'right') =>
  ({
    up: 'swipeUp',
    down: 'swipeDown',
    left: 'swipeLeft',
    right: 'swipeRight',
  })[direction];

/** Espresso (Kotlin) mobile test from a session recording. */
export const generateEspressoTests = (
  events: Array<eventWithTime | string>,
): string => {
  const actions = extractMobileActions(events);
  let code = '';

  code += `// Espresso (Kotlin) — generated from a session recording\n`;
  code += `@Test\n`;
  code += `fun replaySession() {\n`;

  actions.forEach((a) => {
    switch (a.kind) {
      case 'launch':
        code += `${indent(2)}// App launch is handled by ActivityScenarioRule\n`;
        break;
      case 'tap':
        code += `${indent(2)}onView(${matcher(a.locator)}).perform(click())\n`;
        break;
      case 'input':
        code += `${indent(2)}onView(${matcher(a.locator)}).perform(typeText("${esc(a.text)}"), closeSoftKeyboard())\n`;
        break;
      case 'swipe':
        code += `${indent(2)}onView(isRoot()).perform(${swipeFn(a.direction)}())\n`;
        break;
    }
  });

  code += `}\n`;
  return code;
};
