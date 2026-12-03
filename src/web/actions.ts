import {
  EventType,
  IncrementalSource,
  MediaInteractions,
  MouseInteractions,
  type eventWithTime,
  type inputData,
  type mediaInteractionData,
  type mouseInteractionData,
  type mousemoveData,
  type scrollData,
  type viewportResizeData,
} from '@rrweb/types';
import {
  DomMirror,
  NodeKind,
  normalizeEvents,
  type MirrorNode,
} from '../mirror';
import {
  buildTarget,
  clickableAncestor,
  isDocumentScroller,
  type Target,
} from '../selector';

export type WebAction =
  | { kind: 'navigate'; href: string }
  | { kind: 'viewport'; width: number; height: number }
  | { kind: 'mousemove'; x: number; y: number }
  | { kind: 'click'; target: Target }
  | { kind: 'dblclick'; target: Target }
  /** `masked`: rrweb replaced the value with `*` — the real value is unknown. */
  | { kind: 'fill'; target: Target; value: string; masked: boolean }
  | { kind: 'check'; target: Target; checked: boolean }
  | { kind: 'select'; target: Target; value: string; masked: boolean }
  /** No `target` means the window/document scrolled. */
  | { kind: 'scroll'; target?: Target; x: number; y: number }
  | { kind: 'media'; target: Target; action: 'play' | 'pause' }
  | { kind: 'seek'; target: Target; currentTime: number };

const isMasked = (v: string) => v.length > 0 && /^\*+$/.test(v);
const num = (v: unknown): v is number =>
  typeof v === 'number' && Number.isFinite(v);

/**
 * Walk an rrweb recording and produce the ordered list of user actions, with
 * every element resolved against the DOM as it was when the action happened.
 */
