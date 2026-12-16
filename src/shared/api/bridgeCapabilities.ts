import { createCapabilityReader } from "./capabilityReader";

/**
 * Which optional features the bridge serves, read once per session from GET /api/capabilities
 * (scripts/bridge-capabilities.mjs).
 *
 * A feature's own route answers 404 while the feature is off, and Chrome logs every 404 as a
 * console error (#293), so a caller asks here first and skips a route the bridge does not serve.
 *
 * Caveat: `null` means "cannot say" (signed out, a bridge older than the route, no network); the
 * caller then asks its route as it did before, so an older bridge still logs that 404, and its
 * own GET /api/capabilities 404 every RETRY_FAILED_READ_MS while something asks. A failed read is
 * asked again after that long (F18: a desktop whose first read failed must still turn machines on);
 * 10 s is a guess, not a measurement: under the machine poll's slowest tick, and few enough reads
 * that a bridge failing every one sees one per 10 s, not one per media sign.
 */

export type BridgeCapability = "recs" | "publish" | "mediaSign" | "h6Attach" | "h6Machines" | "appApprovals";

const NAMES: readonly BridgeCapability[] = ["recs", "publish", "mediaSign", "h6Attach", "h6Machines", "appApprovals"];

const RETRY_FAILED_READ_MS = 10_000;

const reader = createCapabilityReader(NAMES, {
  // No bridge configured (an offline build): nothing to ask, and a relative URL would 404 on the app.
  token: async () => {
    const client = await import("./client");
    return client.API_BASE ? client.getActivePageJwt() : null;
  },
  load: async (bearer) => (await import("./client")).api.get<unknown>("/api/capabilities", bearer),
  retryFailedReadAfterMs: RETRY_FAILED_READ_MS,
});

/** Whether the bridge serves `name`: true, false, or null when it cannot say. */
export const bridgeServes = (name: BridgeCapability): Promise<boolean | null> => reader.serves(name);
