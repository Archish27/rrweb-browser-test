// Generate a test from a recording.
//
//   npm run build
//   node example/generate.mjs [events.json] [framework]
//
// framework: playwright (default), cypress, puppeteer, selenium,
//            appium, espresso, xcuitest, detox
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { generateBrowserTests } from '../dist/index.js';

const [
  file = fileURLToPath(new URL('./events.json', import.meta.url)),
  framework = 'playwright',
] = process.argv.slice(2);

const events = JSON.parse(readFileSync(file, 'utf8'));
console.log(generateBrowserTests(events, { framework }));
