import {
  EventType,
  IncrementalSource,
  MouseInteractions,
  type eventWithTime,
  type fullSnapshotEvent,
  type inputData,
  type mouseInteractionData,
  type scrollData,
} from '@rrweb/types';
import { buildNodeMapFromFullSnapshots } from '../utils';
import type { SerializedNodeWithId } from '../types';

export type MobileLocatorStrategy = 'id' | 'accessibility' | 'text';

export interface MobileLocator {
  strategy: MobileLocatorStrategy;
  value: string;
}

export type MobileAction =
  | { kind: 'launch'; url?: string }
  | { kind: 'tap'; locator?: MobileLocator }
  | { kind: 'input'; locator?: MobileLocator; text: string }
  | { kind: 'swipe'; direction: 'up' | 'down' | 'left' | 'right' };

/** Native `resource-id` values often look like `com.app:id/foo` — keep the leaf. */
export const resourceIdLeaf = (value: string): string => {
  const slash = value.lastIndexOf('/');
  return slash >= 0 ? value.slice(slash + 1) : value;
};

/**
 * Derive the most reliable locator for a native element from its captured
 * attributes, preferring a stable id, then an accessibility label, then text.
 */
export const mobileLocator = (
  node?: SerializedNodeWithId,
): MobileLocator | undefined => {
  if (!node) return undefined;
  const a = node.attributes ?? {};

  const id =
    a['resource-id'] ??
    a['resourceId'] ??
    a['testID'] ??
    a['data-testid'] ??
    a.id;
  if (id) return { strategy: 'id', value: String(id) };

  const accessibility =
    a['content-desc'] ??
    a['contentDescription'] ??
    a['accessibilityIdentifier'] ??
    a['accessibilityLabel'] ??
    a['aria-label'] ??
    a['name'];
  if (accessibility)
    return { strategy: 'accessibility', value: String(accessibility) };

  const text =
    a['text'] ??
    (node.childNodes ?? [])
      .map((n) => (n as any)?.textContent as string | undefined)
      .filter(Boolean)
      .join(' ')
      .trim();
  if (text) return { strategy: 'text', value: String(text) };

  return undefined;
};

const swipeDirection = (
  d: scrollData | { x?: number; y?: number },
): 'up' | 'down' | 'left' | 'right' => {
  const x = (d as any).x ?? 0;
  const y = (d as any).y ?? 0;
  if (Math.abs(y) >= Math.abs(x)) return y >= 0 ? 'up' : 'down';
  return x >= 0 ? 'left' : 'right';
};

/**
 * Walk the rrweb event stream and produce an ordered list of high-level mobile
 * actions (launch / tap / input / swipe). Shared by every mobile generator so
 * the frameworks only differ in how they render each action.
 */
export const extractMobileActions = (
  events: Array<eventWithTime | string>,
): MobileAction[] => {
  const actions: MobileAction[] = [];

  const fullSnapshots = events.filter(
    (event) => (event as eventWithTime).type === EventType.FullSnapshot,
  ) as fullSnapshotEvent[];
  const nodeMap = buildNodeMapFromFullSnapshots(fullSnapshots);

  events.forEach((event) => {
    const e = event as eventWithTime;
    if (e.type === EventType.Meta) {
      if ((e.data as any)?.href)
        actions.push({ kind: 'launch', url: (e.data as any).href });
      return;
    }
    if (e.type !== EventType.IncrementalSnapshot) return;

    const data = e.data;
    switch (data.source) {
      case IncrementalSource.MouseInteraction: {
        const d = data as mouseInteractionData;
        if (
          d.type === MouseInteractions.Click ||
          d.type === MouseInteractions.TouchEnd
        ) {
          actions.push({
            kind: 'tap',
            locator: mobileLocator(nodeMap.get(d.id)),
          });
        }
        break;
      }
      case IncrementalSource.Input: {
        const d = data as inputData;
        if (typeof d.text === 'string') {
          actions.push({
            kind: 'input',
            locator: mobileLocator(nodeMap.get(d.id)),
            text: d.text,
          });
        }
        break;
      }
      case IncrementalSource.Scroll:
      case IncrementalSource.TouchMove: {
        actions.push({
          kind: 'swipe',
          direction: swipeDirection(data as scrollData),
        });
        break;
      }
      default:
        break;
    }
  });

  return actions;
};
