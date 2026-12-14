// The files edition's terminal view (groot ADR 0109 WB3): VS Code's terminal menu Paste and its
// paste keybinding read the clipboard through main, which answers "" off this view or inside the
// key hold (ADR 0097 TP7). A typed read ("selection", the find buffer) stays VS Code's own page-local
// store, as in the browser service.
import { SyncDescriptor } from "@codingame/monaco-vscode-api/vscode/vs/platform/instantiation/common/descriptors";
import { BrowserClipboardService } from "@codingame/monaco-vscode-api/vscode/vs/platform/clipboard/browser/clipboardService";
import { IClipboardService } from "@codingame/monaco-vscode-api/vscode/vs/platform/clipboard/common/clipboardService.service";

export type ClipboardRead = () => Promise<string>;

export function mainClipboardOverride(readClipboard: ClipboardRead) {
  class MainClipboardService extends BrowserClipboardService {
    override async readText(type?: string): Promise<string> {
      if (type) return super.readText(type);
      const text = await readClipboard().catch(() => "");
      return typeof text === "string" ? text : "";
    }
  }
  return { [IClipboardService.toString()]: new SyncDescriptor(MainClipboardService, [], true) };
}
