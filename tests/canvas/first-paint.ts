// index.html's head script run the way a browser runs it, before any module loads:
// against a storage and a query string, recording what it writes on <html>.

import { readFileSync } from "node:fs";
import vm from "node:vm";

export const INDEX_HTML = readFileSync(new URL("../../index.html", import.meta.url), "utf8");

const HEAD_SCRIPT = [...INDEX_HTML.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((match) => match[1]).find((body) => body.includes("default-look:begin")) ?? "";

/** What the head script wrote on <html> and left in storage, for a visit that starts with `storage` and `search`. */
export function firstPaint(storage: Record<string, string>, search = "") {
  const vars: Record<string, string> = {};
  const root = { dataset: { theme: "light", palette: "warm" } as Record<string, string>, style: { setProperty: (name: string, value: string) => void (vars[name] = value) } };
  const memory = new Map(Object.entries(storage));
  const context = {
    document: { documentElement: root },
    localStorage: {
      getItem: (key: string) => memory.get(key) ?? null,
      setItem: (key: string, value: string) => void memory.set(key, String(value)),
      get length() {
        return memory.size;
      },
    },
    location: { search },
    URLSearchParams,
    window: { matchMedia: () => ({ matches: false }) },
  };
  vm.runInNewContext(HEAD_SCRIPT, context);
  return { dataset: root.dataset, vars, stored: Object.fromEntries(memory) };
}
