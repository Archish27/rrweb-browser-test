import type { eventWithTime } from '@rrweb/types';
import {
  MASKED_PLACEHOLDER,
  MASKED_VALUE_TODO,
  indent,
  isScriptValueInput,
  q,
} from '../utils';
import { extractWebActions } from '../web/actions';

const find = (css: string) => `await driver.findElement(By.css(${q(css)}))`;

const SET_VALUE_SCRIPT = q(
  "arguments[0].value = arguments[1]; arguments[0].dispatchEvent(new Event('input', { bubbles: true })); arguments[0].dispatchEvent(new Event('change', { bubbles: true }));",
);

export const generateSeleniumTests = (
  events: Array<eventWithTime | string>,
): string => {
  const i = indent(4);
  let code = '';

  code += `const { Builder, By, until } = require('selenium-webdriver');\n\n`;
  code += `describe('TODO: name the test block', () => {\n`;
  code += `${indent(2)}let driver;\n\n`;
  code += `${indent(2)}beforeAll(async () => {\n`;
  code += `${i}driver = await new Builder().forBrowser('chrome').build();\n`;
  code += `${indent(2)}});\n\n`;
  code += `${indent(2)}afterAll(async () => {\n`;
  code += `${i}await driver.quit();\n`;
  code += `${indent(2)}});\n\n`;
  code += `${indent(2)}test('TODO: name the test case', async () => {\n`;

  extractWebActions(events).forEach((a) => {
    switch (a.kind) {
      case 'navigate':
        code += `${i}await driver.get(${q(a.href)});\n`;
        code += `${i}await driver.wait(until.urlIs(${q(a.href)}), 5000);\n`;
        break;
      case 'viewport':
        code += `${i}await driver.manage().window().setRect({ width: ${a.width}, height: ${a.height} });\n`;
        break;
      case 'mousemove':
        code += `${i}await driver.actions().move({ x: ${a.x}, y: ${a.y} }).perform();\n`;
        break;
      case 'click':
        code += `${i}${find(a.target.css)}.click();\n`;
        break;
      case 'dblclick':
        code += `${i}await driver.actions().doubleClick(${find(a.target.css)}).perform();\n`;
        break;
      case 'fill': {
        const value = a.masked ? MASKED_PLACEHOLDER : a.value;
        if (a.masked) code += `${i}${MASKED_VALUE_TODO}\n`;
        if (isScriptValueInput(a.target)) {
          code += `${i}await driver.executeScript(${SET_VALUE_SCRIPT}, ${find(a.target.css)}, ${q(value)});\n`;
        } else {
          // Block scope: each input gets its own `el`.
          code += `${i}{\n`;
          code += `${i}  const el = ${find(a.target.css)};\n`;
          code += `${i}  await el.clear();\n`;
          if (value) code += `${i}  await el.sendKeys(${q(value)});\n`;
          code += `${i}}\n`;
        }
        break;
      }
      case 'check':
        code += `${i}await driver.executeScript('if (arguments[0].checked !== arguments[1]) arguments[0].click();', ${find(a.target.css)}, ${a.checked});\n`;
        break;
      case 'select':
        if (a.masked) code += `${i}${MASKED_VALUE_TODO}\n`;
        code += `${i}await driver.executeScript(${SET_VALUE_SCRIPT}, ${find(a.target.css)}, ${q(a.masked ? MASKED_PLACEHOLDER : a.value)});\n`;
        break;
      case 'scroll':
        code += a.target
          ? `${i}await driver.executeScript('arguments[0].scrollTo(arguments[1], arguments[2]);', ${find(a.target.css)}, ${a.x}, ${a.y});\n`
          : `${i}await driver.executeScript('window.scrollTo(arguments[0], arguments[1]);', ${a.x}, ${a.y});\n`;
        break;
      case 'media':
        code += `${i}await driver.executeScript('arguments[0].${a.action}();', ${find(a.target.css)});\n`;
        break;
      case 'seek':
        code += `${i}await driver.executeScript('arguments[0].currentTime = arguments[1];', ${find(a.target.css)}, ${a.currentTime});\n`;
        break;
    }
  });

  code += `${indent(2)}});\n`;
  code += `});\n`;
  return code;
};
