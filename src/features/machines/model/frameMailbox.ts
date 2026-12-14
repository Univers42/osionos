// How the app reaches a files frame it knows only by a name (a file key, a machine id): a frame
// registers its `post` once it listens, and a message sent before that waits for it (WB3).
// Caveat: two frames under one name (a file split into two panes) share one slot, and the newest
// wins; a queue keeps the newest MAX_WAITING, so a burst sent to a frame that never mounts drops
// its oldest messages.
const MAX_WAITING = 8;

export type FrameMailbox<M> = {
  /** Returns the unregister; it leaves a newer frame's registration alone. */
  register(name: string, post: (message: M) => void): () => void;
  send(name: string, message: M): void;
};

export function createFrameMailbox<M>(): FrameMailbox<M> {
  const posts = new Map<string, (message: M) => void>();
  const waiting = new Map<string, M[]>();
  return {
    register(name, post) {
      posts.set(name, post);
      const queued = waiting.get(name) ?? [];
      waiting.delete(name);
      for (const message of queued) post(message);
      return () => { if (posts.get(name) === post) posts.delete(name); };
    },
    send(name, message) {
      const post = posts.get(name);
      if (post) return post(message);
      waiting.set(name, [...(waiting.get(name) ?? []), message].slice(-MAX_WAITING));
    },
  };
}
