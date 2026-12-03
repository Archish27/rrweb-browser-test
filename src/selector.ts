import { NodeKind, type DomMirror, type MirrorNode } from './mirror';

/**
 * Where an action happened, as framework-neutral selectors.
 *
 * `css` is always a plain CSS selector, usable by every framework.
 * `withText` is offered when a text filter identifies the element more
 * readably than a structural CSS path; frameworks with a text-aware locator
 * (Playwright `hasText`, Cypress `cy.contains`) prefer it.
 */
export interface Target {
  css: string;
  withText?: { css: string; text: string };
  tagName: string;
  inputType?: string;
}

type Step = {
  tag: string;
  attrs: Array<[string, string]>;
  classes: string[];
  nth?: number;
  /** `>` combinator to the previous step instead of a descendant one. */
  child?: boolean;
};

const TEST_ATTRS = [
  'data-testid',
  'data-test-id',
  'data-test',
  'data-cy',
  'data-qa',
];
const LABEL_ATTRS = ['name', 'placeholder', 'aria-label', 'title', 'alt'];

const INTERACTIVE_TAGS = new Set([
  'a',
  'button',
  'input',
  'select',
  'textarea',
  'label',
  'summary',
  'option',
]);
const INTERACTIVE_ROLES = new Set([
  'button',
  'link',
  'checkbox',
  'radio',
  'switch',
  'tab',
  'menuitem',
  'menuitemcheckbox',
  'menuitemradio',
  'option',
  'combobox',
  'treeitem',
]);
const SKIPPED_TEXT_TAGS = new Set(['script', 'style', 'noscript', 'template']);

const MAX_TEXT = 60;
const MAX_CLIMB = 6;

// ── attribute / class hygiene ─────────────────────────────────────────────

const str = (v: unknown): string | undefined =>
  typeof v === 'string' || typeof v === 'number' ? String(v) : undefined;

/** Ids that frameworks generate per render (React useId, rc-*, uuids…). */
const isGeneratedId = (id: string): boolean =>
  /^:r[0-9a-z]*:?$|^«r|^rc[-_]|^mui-\d|^ember\d|^headlessui-|^radix-|[0-9a-f]{8}-[0-9a-f]{4}|\d{5,}/i.test(
    id,
  );

/** Classes that are hashed or describe transient state, not identity. */
const isUnstableClass = (c: string): boolean =>
  /^css-[0-9a-z]+$|^sc-|^jsx-\d|^_[0-9a-z]{5,}$|^[a-z]+_[0-9a-z]{5,}$/i.test(
    c,
  ) ||
  /(^|[-_])(active|selected|focus|focused|hover|hovered|open|opened|disabled|checked|visible|hidden|has-value|loading|expanded|collapsed)$/i.test(
    c,
  ) ||
  /^(is|has)-/.test(c) ||
  /--after-open$|--before-close$/.test(c);

const stableClasses = (node: MirrorNode): string[] =>
  (str(node.attributes.class) ?? '')
    .split(/\s+/)
    .filter((c) => c && !isUnstableClass(c))
    .slice(0, 3);

const cssString = (v: string) => v.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
const isIdent = (v: string) => /^-?[A-Za-z_][\w-]*$/.test(v);

const renderStep = (s: Step): string => {
  let out = s.tag;
  s.attrs.forEach(([k, v]) => {
    out += k === 'id' && isIdent(v) ? `#${v}` : `[${k}="${cssString(v)}"]`;
  });
  s.classes.forEach((c) => {
    out += isIdent(c) ? `.${c}` : `[class~="${cssString(c)}"]`;
  });
  if (s.nth !== undefined) out += `:nth-of-type(${s.nth})`;
  return out;
};

const renderSelector = (steps: Step[]): string =>
  steps.map((s, i) => (i > 0 && s.child ? '> ' : '') + renderStep(s)).join(' ');

// ── text ──────────────────────────────────────────────────────────────────

const rawText = (mirror: DomMirror, node: MirrorNode): string => {
  if (node.type === NodeKind.Text) return node.textContent ?? '';
  if (node.tagName && SKIPPED_TEXT_TAGS.has(node.tagName)) return '';
  // No separator: like `textContent`, which is what Playwright `hasText`
  // and `cy.contains` match on. Highlight <span>s often split one word.
  return mirror
    .children(node)
    .map((c) => rawText(mirror, c))
    .join('');
};

