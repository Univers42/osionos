// Whatever still shows an app (its tab) learns here that its owner removed it. The marketplace
// tells; the workspace listens, so the feature never reaches into the layout.

const listeners = new Set<(appId: string) => void>();

export function onAppRemoved(listener: (appId: string) => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function tellAppRemoved(appId: string): void {
  for (const listener of listeners) listener(appId);
}
