// A stub <html>, localStorage and location for tests of what reaches the page: importing
// this installs them on globalThis, before the modules under test read them.

export const stored = new Map<string, string>();
export const props = new Map<string, string>();
export const html = {
  dataset: {} as Record<string, string>,
  style: {
    setProperty: (name: string, value: string) => void props.set(name, value),
    removeProperty: (name: string) => void props.delete(name),
    getPropertyValue: (name: string) => props.get(name) ?? "",
  },
};
export const locationStub = { search: "", hash: "" };

Object.assign(globalThis, {
  window: globalThis,
  document: { documentElement: html },
  localStorage: {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => void stored.set(key, String(value)),
    removeItem: (key: string) => void stored.delete(key),
    clear: () => stored.clear(),
    key: (index: number) => [...stored.keys()][index] ?? null,
    get length() {
      return stored.size;
    },
  },
  location: locationStub,
  matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
});

/** Empties the storage, the inline properties and the attributes; call from beforeEach. */
export function resetPage(): void {
  stored.clear();
  props.clear();
  for (const key of Object.keys(html.dataset)) delete html.dataset[key];
  locationStub.search = "";
}
