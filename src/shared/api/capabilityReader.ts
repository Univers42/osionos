/**
 * A service's `{ capabilities: { <name>: boolean } }` answer, read once per session token
 * (bridgeCapabilities.ts, aiCapabilities.ts). A value that is not a boolean is not reported.
 */

export type Capabilities<Name extends string> = Partial<Record<Name, boolean>>;

export function parseCapabilities<Name extends string>(names: readonly Name[], raw: unknown): Capabilities<Name> {
  const listed = (raw as { capabilities?: unknown } | null)?.capabilities;
  if (!listed || typeof listed !== "object") return {};
  const parsed: Capabilities<Name> = {};
  for (const name of names) {
    const value = (listed as Record<string, unknown>)[name];
    if (typeof value === "boolean") parsed[name] = value;
  }
  return parsed;
}

interface CapabilityReaderDeps {
  token: () => string | null | Promise<string | null>;
  load: (token: string) => Promise<unknown>;
  /** Ask again this long after a failed read instead of keeping "cannot say" for the whole session. */
  retryFailedReadAfterMs?: number;
  now?: () => number;
}

type CachedRead<Name extends string> = { token: string; read: Promise<Capabilities<Name> | null>; failedAt?: number };

export function createCapabilityReader<Name extends string>(names: readonly Name[], deps: CapabilityReaderDeps) {
  const { token, load, retryFailedReadAfterMs, now = Date.now } = deps;
  let cached: CachedRead<Name> | null = null;
  const startRead = (bearer: string): CachedRead<Name> => {
    const entry: CachedRead<Name> = { token: bearer, read: Promise.resolve(null) };
    entry.read = load(bearer).then(
      (raw) => parseCapabilities(names, raw),
      () => {
        entry.failedAt = now();
        return null;
      },
    );
    return entry;
  };
  const isStale = (entry: CachedRead<Name>, bearer: string): boolean =>
    entry.token !== bearer || (retryFailedReadAfterMs !== undefined && entry.failedAt !== undefined && now() - entry.failedAt >= retryFailedReadAfterMs);
  return {
    /** true or false as the service says; null when it cannot say (no token, or the read failed). */
    async serves(name: Name): Promise<boolean | null> {
      const bearer = await token();
      if (!bearer) return null;
      if (!cached || isStale(cached, bearer)) cached = startRead(bearer);
      return (await cached.read)?.[name] ?? null;
    },
  };
}
