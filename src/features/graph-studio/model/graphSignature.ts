import type { IngestDoc } from "./toIngestDoc";

/** One 53-bit hash over a run of strings (cyrb53's two mixed 32-bit halves), fed a char at a time. */
function hasher(): { add(text: string): void; value(): string } {
  let high = 0xdeadbeef;
  let low = 0x41c6ce57;
  const mix = (code: number): void => {
    high = Math.imul(high ^ code, 2654435761);
    low = Math.imul(low ^ code, 1597334677);
  };
  return {
    add(text) {
      for (let at = 0; at < text.length; at += 1) mix(text.charCodeAt(at));
      // A field's end, so "ab" + "c" and "a" + "bc" differ.
      mix(0x1f);
    },
    value() {
      const a = Math.imul(high ^ (high >>> 16), 2246822507) ^ Math.imul(low ^ (low >>> 13), 3266489909);
      const b = Math.imul(low ^ (low >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
      return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
    },
  };
}

/**
 * What a drawing of `doc` depends on, as one short string: every node's and edge's identity,
 * kind, label and the members that size, colour or route it, in the document's order. The view
 * loads a document only when this differs from the one on screen, so an edit that changes no
 * node and no link leaves the layout the user is looking at alone.
 *
 * A node's `version` is left out on purpose: it moves with every edit of a page's text.
 *
 * Caveat: a hash, not the document. Two different graphs with the same node and edge counts
 * collide about once in 9e15 comparisons, and the view then keeps the older drawing until the
 * next change; reopening the graph always loads.
 */
export function graphSignature(doc: IngestDoc): string {
  const hash = hasher();
  for (const node of doc.nodes) {
    hash.add(node.id);
    hash.add(node.kind);
    hash.add(node.label);
    hash.add(node.group ?? "");
    hash.add(node.icon ?? "");
    hash.add(node.database_id ?? "");
    hash.add(`${node.weight}${node.has_note ? "n" : ""}`);
  }
  for (const edge of doc.edges) {
    hash.add(edge.id);
    hash.add(edge.source);
    hash.add(edge.target);
    hash.add(edge.kind);
    hash.add(edge.label);
    hash.add(`${edge.strength}${edge.directed ? "d" : ""}${edge.child_first ? "c" : ""}`);
  }
  return `${doc.nodes.length}:${doc.edges.length}:${hash.value()}`;
}
