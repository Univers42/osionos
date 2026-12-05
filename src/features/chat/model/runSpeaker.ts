/**
 * Who speaks in a run (bots BT3, BT5): the agent the service resolved for the run, as
 * `run.started` and `write.applied` name it. The service never takes it from the request,
 * so it wins over the agent the client asked for.
 */

export interface RunSpeaker {
  kind: "builtin" | "custom";
  id: string;
  name: string;
  version: number;
}

/**
 * The speaker of a frame: null is the general assistant, undefined a frame that names
 * none (an older service) or a malformed one — the caller then changes nothing.
 */
export function speakerFromEvent(data: Record<string, unknown>): RunSpeaker | null | undefined {
  const agent = data.agent;
  if (agent === null) return null;
  if (typeof agent !== "object") return undefined;
  const { kind, id, name, version } = agent as Record<string, unknown>;
  if (kind !== "builtin" && kind !== "custom") return undefined;
  if (typeof id !== "string" || id === "" || typeof name !== "string" || typeof version !== "number") return undefined;
  return { kind, id, name, version };
}
