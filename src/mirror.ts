import {
  EventType,
  IncrementalSource,
  type eventWithTime,
  type mutationData,
} from '@rrweb/types';

/** rrweb-snapshot NodeType values (kept local to avoid a runtime dependency). */
export const NodeKind = {
  Document: 0,
  DocumentType: 1,
  Element: 2,
  Text: 3,
  CDATA: 4,
  Comment: 5,
} as const;

export interface MirrorNode {
  id: number;
  type: number;
  tagName?: string;
  attributes: Record<string, unknown>;
  textContent?: string;
  isSVG?: boolean;
  parentId?: number;
  children: number[];
}

type RawNode = {
  id: number;
  type: number;
  tagName?: string;
  attributes?: Record<string, unknown>;
  textContent?: string;
  isSVG?: boolean;
  childNodes?: RawNode[];
};

/**
 * A replay of the recorded DOM, keyed by rrweb node id.
 *
 * rrweb ids are only unique within one recording "generation": every page
 * load (Meta + FullSnapshot) restarts the counter, and incremental Mutation
 * events add and remove nodes between snapshots. Resolving an id therefore
 * has to happen against the DOM *as it was when the event fired*, which is
 * what this mirror tracks as events are applied in order.
 */
export class DomMirror {
  private nodes = new Map<number, MirrorNode>();

  get(id: number): MirrorNode | undefined {
    return this.nodes.get(id);
  }

  parent(node: MirrorNode): MirrorNode | undefined {
    return node.parentId === undefined
      ? undefined
      : this.nodes.get(node.parentId);
  }

  children(node: MirrorNode): MirrorNode[] {
    return node.children
      .map((id) => this.nodes.get(id))
      .filter((n): n is MirrorNode => n !== undefined);
  }

  elements(): IterableIterator<MirrorNode> {
    return this.nodes.values();
  }

  /** Apply a single event. Only FullSnapshot and Mutation change the DOM. */
  apply(event: eventWithTime): void {
    if (event.type === EventType.FullSnapshot) {
      this.nodes.clear();
      this.register(event.data.node as unknown as RawNode, undefined);
      return;
    }
    if (
      event.type === EventType.IncrementalSnapshot &&
      event.data.source === IncrementalSource.Mutation
    ) {
      this.mutate(event.data as mutationData);
    }
  }

  private register(raw: RawNode, parentId: number | undefined): void {
    const node: MirrorNode = {
      id: raw.id,
      type: raw.type,
      tagName: raw.tagName?.toLowerCase(),
      attributes: { ...(raw.attributes ?? {}) },
      textContent: raw.textContent,
      isSVG: raw.isSVG,
      parentId,
      children: (raw.childNodes ?? []).map((c) => c.id),
    };
    this.nodes.set(node.id, node);
    (raw.childNodes ?? []).forEach((c) => this.register(c, raw.id));
  }

  private removeSubtree(id: number): void {
    const node = this.nodes.get(id);
    if (!node) return;
    node.children.forEach((c) => this.removeSubtree(c));
    this.nodes.delete(id);
  }

  private detach(node: MirrorNode): void {
    const parent = this.parent(node);
    if (parent) parent.children = parent.children.filter((c) => c !== node.id);
  }

  // Same order the rrweb replayer uses: removes, adds, texts, attributes.
  private mutate(m: mutationData): void {
    m.removes?.forEach(({ id }) => {
      const node = this.nodes.get(id);
      if (!node) return;
      this.detach(node);
      this.removeSubtree(id);
    });

    // Register every added subtree first so adds that reference a parent
    // appearing later in the same batch still link up.
    m.adds?.forEach((add) => {
      const existing = this.nodes.get(add.node.id);
      if (existing) this.detach(existing);
      this.register(add.node as unknown as RawNode, add.parentId);
    });
    m.adds?.forEach((add) => {
      const parent = this.nodes.get(add.parentId);
      if (!parent || parent.children.includes(add.node.id)) return;
      const at =
        add.nextId === null || add.nextId === undefined
          ? -1
          : parent.children.indexOf(add.nextId);
      if (at >= 0) parent.children.splice(at, 0, add.node.id);
      else parent.children.push(add.node.id);
    });

    m.texts?.forEach(({ id, value }) => {
      const node = this.nodes.get(id);
      if (node) node.textContent = value ?? '';
    });

    m.attributes?.forEach(({ id, attributes }) => {
      const node = this.nodes.get(id);
      if (!node) return;
      Object.entries(attributes).forEach(([key, value]) => {
        if (value === null) delete node.attributes[key];
        // `style` diffs arrive as objects; selectors never use them.
        else if (typeof value !== 'object') node.attributes[key] = value;
      });
    });
  }
}

/**
 * Accepts rrweb events as objects, JSON strings, or stored rows whose fields
 * are stringified (`{ type: "3", timestamp: "…",
 * data: "<json>" }`), and returns them as typed events sorted by timestamp.
 */
export const normalizeEvents = (
  events: ReadonlyArray<unknown>,
): eventWithTime[] => {
  const out: eventWithTime[] = [];
  events.forEach((raw) => {
    let e: any = raw;
    if (typeof e === 'string') {
      try {
        e = JSON.parse(e);
      } catch {
        return;
      }
    }
    if (!e || typeof e !== 'object') return;
    let data = e.data;
    if (typeof data === 'string') {
      try {
        data = JSON.parse(data);
      } catch {
        return;
      }
    }
    const type = Number(e.type);
    const timestamp = Number(e.timestamp);
    if (!Number.isFinite(type) || data === undefined) return;
    out.push({ ...e, type, timestamp, data } as eventWithTime);
  });
  // Array.prototype.sort is stable, so same-timestamp events keep their order.
  return out.sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
};
