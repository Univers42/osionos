// "Open in Integrated Terminal" from This computer's frame: main has queued the ticketed shell, and
// the frame asks the page to show the panel it lands in (ADR 0109 WB13). Seen in the packaged smoke:
// the section ignored the message, so the view was never placed and no shell started.
import assert from "node:assert/strict";
import test from "node:test";

import { onMessageFrom } from "@/features/machines/ui/DesktopFoldersSection";
import { onRunFrameMessage } from "@/features/machines/ui/DesktopRunTasks";
import { EDITOR_SHOW_TERMINAL } from "@/features/machines/model/editorFrameProtocol";
import { useWorkbenchStore } from "@/widgets/workbench/model/workbenchStore";

test("a show-terminal message from This computer's frame opens the dock on the terminal", () => {
  useWorkbenchStore.setState({ dockOpen: false, dockTab: "problems" });
  onMessageFrom(undefined)({ type: EDITOR_SHOW_TERMINAL });
  const { dockOpen, dockTab } = useWorkbenchStore.getState();
  assert.deepEqual({ dockOpen, dockTab }, { dockOpen: true, dockTab: "terminal" });
});

test("a show-terminal message from the Run panel's frame opens the dock on the terminal (WB43)", () => {
  useWorkbenchStore.setState({ dockOpen: false, dockTab: "problems" });
  onRunFrameMessage({ type: EDITOR_SHOW_TERMINAL });
  const { dockOpen, dockTab } = useWorkbenchStore.getState();
  assert.deepEqual({ dockOpen, dockTab }, { dockOpen: true, dockTab: "terminal" });
});
