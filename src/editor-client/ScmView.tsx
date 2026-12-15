// Source Control for this computer's folders (groot ADR 0109 U3): one root's branch, its changed files
// in the groups VS Code shows, a file's diff on a click, and the recent log. Main runs git and answers
// only parsed fields and a why; nothing here sees git's own words or a path outside the root (LF25).
import { GitBranch, RefreshCw } from "lucide-react";
import React from "react";

import { StateBlock } from "../features/ide/ui/ExplorerStates";
import { branchLabel, diffLines, refusalCopy, scmGroups, type DiffLine, type ScmCommit, type ScmFile, type ScmGroups, type ScmStatus } from "./scmModel";
import type { EditorSession } from "./session";

type Root = { id: string; label: string; missing?: boolean };
type Shown = { rel: string; staged: boolean; lines: DiffLine[] | null; error: string | null };
type Props = { session: EditorSession; epoch: number };

const GROUPS: { key: keyof ScmGroups; title: string; staged: boolean }[] = [
  { key: "conflicts", title: "Merge conflicts", staged: false },
  { key: "staged", title: "Staged changes", staged: true },
  { key: "changes", title: "Changes", staged: false },
  { key: "untracked", title: "Untracked", staged: false },
];
const LINE_TONE: Record<DiffLine["kind"], string> = {
  add: "text-[var(--osio-success)]",
  del: "text-[var(--osio-danger)]",
  hunk: "text-[var(--osio-accent)]",
  meta: "text-[var(--osio-fg-muted)]",
  context: "text-[var(--osio-fg-default)]",
};

export const ScmView: React.FC<Props> = ({ session, epoch }) => {
  const [roots, setRoots] = React.useState<Root[] | null>(null);
  const [rootId, setRootId] = React.useState<string | null>(null);
  const [status, setStatus] = React.useState<ScmStatus | null>(null);
  const [log, setLog] = React.useState<ScmCommit[]>([]);
  const [error, setError] = React.useState<string | null>(null);
  const [shown, setShown] = React.useState<Shown | null>(null);
  const [reads, setReads] = React.useState(0);

  React.useEffect(() => {
    session.client.request("roots", {}).then(
      (answer) => setRoots(((answer.roots as Root[] | undefined) ?? []).filter((root) => !root.missing)),
      () => setRoots([]),
    );
  }, [session.client, epoch]);
  React.useEffect(() => {
    if (roots && !roots.some((root) => root.id === rootId)) setRootId(roots[0]?.id ?? null);
  }, [roots, rootId]);

  React.useEffect(() => {
    if (!rootId) return;
    let live = true;
    Promise.all([session.client.request("gitStatus", { root: rootId }), session.client.request("gitLog", { root: rootId })]).then(
      ([head, history]) => {
        if (!live) return;
        setStatus(head as unknown as ScmStatus);
        setLog((history.commits as ScmCommit[] | undefined) ?? []);
        setError(null);
      },
      (refused: unknown) => {
        if (!live) return;
        setStatus(null);
        setLog([]);
        setError(refusalCopy(refused));
      },
    );
    return () => { live = false; };
  }, [session.client, rootId, epoch, reads]);

  const showDiff = React.useCallback((file: ScmFile, staged: boolean) => {
    if (!rootId) return;
    setShown({ rel: file.rel, staged, lines: null, error: null });
    session.client.request("gitDiff", { root: rootId, rel: file.rel, staged }).then(
      (answer) => setShown({ rel: file.rel, staged, lines: diffLines(typeof answer.text === "string" ? answer.text : ""), error: null }),
      (refused: unknown) => setShown({ rel: file.rel, staged, lines: null, error: refusalCopy(refused) }),
    );
  }, [session.client, rootId]);

  if (roots === null) return null;
  if (roots.length === 0) {
    return (
      <div className="flex h-full items-center justify-center">
        <StateBlock icon={GitBranch} title="No folder to show">
          <p>Add a folder of this computer in the Explorer to see its changes here.</p>
        </StateBlock>
      </div>
    );
  }
  const refresh = () => setReads((count) => count + 1);
  return (
    <div data-scm-view="" className="flex h-full min-h-0 flex-col text-xs text-[var(--osio-fg-default)]">
      <ScmHeader roots={roots} rootId={rootId} onRoot={(id) => { setRootId(id); setShown(null); }} status={status} onRefresh={refresh} />
      {error ? <p role="status" className="px-2 py-2 text-[var(--osio-fg-muted)]">{error}</p> : null}
      {status ? <ScmFiles status={status} shown={shown} onOpen={showDiff} /> : null}
      {shown ? <ScmDiff shown={shown} onClose={() => setShown(null)} /> : <ScmLog commits={log} />}
    </div>
  );
};

type HeaderProps = { roots: Root[]; rootId: string | null; onRoot(id: string): void; status: ScmStatus | null; onRefresh(): void };

