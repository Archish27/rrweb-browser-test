import type { eventWithTime } from '@rrweb/types';
import {
  MASKED_PLACEHOLDER,
  MASKED_VALUE_TODO,
  indent,
  isScriptValueInput,
  q,
} from '../utils';
import { extractWebActions } from '../web/actions';

export const generatePuppeteerTests = (
  events: Array<eventWithTime | string>,
): string => {
  const i = indent(4);
  let code = '';

  code += `const puppeteer = require('puppeteer');\n\n`;
  code += `describe('TODO: name the test block', () => {\n`;
  code += `${indent(2)}let browser, page;\n\n`;
  code += `${indent(2)}beforeAll(async () => {\n`;
  code += `${i}browser = await puppeteer.launch();\n`;
  code += `${i}page = await browser.newPage();\n`;
  code += `${indent(2)}});\n\n`;
  code += `${indent(2)}afterAll(async () => {\n`;
  code += `${i}await browser.close();\n`;
  code += `${indent(2)}});\n\n`;
  code += `${indent(2)}test('TODO: name the test case', async () => {\n`;

  extractWebActions(events).forEach((a) => {
    switch (a.kind) {
      case 'navigate':
        code += `${i}await page.goto(${q(a.href)});\n`;
        code += `${i}expect(page.url()).toBe(${q(a.href)});\n`;
        break;
      case 'viewport':
        code += `${i}await page.setViewport({ width: ${a.width}, height: ${a.height} });\n`;
        break;
      case 'mousemove':
        code += `${i}await page.mouse.move(${a.x}, ${a.y});\n`;
        break;
      case 'click':
        code += `${i}await page.click(${q(a.target.css)});\n`;
        break;
      case 'dblclick':
        code += `${i}await page.click(${q(a.target.css)}, { clickCount: 2 });\n`;
        break;
      case 'fill': {
        const sel = q(a.target.css);
        const value = a.masked ? MASKED_PLACEHOLDER : a.value;
        if (a.masked) code += `${i}${MASKED_VALUE_TODO}\n`;
        if (isScriptValueInput(a.target)) {
          code += `${i}await page.$eval(${sel}, (el, v) => { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); }, ${q(value)});\n`;
        } else {
          // Select the existing text so typing replaces it.
          code += `${i}await page.click(${sel}, { clickCount: 3 });\n`;
          code += `${i}await page.keyboard.press('Backspace');\n`;
          if (value) code += `${i}await page.type(${sel}, ${q(value)});\n`;
        }
        break;
      }
      case 'check':
        // DOM click: works even when a custom checkbox hides the <input>.
        code += `${i}await page.$eval(${q(a.target.css)}, (el) => { if (el.checked !== ${a.checked}) el.click(); });\n`;
        break;
      case 'select':
        if (a.masked) code += `${i}${MASKED_VALUE_TODO}\n`;
        code += `${i}await page.select(${q(a.target.css)}, ${q(a.masked ? MASKED_PLACEHOLDER : a.value)});\n`;
        break;
      case 'scroll':
        code += a.target
          ? `${i}await page.$eval(${q(a.target.css)}, (el) => el.scrollTo(${a.x}, ${a.y}));\n`
          : `${i}await page.evaluate(() => window.scrollTo(${a.x}, ${a.y}));\n`;
        break;
      case 'media':
        code += `${i}await page.$eval(${q(a.target.css)}, (el) => el.${a.action}());\n`;
        break;
      case 'seek':
        code += `${i}await page.$eval(${q(a.target.css)}, (el) => { el.currentTime = ${a.currentTime}; });\n`;
        break;
    }
  });

  code += `${indent(2)}});\n`;
  code += `});\n`;
  return code;
};