export const elementText = (mirror: DomMirror, node: MirrorNode): string =>
  rawText(mirror, node).replace(/\s+/g, ' ').trim();

// ── matching against the mirror, to check uniqueness ──────────────────────

const nthOfType = (mirror: DomMirror, node: MirrorNode): number => {
  const parent = mirror.parent(node);
  if (!parent) return 1;
  const same = mirror
    .children(parent)
    .filter((c) => c.type === NodeKind.Element && c.tagName === node.tagName);
  return same.findIndex((c) => c.id === node.id) + 1;
};

const matchesStep = (mirror: DomMirror, node: MirrorNode, s: Step): boolean => {
  if (node.type !== NodeKind.Element || node.tagName !== s.tag) return false;
  for (const [k, v] of s.attrs) if (str(node.attributes[k]) !== v) return false;
  if (s.classes.length) {
    const own = new Set((str(node.attributes.class) ?? '').split(/\s+/));
    if (!s.classes.every((c) => own.has(c))) return false;
  }
  if (s.nth !== undefined && nthOfType(mirror, node) !== s.nth) return false;
  return true;
};

const matchesChain = (
  mirror: DomMirror,
  node: MirrorNode,
  steps: Step[],
  i: number,
): boolean => {
  const step = steps[i];
  if (!step || !matchesStep(mirror, node, step)) return false;
  if (i === 0) return true;
  let anc = mirror.parent(node);
  if (step.child) return !!anc && matchesChain(mirror, anc, steps, i - 1);
  while (anc) {
    if (matchesChain(mirror, anc, steps, i - 1)) return true;
    anc = mirror.parent(anc);
  }
  return false;
};

const countMatches = (
  mirror: DomMirror,
  steps: Step[],
  text?: string,
): number => {
  let n = 0;
  for (const node of mirror.elements()) {
    if (!matchesChain(mirror, node, steps, steps.length - 1)) continue;
    if (text !== undefined && !elementText(mirror, node).includes(text))
      continue;
    if (++n > 1) return n;
  }
  return n;
};

// ── candidate steps for one element ───────────────────────────────────────

/** Attribute-based steps, strongest first. Empty when nothing stable exists. */
const attributeSteps = (node: MirrorNode): Step[] => {
  const tag = node.tagName!;
  const a = node.attributes;
  const steps: Step[] = [];
  const add = (k: string, v: string | undefined) => {
    if (v && v.length <= 120) steps.push({ tag, attrs: [[k, v]], classes: [] });
  };

  TEST_ATTRS.forEach((k) => add(k, str(a[k])));
  const id = str(a.id);
  if (id && !isGeneratedId(id)) add('id', id);
  LABEL_ATTRS.forEach((k) => add(k, str(a[k])));
  if (tag === 'a') {
    const href = str(a.href);
    if (href && !href.startsWith('javascript:')) add('href', href);
  }
  if (tag === 'label') add('for', str(a.for));
  const role = str(a.role);
  const label = str(a['aria-label']);
  if (role && label)
    steps.push({
      tag,
      attrs: [
        ['role', role],
        ['aria-label', label],
      ],
      classes: [],
    });
  // Disambiguate inputs that share a name/placeholder by their type.
  const type = str(a.type);
  if (tag === 'input' && type)
    steps
      .slice()
      .forEach((s) =>
        steps.push({ ...s, attrs: [...s.attrs, ['type', type]] }),
      );
  return steps;
};

const structuralStep = (node: MirrorNode): Step => {
  const classes = stableClasses(node);
  const role = str(node.attributes.role);
  const type = str(node.attributes.type);
  const attrs: Array<[string, string]> = [];
  if (role) attrs.push(['role', role]);
  if (node.tagName === 'input' && type) attrs.push(['type', type]);
  return { tag: node.tagName!, attrs, classes };
};

/** The strongest single-step description of an element, unique or not. */
const bestStep = (node: MirrorNode): Step =>
  attributeSteps(node)[0] ?? structuralStep(node);

// ── public API ────────────────────────────────────────────────────────────

const isElement = (n?: MirrorNode): n is MirrorNode =>
  !!n && n.type === NodeKind.Element && !!n.tagName;

