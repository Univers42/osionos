import { BoardStoreError, boardCss, createHostedStore, mountBoard, type BoardHandle, type BoardTheme, type HostedBoardApi } from "@hydrawn/board";

import { API_BASE } from "@/shared/api/client";

import { createBoardLookup, createBridgeBoardApi, type BridgeBoardApiDeps } from "./bridgeBoardApi";
import { readNewBoardsLocally } from "./newBoardRead";
import { whiteboardToken } from "./whiteboardToken";

/**
 * The board drawn in this page: hydrawn's library (`vendor/hydrawn-board`), mounted into an
 * open shadow root and saving through the bridge with the whiteboard token. Reached only by a
 * dynamic import from `InProcessBoard`, so none of it is in the entry chunk.
 */

let sheet: CSSStyleSheet | null = null;

/** One parsed copy of the board's stylesheet, adopted by every board's shadow root. */
function boardSheet(): CSSStyleSheet {
  if (sheet === null) {
    sheet = new CSSStyleSheet();
    sheet.replaceSync(boardCss);
  }
  return sheet;
}

export const boardDeps = (workspaceId: string): BridgeBoardApiDeps => ({
  baseUrl: API_BASE,
  token: async () => (await whiteboardToken())?.token ?? null,
  refusal: (status, code, message) => new BoardStoreError(status, code, message),
  ...(workspaceId ? { workspaceId } : {}),
});

// One client per workspace ("" where boards belong to the account), each with its own memory
// of which boards exist: a slug drawn in two workspaces is two boards.
const clients = new Map<string, HostedBoardApi>();

function clientOf(workspaceId: string): HostedBoardApi {
  let client = clients.get(workspaceId);
  if (!client) {
    const deps = boardDeps(workspaceId);
    client = readNewBoardsLocally(createBridgeBoardApi(deps), { hasBoard: createBoardLookup(deps), refusal: deps.refusal });
    clients.set(workspaceId, client);
  }
  return client;
}

export interface InProcessBoardOptions {
  slug: string;
  /** The block's title, read when the first save creates the board. */
  title: () => string;
  theme: BoardTheme;
  /** The workspace that keeps the board (ASAP Local); "" where boards belong to the account. */
  workspaceId?: string;
}

export async function mountInProcessBoard(shadow: ShadowRoot, { slug, title, theme, workspaceId = "" }: InProcessBoardOptions): Promise<BoardHandle> {
  shadow.adoptedStyleSheets = [boardSheet()];
  const store = createHostedStore(clientOf(workspaceId), title);
  return mountBoard(shadow, { store, slug, title: title(), theme });
}
