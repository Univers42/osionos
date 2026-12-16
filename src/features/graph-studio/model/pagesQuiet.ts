/** The two members of the page store a page edit replaces; selection and loading churn keep both. */
export interface PageEdits {
  readonly pages: unknown;
  readonly pageRevisions: unknown;
}

/** How long the pages must stay unedited before the open graph asks again: the legacy graph's own delay. */
export const PAGES_QUIET_MS = 2500;

/**
 * Calls `onQuiet` once the store's pages have gone PAGES_QUIET_MS without an edit, after at
 * least one: an open graph then asks the bridge for its data again, as the legacy graph did
 * (`useLegacyBaasGraph`). Returns the function that stops watching and drops a pending call.
 *
 * Caveat: only edits made through this window's page store are heard. A page changed by another
 * device or window is seen when it reaches the store, or when the graph is opened again.
 */
export function watchPagesQuiet<State extends PageEdits>(
  subscribe: (listener: (state: State, previous: State) => void) => () => void,
  onQuiet: () => void,
  quietMs: number = PAGES_QUIET_MS,
): () => void {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const unsubscribe = subscribe((state, previous) => {
    if (state.pages === previous.pages && state.pageRevisions === previous.pageRevisions) return;
    if (timer !== null) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      onQuiet();
    }, quietMs);
  });
  return () => {
    if (timer !== null) clearTimeout(timer);
    unsubscribe();
  };
}
