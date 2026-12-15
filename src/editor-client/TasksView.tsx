// The Run panel for this computer's folders (groot ADR 0109 U4): one root's tasks as main detected
// them from package.json, the makefile and .vscode/tasks.json. A click asks main to run one; main
// shows its own box with the exact line and opens the terminal tab, so this page never holds a
// command (WB44) and a click only counts while the frame is armed (WB40, LF31).
import { Play, RefreshCw } from "lucide-react";
import React from "react";

import { StateBlock } from "../features/ide/ui/ExplorerStates";
import { EDITOR_SHOW_TERMINAL } from "../features/machines/model/editorFrameProtocol";
import { useArmGate } from "./armGate";
import type { EditorSession } from "./session";
import { readTaskList, runTaskRequest, startedRunNotice, taskRefusalCopy, type TaskEntry, type TaskList } from "./tasksModel";

type Root = { id: string; label: string; missing?: boolean };
type Props = { session: EditorSession; epoch: number };

export const TasksView: React.FC<Props> = ({ session, epoch }) => {
  const [roots, setRoots] = React.useState<Root[] | null>(null);
  const [rootId, setRootId] = React.useState<string | null>(null);
  const [list, setList] = React.useState<TaskList | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [reads, setReads] = React.useState(0);
  const viewRef = React.useRef<HTMLDivElement>(null);
  const armed = useArmGate(session.desktop === true, viewRef);
  const refresh = React.useCallback(() => setReads((count) => count + 1), []);

  const loadRoots = React.useCallback(() => {
    session.client.request("roots", {}).then(
      (answer) => setRoots(((answer.roots as Root[] | undefined) ?? []).filter((root) => !root.missing)),
      () => setRoots([]),
    );
  }, [session.client]);
  React.useEffect(loadRoots, [loadRoots, epoch]);
  React.useEffect(() => session.client.onRootsChanged(loadRoots), [session.client, loadRoots]);
  React.useEffect(() => {
    if (roots && !roots.some((root) => root.id === rootId)) setRootId(roots[0]?.id ?? null);
  }, [roots, rootId]);

  React.useEffect(() => {
    if (!rootId) return;
    let live = true;
    session.client.request("tasks", { root: rootId }).then(
      (answer) => {
        if (!live) return;
        const read = readTaskList(answer);
        setList(read);
        setError(read ? null : taskRefusalCopy(null));
      },
      (refused: unknown) => {
        if (!live) return;
        setList(null);
        setError(taskRefusalCopy(refused));
      },
    );
    return () => { live = false; };
  }, [session.client, rootId, epoch, reads]);

  const run = React.useCallback((task: TaskEntry) => {
    if (!rootId || !list || !armed) return;
    setNotice(null);
    session.client.request("runTask", runTaskRequest(rootId, task.id, list.listHash)).then(
      (answer) => setNotice(startedRunNotice(answer, task.label, () => session.link.tell({ type: EDITOR_SHOW_TERMINAL }))),
      (refused: unknown) => {
        setNotice(taskRefusalCopy(refused));
        refresh();
      },
    );
  }, [session.client, session.link, rootId, list, armed, refresh]);

  // Drawn from the first render: the arm gate observes this div once, as in ScmView.
  return (
    <div ref={viewRef} data-run-view="" className="flex h-full min-h-0 flex-col text-xs text-[var(--osio-fg-default)]">
      {roots?.length === 0 ? (
        <div className="flex h-full items-center justify-center">
          <StateBlock icon={Play} title="No folder to run in">
            <p>Add a folder of this computer in the Explorer to see its tasks here.</p>
          </StateBlock>
        </div>
      ) : null}
      {roots?.length ? (
        <>
          <div className="flex shrink-0 items-center gap-2 border-b border-[var(--osio-border-default)] px-2 py-1.5">
            <select aria-label="Folder" name="run-folder" className="min-w-0 flex-1 truncate bg-transparent" value={rootId ?? ""} onChange={(event) => { setRootId(event.target.value); setNotice(null); }}>
              {roots.map((root) => <option key={root.id} value={root.id}>{root.label}</option>)}
            </select>
            <button type="button" aria-label="Refresh" title="Refresh" className="shrink-0 rounded-sm p-1 hover:bg-[var(--osio-bg-hover)]" onClick={refresh}>
              <RefreshCw size={12} aria-hidden="true" />
            </button>
          </div>
          {error ? <p role="status" className="px-2 py-2 text-[var(--osio-fg-muted)]">{error}</p> : null}
          {notice ? <p role="status" data-run-notice="" className="px-2 py-1.5 text-[var(--osio-fg-muted)]">{notice}</p> : null}
          {list ? <TaskRows tasks={list.tasks} armed={armed} onRun={run} /> : null}
        </>
      ) : null}
    </div>
  );
};

type RowsProps = { tasks: TaskEntry[]; armed: boolean; onRun(task: TaskEntry): void };

const TaskRows: React.FC<RowsProps> = ({ tasks, armed, onRun }) => {
  if (tasks.length === 0) return <p className="px-2 py-2 text-[var(--osio-fg-muted)]">No tasks in package.json, a makefile or .vscode/tasks.json.</p>;
  return (
    <ul className="min-h-0 flex-1 overflow-y-auto py-1">
      {tasks.map((task) => (
        <li key={task.id} className="flex items-center gap-2 px-2 py-0.5">
          <span className="min-w-0 flex-1 truncate">{task.label}</span>
          <span className="shrink-0 font-mono text-[var(--osio-fg-muted)]">{task.source}</span>
          <button type="button" data-run-task={task.id} disabled={!armed || !task.supported} title={task.supported ? `Run ${task.label}` : "ASAP cannot run this task"} aria-label={`Run ${task.label}`} className="shrink-0 rounded-sm p-1 hover:bg-[var(--osio-bg-hover)] disabled:opacity-40" onClick={() => onRun(task)}>
            <Play size={12} aria-hidden="true" />
          </button>
        </li>
      ))}
    </ul>
  );
};
