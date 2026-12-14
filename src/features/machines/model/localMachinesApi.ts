// The files edition's own machine calls (contract h6Machines), not the hosted /api/machines ones in
// machinesApi.ts. Each asks the capability first, as databasesApi does, so a desktop that does not
// serve machines (Windows, an older build) is never asked a route it would 404.
import { bridgeServes } from "@/shared/api/bridgeCapabilities";
import { api, getActivePageJwt } from "@/shared/api/client";

import type { AddMachineBody } from "./addLocalMachineForm";
import { addFailure, connectAnswer, forgetFailure, parseLocalMachines, type LocalMachine } from "./localMachines";
import { unservedKind, type MachineListAnswer } from "./machinePolling";

export type MachineCallOutcome<T> = { kind: "ok"; value: T } | { kind: "disabled" } | { kind: "error"; message: string };

const jwt = (): string | undefined => getActivePageJwt() ?? undefined;
const machinePath = (id: string): string => `/api/systems/${encodeURIComponent(id)}`;

async function call<T>(run: () => Promise<T>, failure: (error: unknown) => string): Promise<MachineCallOutcome<T>> {
  const unserved = unservedKind(await bridgeServes("h6Machines"));
  if (unserved === "disabled") return { kind: "disabled" };
  if (unserved === "error") return { kind: "error", message: failure(null) };
  try {
    return { kind: "ok", value: await run() };
  } catch (error) {
    return { kind: "error", message: failure(error) };
  }
}

export async function listLocalMachines(): Promise<MachineListAnswer> {
  const outcome = await call(async () => parseLocalMachines(await api.get<unknown>("/api/systems", jwt())), () => "");
  return outcome.kind === "ok" ? { kind: "ok", machines: outcome.value } : { kind: outcome.kind };
}

// Stays pending while the owner answers the desktop's two boxes, so the caller shows that it waits.
export const addLocalMachine = (body: AddMachineBody): Promise<MachineCallOutcome<null>> =>
  call(async () => {
    await api.post<unknown>("/api/systems", body, jwt());
    return null;
  }, addFailure);

export const connectLocalMachine = (machine: LocalMachine): Promise<MachineCallOutcome<Pick<LocalMachine, "state" | "route">>> =>
  call(
    async () => connectAnswer(await api.post<unknown>(`${machinePath(machine.id)}/connect`, {}, jwt()), machine.routes),
    () => "ASAP could not reach this machine. Try again.",
  );

export const forgetLocalMachine = (id: string): Promise<MachineCallOutcome<null>> =>
  call(async () => {
    await api.delete<unknown>(machinePath(id), jwt());
    return null;
  }, forgetFailure);
