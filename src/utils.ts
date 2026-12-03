export const indent = (level: number) => ' '.repeat(level);

/**
 * Render `value` as a single-quoted JavaScript string literal. Every value
 * that came from a recording (URLs, selectors, typed text) goes through this
 * so quotes, backslashes and newlines can't break the generated file.
 */
export const q = (value: string): string =>
  `'${value
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/\n/g, '\\n')
    .replace(/\r/g, '\\r')
    .split(String.fromCharCode(0x2028))
    .join('\\u2028')
    .split(String.fromCharCode(0x2029))
    .join('\\u2029')}'`;

const escapeDoubleQuoted = (value: string) =>
  value
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\n/g, '\\n')
    .replace(/\r/g, '\\r')
    .replace(/\t/g, '\\t');

/** A Kotlin string literal; `$` is escaped so it can't start a template. */
export const kotlinString = (value: string): string =>
  `"${escapeDoubleQuoted(value).replace(/\$/g, '\\$')}"`;

/** A Swift string literal; `\(` interpolation is neutralised by `\\`. */
export const swiftString = (value: string): string =>
  `"${escapeDoubleQuoted(value)}"`;

/** A double-quoted string inside another language's string (UiSelector). */
export const doubleQuoted = (value: string): string =>
  `"${escapeDoubleQuoted(value)}"`;

/**
 * Input types that can't be typed into (sliders, pickers): generators set
 * their value directly and dispatch input/change instead.
 */
const SCRIPT_VALUE_TYPES = new Set([
  'range',
  'color',
  'date',
  'time',
  'datetime-local',
  'month',
  'week',
]);
export const isScriptValueInput = (t: { inputType?: string }) =>
  !!t.inputType && SCRIPT_VALUE_TYPES.has(t.inputType);

export const MASKED_VALUE_TODO =
  '// TODO: this value was masked in the recording — replace with test data';
export const MASKED_PLACEHOLDER = 'TODO_MASKED_VALUE';