const isSvgPart = (n: MirrorNode) => !!n.isSVG || n.tagName === 'svg';

const isInteractive = (n: MirrorNode): boolean =>
  INTERACTIVE_TAGS.has(n.tagName!) ||
  INTERACTIVE_ROLES.has(str(n.attributes.role) ?? '') ||
  TEST_ATTRS.some((k) => n.attributes[k] !== undefined);

/**
 * A click lands on the innermost node under the pointer: a text node, an
 * `<svg>`/`<path>` icon, or a `<span>` inside a button. Climb to the element
 * a user would describe as "the thing I clicked".
 */
export const clickableAncestor = (
  mirror: DomMirror,
  node: MirrorNode | undefined,
): MirrorNode | undefined => {
  let cur = node;
  while (cur && !isElement(cur)) cur = mirror.parent(cur);
  while (cur && isSvgPart(cur) && isElement(mirror.parent(cur)))
    cur = mirror.parent(cur);
  if (!cur) return undefined;

  let probe: MirrorNode | undefined = cur;
  for (let i = 0; probe && isElement(probe) && i <= MAX_CLIMB; i++) {
    if (isInteractive(probe)) return probe;
    if (probe.tagName === 'body') break;
    probe = mirror.parent(probe);
  }
  return cur;
};

/** Build a selector for `node`, unique within the DOM at this moment. */
export const buildTarget = (
  mirror: DomMirror,
  node: MirrorNode | undefined,
): Target | undefined => {
  if (!isElement(node)) return undefined;
  const base = {
    tagName: node.tagName!,
    inputType: str(node.attributes.type)?.toLowerCase(),
  };

  // 1. A stable attribute on the element itself.
  for (const s of attributeSteps(node))
    if (countMatches(mirror, [s]) === 1)
      return { ...base, css: renderSelector([s]) };

  // 2. Its own tag + stable classes, if nothing else on the page shares them.
  const own = bestStep(node);
  if (countMatches(mirror, [own]) === 1)
    return { ...base, css: renderSelector([own]) };

  // 3. The element's own words, for buttons, links, menu items, etc.
  const text = elementText(mirror, node);
  let withText: Target['withText'];
  if (text && text.length <= MAX_TEXT) {
    // Ancestors contain the same text, so a bare `div` rarely matches once;
    // pinning it under its parent (`div.list-item > div`) usually does.
    const parent = mirror.parent(node);
    const candidates: Step[][] = [[own]];
    if (isElement(parent) && parent.tagName !== 'body')
      candidates.push([bestStep(parent), { ...own, child: true }]);
    const unique = candidates.find((c) => countMatches(mirror, c, text) === 1);
    if (unique) withText = { css: renderSelector(unique), text };
  }

  // 4. Anchor on the nearest ancestor that has a stable, unique attribute.
  let anc = mirror.parent(node);
  for (let i = 0; isElement(anc) && i < MAX_CLIMB; i++) {
    if (anc.tagName === 'body' || anc.tagName === 'html') break;
    for (const s of attributeSteps(anc)) {
      if (countMatches(mirror, [s]) !== 1) continue;
      const steps = [s, own];
      if (countMatches(mirror, steps) === 1)
        return { ...base, css: renderSelector(steps), withText };
    }
    anc = mirror.parent(anc);
  }

  // 5. A structural path, adding :nth-of-type until it is unique.
  const path: Step[] = [];
  let cur: MirrorNode | undefined = node;
  while (isElement(cur) && cur.tagName !== 'html') {
    const step: Step = {
      ...(path.length === 0 ? own : bestStep(cur)),
      child: true,
    };
    path.unshift(step);
    if (countMatches(mirror, path) === 1) break;
    step.nth = nthOfType(mirror, cur);
    if (countMatches(mirror, path) === 1) break;
    cur = mirror.parent(cur);
  }
  if (path[0]) path[0].child = false;
  else path.push(own);
  return { ...base, css: renderSelector(path), withText };
};

/** True for the document itself and its root/body, i.e. window scrolling. */
export const isDocumentScroller = (node?: MirrorNode): boolean =>
  !node ||
  node.type === NodeKind.Document ||
  node.tagName === 'html' ||
  node.tagName === 'body';
