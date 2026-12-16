/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   IdeProblemsPanel.tsx                               :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/07/20 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/07/20 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import React from "react";
import { AlertCircle, AlertTriangle, Info } from "lucide-react";

import { useUserStore } from "@/features/auth";
import { usePageStore } from "@/store/usePageStore";
import { isDesktop } from "@/widgets/top-bar/model/desktop";
import { buildIdeFileTree, flattenIdeTree } from "@/features/ide/model/ideFileTree";
import { pagePathOf } from "@/features/ide/model/pagePathOf";
import { useDiagnosticsStore, type IdeDiagnostic } from "@/features/ide/model/diagnosticsStore";
import { useUIStore } from "@/shared/config/uiStore";
import { defaultProblemTarget, problemGroups, type ProblemResolver, type ProblemTarget } from "@/features/ide/model/problemTarget";
import { PROBLEM_COPY_FAILED, PROBLEM_ITEMS, runProblemItem } from "@/features/ide/model/problemMenu";
import { ContextMenu } from "@/shared/ui/molecules/ContextMenu";
import { menuPointOf } from "@/shared/ui/molecules/contextMenuPlace";

const EMPTY: never[] = [];

type ProblemMenu = { at: { x: number; y: number }; back: HTMLElement; target: ProblemTarget; problem: IdeDiagnostic };

function severityIcon(severity: number) {
  if (severity === 1) return <AlertCircle size={12} className="text-[var(--osio-danger)]" />;
  if (severity === 2) return <AlertTriangle size={12} className="text-[var(--osio-warning)]" />;
  return <Info size={12} className="text-[var(--osio-code-fg-muted)]" />;
}

/** Diagnostics/Problems panel (P5): every diagnostic in the store, grouped by file, click-to-open.
 *  `resolve` names each uri's file and opens it; the default knows workspace pages and the file
 *  tabs from this computer (problemTarget.ts). */
export const IdeProblemsPanel: React.FC<{ resolve?: ProblemResolver }> = ({ resolve }) => {
  const workspaceId = useUserStore((s) => s.activeWorkspace()?._id ?? "");
  const pages = usePageStore((s) => s.pages[workspaceId]) ?? EMPTY;
  const byUri = useDiagnosticsStore((s) => s.byUri);
  const tsChecked = useUIStore((s) => s.tsProblems);
  const [menu, setMenu] = React.useState<ProblemMenu | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);

  // relPath → page, so a diagnostic URI resolves back to the page it opens.
  const pageByPath = React.useMemo(() => {
    const map = new Map<string, { id: string; title: string }>();
    if (resolve) return map;
    for (const node of flattenIdeTree(buildIdeFileTree(pages))) {
      if (node.isFolder) continue;
      map.set(pagePathOf(node.page._id), {
        id: node.page._id,
        title: node.page.title,
      });
    }
    return map;
  }, [pages, resolve]);

  const groups = React.useMemo(
    () => problemGroups(byUri, resolve ?? ((uri) => defaultProblemTarget(uri, pageByPath, workspaceId))),
    [byUri, resolve, pageByPath, workspaceId],
  );

  if (groups.length === 0) {
    return (
      <div className="osio-code-empty">
        <p>No problems detected.</p>
        {isDesktop() && <p className="text-2xs text-[var(--osio-code-fg-muted)]">
          Only files open in a tab are checked: there is no project-wide check, no tsconfig and no ESLint. Errors on
          imports the editor cannot see are hidden, so a missing module is not reported.
          {!tsChecked && " TypeScript and JavaScript files are checked only when that is turned on in Settings, Editing."}
        </p>}
      </div>
    );
  }

  return (
    <div className="min-h-0 flex-1 overflow-auto py-1 text-xs">
      {groups.map((group) => (
        <div key={group.uri}>
          <button
            type="button"
            onClick={() => group.target.open()}
            className="flex min-h-6 w-full items-baseline gap-1.5 px-3 py-1 text-left font-medium text-[var(--osio-code-fg)] hover:bg-[var(--osio-code-btn-hover)]"
          >
            <span className="truncate">{group.target.label}</span>
            <span className="min-w-0 truncate text-2xs text-[var(--osio-code-fg-muted)]">{group.target.detail}</span>
            {group.stale && <span className="shrink-0 text-2xs italic text-[var(--osio-code-fg-muted)]">not re-checked</span>}
            <span className="ml-auto text-2xs tabular-nums text-[var(--osio-code-fg-muted)]">{group.diags.length}</span>
          </button>
          {group.diags
            .slice()
            .sort((a, b) => a.line - b.line)
            .map((d: IdeDiagnostic, i) => (
              <button
                key={`${group.uri}:${i}`}
                type="button"
                onClick={() => group.target.open({ line: d.line, character: d.character })}
                onContextMenu={(event) => {
                  event.preventDefault();
                  setNotice(null);
                  setMenu({ at: menuPointOf(event), back: event.currentTarget, target: group.target, problem: d });
                }}
                title={d.message}
                className="flex min-h-6 w-full items-center gap-1.5 py-0.5 pl-8 pr-3 text-left hover:bg-[var(--osio-code-btn-hover)]"
              >
                <span className="shrink-0">{severityIcon(d.severity)}</span>
                <span className="min-w-0 flex-1 truncate text-[var(--osio-code-fg-muted)]">{d.message}</span>
                <span className="shrink-0 text-2xs tabular-nums text-[var(--osio-code-fg-muted)]">
                  {d.line + 1}:{d.character + 1}
                </span>
              </button>
            ))}
        </div>
      ))}
      {notice && <p role="status" className="px-3 py-1 text-2xs text-[var(--osio-code-fg-muted)]">{notice}</p>}
      {menu && (
        <ContextMenu
          at={menu.at}
          label="Problem actions"
          items={PROBLEM_ITEMS}
          onRun={(id) => void runProblemItem(id, menu.target, menu.problem).then((done) => { if (!done) setNotice(PROBLEM_COPY_FAILED); })}
          onClose={() => { menu.back.focus(); setMenu(null); }}
        />
      )}
    </div>
  );
};
