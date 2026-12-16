// The Run panel's Live Server section (groot ADR 0122, ruling HL29 HL34): the selected folder's servers,
// each with its address, its newest requests, Open and Stop. Start, Open and Stop name the folder and
// the server's id; main asks the owner on every start and opens the address itself.
import { ExternalLink, Globe, Square } from "lucide-react";
import React from "react";

import type { EditorSession } from "./session";
import { readServers, serveRefusalCopy, shownRequests, type LiveServer } from "./liveServersModel";

type Props = { session: EditorSession; rootId: string };

export const LiveServersView: React.FC<Props> = ({ session, rootId }) => {
  const [servers, setServers] = React.useState<LiveServer[] | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [reads, setReads] = React.useState(0);
  const reread = React.useCallback(() => setReads((count) => count + 1), []);

  React.useEffect(() => session.client.onServesChanged?.(reread), [session.client, reread]);
  React.useEffect(() => {
    let live = true;
    session.client.request("serves", { root: rootId }).then(
      (answer) => { if (live) setServers(readServers(answer) ?? []); },
      () => { if (live) setServers(null); },
    );
    return () => { live = false; };
  }, [session.client, rootId, reads]);

  const ask = React.useCallback((op: "serveStart" | "serveStop" | "serveOpen", fields: Record<string, unknown>) => {
    setNotice(null);
    session.client.request(op, { root: rootId, ...fields }).then(reread, (refused: unknown) => {
      setNotice(serveRefusalCopy(refused));
      reread();
    });
  }, [session.client, rootId, reread]);

  // Unsupported here (an older main, or a machine's frame): the section is not drawn at all.
  if (servers === null) return null;
  return (
    <section aria-label="Live Server" data-live-servers="" className="shrink-0 border-t border-[var(--osio-border-default)] max-h-[45%] overflow-y-auto">
      <div className="flex items-center gap-2 px-2 py-1.5">
        <span className="min-w-0 flex-1 truncate font-medium">Live Server</span>
        <button type="button" data-serve-start="" title="Serve this folder at a local web address" className="shrink-0 rounded-sm px-1.5 py-0.5 hover:bg-[var(--osio-bg-hover)]" onClick={() => ask("serveStart", {})}>
          <Globe size={12} aria-hidden="true" className="mr-1 inline" />Start
        </button>
      </div>
      {notice ? <p role="status" data-serve-notice="" className="px-2 pb-1.5 text-[var(--osio-fg-muted)]">{notice}</p> : null}
      {servers.map((server) => <ServerRow key={server.id} server={server} onOpen={() => ask("serveOpen", { id: server.id })} onStop={() => ask("serveStop", { id: server.id })} />)}
    </section>
  );
};

type RowProps = { server: LiveServer; onOpen(): void; onStop(): void };

const ServerRow: React.FC<RowProps> = ({ server, onOpen, onStop }) => (
  <div data-live-server={server.id} className="border-t border-[var(--osio-border-default)] px-2 py-1">
    <div className="flex items-center gap-1">
      <code className="min-w-0 flex-1 select-text truncate" title={server.url}>{server.url}</code>
      <button type="button" aria-label="Open in browser" title="Open in browser" className="shrink-0 rounded-sm p-1 hover:bg-[var(--osio-bg-hover)]" onClick={onOpen}>
        <ExternalLink size={12} aria-hidden="true" />
      </button>
      <button type="button" data-serve-stop={server.id} aria-label="Stop" title="Stop" className="shrink-0 rounded-sm p-1 hover:bg-[var(--osio-bg-hover)]" onClick={onStop}>
        <Square size={12} aria-hidden="true" />
      </button>
    </div>
    {server.log.length === 0 ? (
      <p className="text-[var(--osio-fg-muted)]">No requests yet.</p>
    ) : (
      <ol aria-label="Requests" className="font-mono text-[var(--osio-fg-muted)]">
        {shownRequests(server).map((entry, index) => (
          <li key={`${entry.at}-${index}`} className="flex gap-2">
            <span className={entry.status >= 400 ? "text-[var(--osio-danger)]" : undefined}>{entry.status}</span>
            <span className="min-w-0 flex-1 truncate">{entry.path}</span>
          </li>
        ))}
      </ol>
    )}
  </div>
);
