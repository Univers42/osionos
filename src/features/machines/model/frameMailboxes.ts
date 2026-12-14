// The two kinds of files frame the app sends menu requests to (WB3): a file tab's frame, named by
// its file key, and an Explorer section's frame, named by its machine id ("" for this computer).
import React from "react";

import { openAndFocusPanel } from "@/widgets/activity-rail/model/panelFocus";
import { EDITOR_REVEAL, type AppToEditor } from "./editorFrameProtocol";
import { createFrameMailbox, type FrameMailbox } from "./frameMailbox";

export const fileTabFrames = createFrameMailbox<AppToEditor>();
export const folderFrames = createFrameMailbox<AppToEditor>();

/** Registers a frame's `post` under `name` once the frame listens, again after it restarts. */
export function useFrameMailbox(mailbox: FrameMailbox<AppToEditor>, name: string, starts: number, post: (message: AppToEditor) => void): void {
  React.useEffect(() => (starts > 0 ? mailbox.register(name, post) : undefined), [mailbox, name, starts, post]);
}

/** Opens the Explorer and asks the section that lists the file to unfold to it and select it. */
export function revealFileInExplorer(key: string, machine: string | undefined): void {
  openAndFocusPanel("files");
  folderFrames.send(machine ?? "", { type: EDITOR_REVEAL, key });
}