export const extractWebActions = (
  events: ReadonlyArray<unknown>,
): WebAction[] => {
  const mirror = new DomMirror();
  const actions: WebAction[] = [];
  // Parallel to `actions`: identifies the element an action applied to, so
  // repeated events on the same element (keystrokes, scroll ticks) collapse.
  const keys: Array<string | undefined> = [];

  let generation = 0;
  let href: string | undefined;
  let viewport: string | undefined;
  // Elements the user focused, clicked or pressed since the last snapshot.
  let touched = new Set<number>();
  let touchedHtmlIds = new Set<string>();

  const keyOf = (node: MirrorNode) => `${generation}:${node.id}`;

  /** Index of the last action that isn't a mouse move, or -1. */
  const lastMeaningful = () => {
    let i = actions.length - 1;
    while (i >= 0 && actions[i]!.kind === 'mousemove') i--;
    return i;
  };

  /** Drop the last meaningful action if it has `key`. */
  const dropIfLast = (key: string): boolean => {
    const i = lastMeaningful();
    if (i < 0 || keys[i] !== key) return false;
    actions.splice(i, 1);
    keys.splice(i, 1);
    return true;
  };

  /**
   * Append an action. With `collapse`, a run of actions on the same element
   * (one input event per keystroke, one scroll event per tick) keeps only the
   * final state.
   */
  const push = (action: WebAction, key?: string, collapse = false) => {
    if (collapse && key !== undefined) dropIfLast(key);
    actions.push(action);
    keys.push(key);
  };

  const markTouched = (node: MirrorNode | undefined) => {
    if (!node) return;
    touched.add(node.id);
    const forId = node.tagName === 'label' ? node.attributes.for : undefined;
    if (typeof forId === 'string') touchedHtmlIds.add(forId);
  };

  /**
   * rrweb hooks the `value`/`checked` setters, so React/antd updating a
   * field programmatically is recorded exactly like typing. Unless rrweb
   * says so explicitly (`userTriggered`), only trust input on elements the
   * user actually focused or clicked — directly or through a <label>.
   */
  const isUserInput = (d: inputData, node: MirrorNode): boolean => {
    if (d.userTriggered !== undefined) return d.userTriggered;
    if (touched.has(node.id)) return true;
    const htmlId = node.attributes.id;
    if (typeof htmlId === 'string' && touchedHtmlIds.has(htmlId)) return true;
    let anc = mirror.parent(node);
    for (let i = 0; anc && i < 4; i++, anc = mirror.parent(anc))
      if (anc.tagName === 'label' && touched.has(anc.id)) return true;
    return false;
  };

  const setViewport = (width: unknown, height: unknown) => {
    if (!num(width) || !num(height) || width <= 0 || height <= 0) return;
    const v = `${width}x${height}`;
    if (v === viewport) return;
    viewport = v;
    push({ kind: 'viewport', width, height });
  };

  normalizeEvents(events).forEach((e: eventWithTime) => {
    switch (e.type) {
      case EventType.Meta: {
        // Recording restarts and periodic checkouts repeat the Meta event for
        // the page already open; only a new URL is a navigation.
        if (e.data.href && e.data.href !== href) {
          href = e.data.href;
          push({ kind: 'navigate', href });
        }
        setViewport(e.data.width, e.data.height);
        return;
      }
      case EventType.FullSnapshot:
        generation++;
        touched = new Set();
        touchedHtmlIds = new Set();
        mirror.apply(e);
        return;
      case EventType.IncrementalSnapshot:
        break;
      default:
        return;
    }

    const data = e.data;
    switch (data.source) {
      case IncrementalSource.Mutation:
        mirror.apply(e);
        break;

      case IncrementalSource.MouseMove:
      case IncrementalSource.TouchMove: {
        const p = (data as mousemoveData).positions?.[0];
        if (p && num(p.x) && num(p.y))
          push({ kind: 'mousemove', x: p.x, y: p.y });
        break;
      }

      case IncrementalSource.MouseInteraction: {
        const d = data as mouseInteractionData;
        const raw = mirror.get(d.id);
        if (
          d.type === MouseInteractions.Focus ||
          d.type === MouseInteractions.MouseDown ||
          d.type === MouseInteractions.TouchStart
        ) {
          markTouched(raw);
          break;
        }
        if (
          d.type !== MouseInteractions.Click &&
          d.type !== MouseInteractions.DblClick
        )
          break;

        const node = clickableAncestor(mirror, raw);
        markTouched(raw);
        markTouched(node);
        const target = buildTarget(mirror, node);
        if (!node || !target) break;
        const key = `click:${keyOf(node)}`;
        if (d.type === MouseInteractions.DblClick) {
          // The browser reports click, click, dblclick for one double-click.
          if (dropIfLast(key)) dropIfLast(key);
          push({ kind: 'dblclick', target }, key);
        } else {
          // Not collapsed: two clicks on one element are two actions.
          push({ kind: 'click', target }, key);
        }
        break;
      }

      case IncrementalSource.Input: {
        const d = data as inputData;
        const node = mirror.get(d.id);
        if (!node || node.type !== NodeKind.Element) break;
        if (!isUserInput(d, node)) break;
        const target = buildTarget(mirror, node);
        if (!target) break;
        const key = `input:${keyOf(node)}`;
        const text = typeof d.text === 'string' ? d.text : '';

        if (target.inputType === 'checkbox' || target.inputType === 'radio') {
          // A radio is only ever unchecked by checking a sibling.
          if (target.inputType === 'radio' && !d.isChecked) break;
          push({ kind: 'check', target, checked: !!d.isChecked }, key, true);
        } else if (target.tagName === 'select') {
          push(
            { kind: 'select', target, value: text, masked: isMasked(text) },
            key,
            true,
          );
        } else {
          push(
            { kind: 'fill', target, value: text, masked: isMasked(text) },
            key,
            true,
          );
        }
        break;
      }

      case IncrementalSource.Scroll: {
        const d = data as scrollData;
        if (!num(d.x) || !num(d.y)) break;
        const node = mirror.get(d.id);
        if (isDocumentScroller(node)) {
          push(
            { kind: 'scroll', x: d.x, y: d.y },
            `scroll:${generation}:doc`,
            true,
          );
          break;
        }
        // Text fields report horizontal caret scrolling; not a user action.
        if (node?.tagName === 'input') break;
        const target = buildTarget(mirror, node);
        if (target)
          push(
            { kind: 'scroll', target, x: d.x, y: d.y },
            `scroll:${keyOf(node!)}`,
            true,
          );
        break;
      }

      case IncrementalSource.ViewportResize: {
        const d = data as viewportResizeData;
        setViewport(d.width, d.height);
        break;
      }

      case IncrementalSource.MediaInteraction: {
        const d = data as mediaInteractionData;
        const target = buildTarget(mirror, mirror.get(d.id));
        if (!target) break;
        if (d.type === MediaInteractions.Play)
          push({ kind: 'media', target, action: 'play' });
        else if (d.type === MediaInteractions.Pause)
          push({ kind: 'media', target, action: 'pause' });
        else if (d.type === MediaInteractions.Seeked && num(d.currentTime))
          push({ kind: 'seek', target, currentTime: d.currentTime });
        break;
      }

      default:
        break;
    }
  });

  return actions;
};
