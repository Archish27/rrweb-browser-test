import type { eventWithTime } from '@rrweb/types';
import type { Target } from '../selector';
import { MASKED_PLACEHOLDER, MASKED_VALUE_TODO, indent, q } from '../utils';
import { extractWebActions } from '../web/actions';

const locator = (t: Target): string =>
  t.withText
    ? `page.locator(${q(t.withText.css)}, { hasText: ${q(t.withText.text)} })`
    : `page.locator(${q(t.css)})`;

export const generatePlaywrightTests = (
  events: Array<eventWithTime | string>,
): string => {
  const i = indent(2);
  let code = '';

  code += `import { test, expect } from '@playwright/test';\n\n`;
  code += `test('TODO: name the test block', async ({ page }) => {\n`;

  extractWebActions(events).forEach((a) => {
    switch (a.kind) {
      case 'navigate':
        code += `${i}await page.goto(${q(a.href)});\n`;
        code += `${i}await expect(page).toHaveURL(${q(a.href)});\n`;
        break;
      case 'viewport':
        code += `${i}await page.setViewportSize({ width: ${a.width}, height: ${a.height} });\n`;
        code += `${i}await expect(page).toHaveViewportSize({ width: ${a.width}, height: ${a.height} });\n`;
        break;
      case 'mousemove':
        code += `${i}await page.mouse.move(${a.x}, ${a.y});\n`;
        break;
      case 'click':
        code += `${i}await ${locator(a.target)}.click();\n`;
        break;
      case 'dblclick':
        code += `${i}await ${locator(a.target)}.dblclick();\n`;
        break;
      case 'fill':
        if (a.masked) {
          code += `${i}${MASKED_VALUE_TODO}\n`;
          code += `${i}await ${locator(a.target)}.fill(${q(MASKED_PLACEHOLDER)});\n`;
        } else {
          code += `${i}await ${locator(a.target)}.fill(${q(a.value)});\n`;
          code += `${i}await expect(${locator(a.target)}).toHaveValue(${q(a.value)});\n`;
        }
        break;
      case 'check':
        // Custom checkboxes often hide the native <input>; force skips the
        // visibility check, and setChecked is a no-op if already in state.
        code += `${i}await ${locator(a.target)}.setChecked(${a.checked}, { force: true });\n`;
        code += `${i}await expect(${locator(a.target)}).toBeChecked({ checked: ${a.checked} });\n`;
        break;
      case 'select':
        if (a.masked) code += `${i}${MASKED_VALUE_TODO}\n`;
        code += `${i}await ${locator(a.target)}.selectOption(${q(a.masked ? MASKED_PLACEHOLDER : a.value)});\n`;
        break;
      case 'scroll':
        code += a.target
          ? `${i}await ${locator(a.target)}.evaluate((el) => el.scrollTo(${a.x}, ${a.y}));\n`
          : `${i}await page.evaluate(() => window.scrollTo(${a.x}, ${a.y}));\n`;
        break;
      case 'media':
        code += `${i}await ${locator(a.target)}.evaluate('(el) => el.${a.action}()');\n`;
        break;
      case 'seek':
        code += `${i}await ${locator(a.target)}.evaluate('(el) => { el.currentTime = ${a.currentTime}; }');\n`;
        break;
    }
  });

  code += `});\n`;
  return code;
};
