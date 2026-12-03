/**
 * Tiny builders for rrweb events, so tests read as a story:
 * meta → snapshot → interactions.
 */

type El = {
  type: 2;
  id: number;
  tagName: string;
  attributes: Record<string, string>;
  childNodes: Node[];
  isSVG?: boolean;
};
type Txt = { type: 3; id: number; textContent: string };
type Node = El | Txt;

export const el = (
  id: number,
  tagName: string,
  attributes: Record<string, string> = {},
  childNodes: Node[] = [],
  isSVG?: boolean,
): El => ({ type: 2, id, tagName, attributes, childNodes, isSVG });

export const txt = (id: number, textContent: string): Txt => ({
  type: 3,
  id,
  textContent,
});

let ts = 1_700_000_000_000;
const at = () => (ts += 10);

export const meta = (
  href = 'https://example.com/',
  width = 1280,
  height = 720,
) => ({
  type: 4,
  timestamp: at(),
  data: { href, width, height },
});

/** A FullSnapshot of `<html><body>…children</body></html>`. */
export const snapshot = (...children: Node[]) => ({
  type: 2,
  timestamp: at(),
  data: {
    node: {
      type: 0,
      id: 1,
      childNodes: [el(2, 'html', {}, [el(3, 'body', {}, children)])],
    },
    initialOffset: { top: 0, left: 0 },
  },
});

const incremental = (data: Record<string, unknown>) => ({
  type: 3,
  timestamp: at(),
  data,
});

export const addNode = (
  parentId: number,
  node: Node,
  nextId: number | null = null,
) =>
  incremental({
    source: 0,
    texts: [],
    attributes: [],
    removes: [],
    adds: [{ parentId, nextId, node }],
  });

export const removeNode = (parentId: number, id: number) =>
  incremental({
    source: 0,
    texts: [],
    attributes: [],
    removes: [{ parentId, id }],
    adds: [],
  });

export const setAttr = (
  id: number,
  attributes: Record<string, string | null>,
) =>
  incremental({
    source: 0,
    texts: [],
    attributes: [{ id, attributes }],
    removes: [],
    adds: [],
  });

export const click = (id: number) =>
  incremental({ source: 2, type: 2, id, x: 10, y: 10 });
export const dblclick = (id: number) =>
  incremental({ source: 2, type: 4, id, x: 10, y: 10 });
export const focus = (id: number) => incremental({ source: 2, type: 5, id });
export const input = (id: number, text: string, isChecked = false) =>
  incremental({ source: 5, id, text, isChecked });
export const scroll = (id: number, x: number, y: number) =>
  incremental({ source: 3, id, x, y });
export const media = (id: number, type: number, currentTime?: number) =>
  incremental({ source: 7, id, type, currentTime });

/** A stored row: numeric fields as strings, `data` as a JSON string. */
export const asApiRow = (e: {
  type: number;
  timestamp: number;
  data: unknown;
}) => ({
  type: String(e.type),
  timestamp: String(e.timestamp),
  data: JSON.stringify(e.data),
  origin: 'https://example.com',
  value: '0',
});