const ScmHeader: React.FC<HeaderProps> = ({ roots, rootId, onRoot, status, onRefresh }) => (
  <div className="flex shrink-0 items-center gap-2 border-b border-[var(--osio-border-default)] px-2 py-1.5">
    <select aria-label="Folder" className="min-w-0 flex-1 truncate bg-transparent" value={rootId ?? ""} onChange={(event) => onRoot(event.target.value)}>
      {roots.map((root) => <option key={root.id} value={root.id}>{root.label}</option>)}
    </select>
    {status ? <span data-scm-branch="" className="flex shrink-0 items-center gap-1 text-[var(--osio-fg-muted)]"><GitBranch size={12} aria-hidden="true" />{branchLabel(status)}</span> : null}
    <button type="button" aria-label="Refresh" title="Refresh" className="shrink-0 rounded p-1 hover:bg-[var(--osio-bg-hover)]" onClick={onRefresh}>
      <RefreshCw size={12} aria-hidden="true" />
    </button>
  </div>
);

type FilesProps = { status: ScmStatus; shown: Shown | null; onOpen(file: ScmFile, staged: boolean): void };

const ScmFiles: React.FC<FilesProps> = ({ status, shown, onOpen }) => {
  const groups = scmGroups(status.files);
  if (status.files.length === 0) return <p className="px-2 py-2 text-[var(--osio-fg-muted)]">No changes.</p>;
  return (
    <div className="max-h-[45%] shrink-0 overflow-y-auto py-1">
      {GROUPS.filter((group) => groups[group.key].length > 0).map((group) => (
        <section key={group.key} data-scm-group={group.key} aria-label={group.title}>
          <h3 className="px-2 pt-1 font-semibold uppercase tracking-wide text-[var(--osio-fg-muted)]">{group.title} ({groups[group.key].length})</h3>
          <ul>
            {groups[group.key].map((file) => {
              const current = shown?.rel === file.rel && shown.staged === group.staged;
              return (
                <li key={file.rel}>
                  <button type="button" data-scm-file={file.rel} aria-current={current || undefined} className={`flex w-full items-center gap-2 px-2 py-0.5 text-left hover:bg-[var(--osio-bg-hover)] ${current ? "bg-[var(--osio-bg-hover)]" : ""}`} onClick={() => onOpen(file, group.staged)}>
                    <span className="min-w-0 flex-1 truncate">{file.from ? `${file.from} → ${file.rel}` : file.rel}</span>
                    <span className="shrink-0 font-mono text-[var(--osio-fg-muted)]">{codeOf(file, group.staged)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
};

function codeOf(file: ScmFile, staged: boolean): string {
  if (file.conflict) return "!";
  if (file.x === "?") return "U";
  return staged ? file.x : file.y;
}

const ScmDiff: React.FC<{ shown: Shown; onClose(): void }> = ({ shown, onClose }) => (
  <section data-scm-diff={shown.rel} aria-label={`Changes in ${shown.rel}`} className="flex min-h-0 flex-1 flex-col border-t border-[var(--osio-border-default)]">
    <div className="flex shrink-0 items-center gap-2 px-2 py-1">
      <span className="min-w-0 flex-1 truncate font-semibold">{shown.rel}{shown.staged ? " (staged)" : ""}</span>
      <button type="button" className="shrink-0 rounded px-1 hover:bg-[var(--osio-bg-hover)]" onClick={onClose}>Close</button>
    </div>
    {shown.error ? <p role="status" className="px-2 text-[var(--osio-fg-muted)]">{shown.error}</p> : null}
    {shown.lines && shown.lines.length === 0 ? <p className="px-2 text-[var(--osio-fg-muted)]">No text changes to show.</p> : null}
    {shown.lines && shown.lines.length > 0 ? (
      <pre className="min-h-0 flex-1 overflow-auto bg-[var(--osio-code-bg)] px-2 py-1 font-mono leading-5">
        {shown.lines.map((line, index) => <div key={index} className={LINE_TONE[line.kind]}>{line.text || " "}</div>)}
      </pre>
    ) : null}
  </section>
);

const ScmLog: React.FC<{ commits: ScmCommit[] }> = ({ commits }) => (
  <section aria-label="History" data-scm-log="" className="min-h-0 flex-1 overflow-y-auto border-t border-[var(--osio-border-default)] py-1">
    <h3 className="px-2 pt-1 font-semibold uppercase tracking-wide text-[var(--osio-fg-muted)]">History</h3>
    <ul>
      {commits.map((commit) => (
        <li key={commit.hash} className="flex items-baseline gap-2 px-2 py-0.5" title={`${commit.author} · ${new Date(commit.time * 1000).toLocaleString()}`}>
          <span className="shrink-0 font-mono text-[var(--osio-fg-muted)]">{commit.short}</span>
          <span className="min-w-0 flex-1 truncate">{commit.subject}</span>
        </li>
      ))}
    </ul>
  </section>
);
