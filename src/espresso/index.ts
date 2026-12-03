import type { eventWithTime } from '@rrweb/types';
import { indent, kotlinString } from '../utils';
import {
  extractMobileActions,
  resourceIdLeaf,
  type MobileLocator,
} from '../mobile/shared';

const matcher = (loc?: MobileLocator): string => {
  if (!loc) return `withContentDescription("TODO_add_content_description")`;
  switch (loc.strategy) {
    case 'id': {
      // R.id.<leaf> only for a valid identifier; anything else by name.
      const leaf = resourceIdLeaf(loc.value);
      return /^[A-Za-z_][A-Za-z0-9_]*$/.test(leaf)
        ? `withId(R.id.${leaf})`
        : `withResourceName(${kotlinString(leaf)})`;
    }
    case 'accessibility':
      return `withContentDescription(${kotlinString(loc.value)})`;
    case 'text':
      return `withText(${kotlinString(loc.value)})`;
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
        code += `${indent(2)}onView(${matcher(a.locator)}).perform(typeText(${kotlinString(a.text)}), closeSoftKeyboard())\n`;
        break;
      case 'swipe':
        code += `${indent(2)}onView(isRoot()).perform(${swipeFn(a.direction)}())\n`;
        break;
    }
  });

  code += `}\n`;
  return code;
};
