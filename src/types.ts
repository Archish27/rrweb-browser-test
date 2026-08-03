export type TestOptions = {
  framework:
    | 'playwright'
    | 'puppeteer'
    | 'cypress'
    | 'selenium'
    | 'appium'
    | 'espresso'
    | 'xcuitest'
    | 'detox';
};

export type SerializedNodeWithId = {
  id: number;
  tagName?: string;
  attributes?: Record<string, any>;
  childNodes?: SerializedNodeWithId[];
};

export const TestFramework = {
  PLAYWRIGHT: 'playwright',
  PUPPETEER: 'puppeteer',
  CYPRESS: 'cypress',
  SELENIUM: 'selenium',
  APPIUM: 'appium',
  ESPRESSO: 'espresso',
  XCUITEST: 'xcuitest',
  DETOX: 'detox',
} as const;

/** Frameworks that target native mobile apps (vs. web browsers). */
export const MOBILE_FRAMEWORKS = [
  'appium',
  'espresso',
  'xcuitest',
  'detox',
] as const;
