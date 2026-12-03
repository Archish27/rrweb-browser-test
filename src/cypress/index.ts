import type { eventWithTime } from '@rrweb/types';
import type { Target } from '../selector';
import {
  MASKED_PLACEHOLDER,
  MASKED_VALUE_TODO,
  indent,
  isScriptValueInput,
  q,
} from '../utils';
import { extractWebActions } from '../web/actions';

const get = (t: Target): string =>
  t.withText
    ? `cy.contains(${q(t.withText.css)}, ${q(t.withText.text)})`
    : `cy.get(${q(t.css)})`;

/** `cy.type` treats `{…}` as key sequences; `{{}` types a literal `{`. */
const typeText = (v: string) => v.replace(/\{/g, '{{}');

export const generateCypressTests = (
  events: Array<eventWithTime | string>,
): string => {
  const i = indent(4);
  let code = '';

  code += `describe('TODO: name the test block', () => {\n`;
  code += `  it('TODO: name the test case', () => {\n`;

  extractWebActions(events).forEach((a) => {
    switch (a.kind) {
      case 'navigate':
        code += `${i}cy.visit(${q(a.href)});\n`;
        code += `${i}cy.url().should('include', ${q(a.href)});\n`;
        break;
      case 'viewport':
        code += `${i}cy.viewport(${a.width}, ${a.height});\n`;
        break;
      case 'mousemove':
        code += `${i}cy.get('body').trigger('mousemove', { clientX: ${a.x}, clientY: ${a.y} });\n`;
        break;
      case 'click':
        code += `${i}${get(a.target)}.click();\n`;
        break;
      case 'dblclick':
        code += `${i}${get(a.target)}.dblclick();\n`;
        break;
      case 'fill': {
        const value = a.masked ? MASKED_PLACEHOLDER : a.value;
        if (a.masked) code += `${i}${MASKED_VALUE_TODO}\n`;
        if (isScriptValueInput(a.target)) {
          code += `${i}${get(a.target)}.invoke('val', ${q(value)}).trigger('input').trigger('change');\n`;
        } else if (value === '') {
          code += `${i}${get(a.target)}.clear();\n`;
        } else {
          code += `${i}${get(a.target)}.clear().type(${q(typeText(value))});\n`;
        }
        if (!a.masked)
          code += `${i}${get(a.target)}.should('have.value', ${q(value)});\n`;
        break;
      }
      case 'check':
        code += `${i}${get(a.target)}.${a.checked ? 'check' : 'uncheck'}({ force: true });\n`;
        break;
      case 'select':
        if (a.masked) code += `${i}${MASKED_VALUE_TODO}\n`;
        code += `${i}${get(a.target)}.select(${q(a.masked ? MASKED_PLACEHOLDER : a.value)});\n`;
        break;
      case 'scroll':
        code += a.target
          ? `${i}${get(a.target)}.scrollTo(${a.x}, ${a.y});\n`
          : `${i}cy.scrollTo(${a.x}, ${a.y});\n`;
        break;
      case 'media':
        code += `${i}${get(a.target)}.then(($el) => $el[0].${a.action}());\n`;
        break;
      case 'seek':
        code += `${i}${get(a.target)}.then(($el) => { $el[0].currentTime = ${a.currentTime}; });\n`;
        break;
    }
  });

  code += `  });\n`;
  code += `});\n`;
  return code;
};
