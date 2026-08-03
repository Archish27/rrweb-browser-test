import type { fullSnapshotEvent } from '@rrweb/types';
import type { SerializedNodeWithId } from './types';

export const indent = (level: number) => ' '.repeat(level);

/**
 * Builds a safe CSS selector for a node. Handles the common cases:
 * an `id`, multiple space-separated classes (joined with `.`), links/nav
 * with their text, or a bare tag name — never emits `tag.undefined`.
 */
export const cssSelector = (
  node?: SerializedNodeWithId,
): string | undefined => {
  if (!node?.tagName) return undefined;
  const attrs = node.attributes ?? {};
  if (attrs.id) return `#${attrs.id}`;

  const text = (node.childNodes ?? [])
    .map((n) => (n as any)?.textContent as string | undefined)
    .filter(Boolean)
    .join(' ')
    .trim();

  if (node.tagName === 'a' && text) return `a:has-text("${text}")`;

  const cls = (attrs.class as string | undefined)?.trim();
  if (cls) {
    const chain = cls
      .split(/\s+/)
      .filter(Boolean)
      // CSS.escape-lite: guard classes that start with a digit or contain
      // characters that aren't valid in a bare class selector.
      .map((c) => (/^[A-Za-z_-][\w-]*$/.test(c) ? c : `[class~="${c}"]`))
      .map((c) => (c.startsWith('[') ? c : `.${c}`))
      .join('');
    return `${node.tagName}${chain}`;
  }
  return node.tagName;
};
/**
 * Builds a map of all nodes by their IDs from a FullSnapshotEvent.
 * @param rootNode - The root node of the snapshot tree.
 * @returns A map where keys are node IDs and values are the corresponding nodes.
 */
export const buildNodeMapFromFullSnapshots = (
  fullSnapshots: fullSnapshotEvent[],
): Map<number, SerializedNodeWithId> => {
  const idMap = new Map<number, SerializedNodeWithId>();

  // Iterate over each FullSnapshotEvent
  fullSnapshots.forEach((snapshot: fullSnapshotEvent) => {
    const rootNode = snapshot.data.node; // Get the root node of the full snapshot

    // Recursive function to process each node and add it to the map
    function processNode(node: SerializedNodeWithId) {
      idMap.set(node.id, node); // Add node to map using its ID

      // Recursively process child nodes, if any
      if (node.childNodes) {
        node.childNodes.forEach((childNode) => {
          processNode(childNode);
        });
      }
    }

    // Start the recursive node processing from the root node
    processNode(rootNode);
  });

  return idMap;
};
