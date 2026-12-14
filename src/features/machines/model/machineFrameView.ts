// What a machine's section mounts for its state (F14). Remounting the frame reloads its page and
// drops the folders the person had open, so a link that drops for a moment keeps the frame and puts
// the state's line above it; a state that cannot serve replaces it, since main refuses every read.
import type { MachineState } from "./localMachines";

export type MachineFrameView = "frame" | "frame-with-status" | "status";

const PASSING: readonly MachineState[] = ["connecting", "idle"];

export function machineFrameView(state: MachineState, shown: boolean): MachineFrameView {
  if (state === "ready") return "frame";
  return shown && PASSING.includes(state) ? "frame-with-status" : "status";
}
