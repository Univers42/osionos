import { isBoardSlug } from "./boardRefs";
import { boardCaller, type BridgeBoardApiDeps } from "./bridgeBoardApi";

/** A board as the gallery lists it: hydrawn's `BoardSummary`, the fields the gallery shows. */
export interface ListedBoard {
  slug: string;
  title: string;
  elementCount: number;
  updatedAt: string;
  /** When its picture was last drawn; null while it has none. */
  thumbnailAt: string | null;
}

export interface BoardDirectory {
  /** The workspace's live boards, newest first. */
  list(): Promise<ListedBoard[]>;
  /** The board's picture, or null when it has none or it cannot be read. */
  picture(slug: string): Promise<Blob | null>;
  remove(slug: string): Promise<void>;
}

// 100 a page is the route's maximum; 10 pages is past any server's board limit (200).
const PAGE = 100;
const MAX_PAGES = 10;

function listedBoard(raw: unknown): ListedBoard | null {
  if (typeof raw !== "object" || raw === null) return null;
  const { slug, title, elementCount, updatedAt, thumbnailAt } = raw as Record<string, unknown>;
  if (!isBoardSlug(slug) || typeof title !== "string" || typeof updatedAt !== "string") return null;
  return { slug, title, elementCount: typeof elementCount === "number" ? elementCount : 0, updatedAt, thumbnailAt: typeof thumbnailAt === "string" ? thumbnailAt : null };
}

/** The board routes a gallery needs beyond what the drawing library calls: the list, a board's
 *  picture and its removal. Scoped like the library's own calls (`deps.workspaceId`). */
export function createBoardDirectory(deps: BridgeBoardApiDeps): BoardDirectory {
  const call = boardCaller(deps);
  return {
    async list() {
      const boards: ListedBoard[] = [];
      let cursor: string | null = "0";
      for (let page = 0; cursor !== null && page < MAX_PAGES; page += 1) {
        const response = await call(`?limit=${PAGE}&cursor=${encodeURIComponent(cursor)}`);
        const body = (await response.json()) as { boards?: unknown; nextCursor?: unknown };
        for (const raw of Array.isArray(body.boards) ? body.boards : []) {
          const board = listedBoard(raw);
          if (board) boards.push(board);
        }
        cursor = typeof body.nextCursor === "string" ? body.nextCursor : null;
      }
      return boards;
    },
    async picture(slug) {
      try {
        return await (await call(`/${slug}/thumbnail`)).blob();
      } catch {
        return null;
      }
    },
    async remove(slug) {
      await call(`/${slug}`, { method: "DELETE" });
    },
  };
}
