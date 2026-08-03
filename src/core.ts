import type { eventWithTime } from '@rrweb/types';
import { generateAppiumTests } from './appium';
import { generateCypressTests } from './cypress';
import { generateDetoxTests } from './detox';
import { generateEspressoTests } from './espresso';
import { generatePlaywrightTests } from './playwright';
import { generatePuppeteerTests } from './puppeteer';
import { generateSeleniumTests } from './selenium';
import { generateXcuiTests } from './xcuitest';
import { TestFramework, type TestOptions } from './types';

const generateTests = (
  events: Array<eventWithTime | string>,
  options?: TestOptions,
): string => {
  switch (options?.framework) {
    case TestFramework.PLAYWRIGHT:
      return generatePlaywrightTests(events);
    case TestFramework.CYPRESS:
      return generateCypressTests(events);
    case TestFramework.SELENIUM:
      return generateSeleniumTests(events);
    case TestFramework.PUPPETEER:
      return generatePuppeteerTests(events);
    case TestFramework.APPIUM:
      return generateAppiumTests(events);
    case TestFramework.ESPRESSO:
      return generateEspressoTests(events);
    case TestFramework.XCUITEST:
      return generateXcuiTests(events);
    case TestFramework.DETOX:
      return generateDetoxTests(events);
    default:
      return generatePlaywrightTests(events);
  }
};

export const generateBrowserTests = (
  events: Array<eventWithTime | string>,
  options?: TestOptions,
): string => {
  return generateTests(events, options);
};
