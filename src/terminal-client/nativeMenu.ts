// The files edition's terminal view: VS Code's right-click menu is drawn by main (ctxmenu fix 2026-12-15).
// VS Code's DOM menu is cut at the view's edge; main's opens at the pointer over the whole window. The
// wire names command ids only, main labels them from its own table and answers Invalid for any other,
// which leaves the menu to VS Code. A chosen id runs VS Code's own action, through the menu's runner.
// Caveat: a menu main draws fires no onDidShow/onDidHideContextMenu (nothing on this page listens), and
// a menu with an id main does not know (the tab list's) costs one refused round trip before VS Code's own.
import type { IContextMenuDelegate } from "@codingame/monaco-vscode-api/vscode/vs/base/browser/contextmenu";
import { ActionRunner, Separator, type IAction } from "@codingame/monaco-vscode-api/vscode/vs/base/common/actions";
import { SyncDescriptor } from "@codingame/monaco-vscode-api/vscode/vs/platform/instantiation/common/descriptors";
import { ContextMenuService } from "@codingame/monaco-vscode-api/vscode/vs/platform/contextview/browser/contextMenuService";
import type { IContextMenuMenuDelegate } from "@codingame/monaco-vscode-api/vscode/vs/platform/contextview/browser/contextView";
import { IContextMenuService } from "@codingame/monaco-vscode-api/vscode/vs/platform/contextview/browser/contextView.service";
import { popNative, type NativeMenu } from "../editor-client/nativeRowMenu";

export type MenuPop = (fields: unknown) => Promise<unknown>;
type AnyMenu = IContextMenuDelegate | IContextMenuMenuDelegate;

/** Only a menu a mouse opened goes to main, which pops it at the cursor; one at an element or a point
 *  (the keyboard's) stays VS Code's, at its place. */
function openedByMouse(delegate: AnyMenu): boolean {
  const anchor: unknown = delegate.getAnchor();
  return typeof anchor === "object" && anchor !== null && "browserEvent" in anchor;
}

/** True once main drew the menu (a chosen enabled action has run, then onHide); false leaves it to VS Code. */
export async function popTerminalMenu(delegate: AnyMenu, popMenu: MenuPop): Promise<boolean> {
  if ("menuId" in delegate && delegate.menuId) return false;
  if (!delegate.getActions || !openedByMouse(delegate)) return false;
  const actions = delegate.getActions().filter((action) => action.id !== Separator.ID);
  if (actions.length === 0) return false;
  const wire = { items: actions.map((action) => ({ id: action.id, disabled: !action.enabled })), held: null };
  let chosen: IAction | undefined;
  const drew = await popNative(popMenu as NativeMenu<string>, wire, (id) => { chosen = actions.find((action) => action.id === id); });
  if (!drew) return false;
  try {
    if (chosen) await (delegate.actionRunner ?? new ActionRunner()).run(chosen, delegate.getActionsContext?.());
  } finally {
    delegate.onHide?.(!chosen);
  }
  return true;
}

export function nativeContextMenuOverride(popMenu: MenuPop) {
  class NativeContextMenuService extends ContextMenuService {
    constructor(...services: ConstructorParameters<typeof ContextMenuService>) {
      super(...services);
      // As monaco-vscode-api's standalone service, which this one replaces.
      this.configure({ blockMouse: false });
    }

    override showContextMenu(delegate: AnyMenu): void {
      void popTerminalMenu(delegate, popMenu).then((drew) => { if (!drew) super.showContextMenu(delegate); });
    }
  }
  return { [IContextMenuService.toString()]: new SyncDescriptor(NativeContextMenuService, [], true) };
}
