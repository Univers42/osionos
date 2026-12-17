/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   UpdateButton.tsx                                   :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/06/25 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/06/25 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import React, { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { cx } from "@osionos/ui/shared/classNames";
import { ConfirmDialog } from "@osionos/ui/molecules/ConfirmDialog";
import { useUserStore } from "@/features/auth";
import { useToastStore } from "@osionos/ui/primitives/useToastStore";
import { usePageStore } from "@/store/usePageStore";
import { rebuildServerUp, runHostRebuild } from "../model/rebuild";
import { CHECK_EVERY_MS, checkNotice, desktopUpdater, installNotice, pendingVersion, progressLabel, type DesktopUpdater, type UpdateProgress, type UpdateState } from "../model/desktopUpdate";

/**
 * Update button (blue). In the ASAP Local desktop app it updates the installed app: the shell
 * finds the newest release, asks in its own box, checks who built it, installs it and restarts.
 * It also asks the shell at start and every half hour; when a newer release is out the button
 * fills, shines and names the version, so the user sees it without clicking. Installing still
 * waits for a click and the shell's confirm box (asap ADR 0128, UP3).
 * In a browser, when the host rebuild daemon (`make rebuild-server`) is running it rebuilds the
 * Docker stack via `make all` — a sandboxed browser button can't run host commands itself, hence
 * the daemon. When the daemon is off it falls back to pulling the latest workspace.
 */
export const UpdateButton: React.FC = () => {
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [progress, setProgress] = useState<UpdateProgress | null>(null);
  const [pending, setPending] = useState<string | null>(null);

  // A failed background check says nothing: the button only shines on a positive answer.
  useEffect(() => {
    const updater = desktopUpdater();
    if (!updater) return;
    let alive = true;
    const look = () => { updater.check().then((state) => { if (alive) setPending(pendingVersion(state)); }, () => {}); };
    look();
    const timer = setInterval(look, CHECK_EVERY_MS);
    return () => { alive = false; clearInterval(timer); };
  }, []);

  async function updateApp(updater: DesktopUpdater): Promise<void> {
    const toast = useToastStore.getState();
    const state: UpdateState = await updater.check().catch((error: unknown) => ({ supported: true, error: error instanceof Error ? error.message : String(error) }));
    setPending(pendingVersion(state));
    const notice = checkNotice(state);
    if (notice || !state.latest) {
      if (notice) toast.push(notice);
      return;
    }
    const stop = updater.onProgress(setProgress);
    try {
      const done = installNotice(await updater.install(state.latest), state.latest);
      if (done) toast.push(done);
    } catch (error) {
      toast.push({ kind: "error", title: "The update did not install", description: error instanceof Error ? error.message : String(error) });
    } finally {
      stop();
      setProgress(null);
    }
  }

  async function refresh(): Promise<void> {
    const user = useUserStore.getState();
    const workspace = user.activeWorkspace();
    const jwt = user.activePageJwt() ?? "";
    if (workspace) await usePageStore.getState().fetchPages(workspace._id, jwt, true);
  }

  async function onUpdate(): Promise<void> {
    if (busy) return;
    setBusy(true);
    try {
      const updater = desktopUpdater();
      if (updater) {
        await updateApp(updater);
        return;
      }
      if (await rebuildServerUp()) {
        setConfirming(true);
        return;
      }
      await refresh();
      useToastStore.getState().push({ kind: "info", title: "Workspace refreshed", description: "Run `make rebuild-server` so Update rebuilds the app." });
    } finally {
      setBusy(false);
    }
  }

  async function onConfirmRebuild(): Promise<void> {
    setConfirming(false);
    setBusy(true);
    try {
      useToastStore.getState().push({ kind: "info", title: "Rebuilding via make all…", description: "Takes a few minutes — watch the rebuild-server terminal." });
      const result = await runHostRebuild();
      if (result.ok) {
        useToastStore.getState().push({ kind: "success", title: "Rebuild complete", description: "Reloading…" });
        setTimeout(() => globalThis.location.reload(), 900);
      } else {
        useToastStore.getState().push({ kind: "error", title: "Rebuild failed", description: result.message ?? "See the rebuild-server terminal." });
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
    <button
      type="button"
      aria-label={pending ? `ASAP Local ${pending} is out — update and restart` : desktopUpdater() ? "Update ASAP Local to the newest release" : "Update — rebuild the app (make all) or refresh the workspace"}
      title={pending ? `ASAP Local ${pending} is out. Click to update and restart.` : undefined}
      disabled={busy}
      onClick={() => { void onUpdate(); }}
      className={cx(
        "inline-flex h-[var(--osio-control-h-sm)] items-center gap-1.5 rounded-[var(--osio-radius-control)] border px-2.5 text-xs font-semibold transition-[background-color,border-color,color,transform] duration-[var(--osio-dur-fast)] ease-[var(--osio-ease-standard)] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--osio-update)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--osio-topbar-bg)] disabled:opacity-60 disabled:active:scale-100",
        pending
          ? "osio-update-ready border-[var(--osio-update)] bg-[var(--osio-update)] text-[var(--osio-update-fg)] hover:bg-[var(--osio-update-hover)]"
          : "border-[var(--osio-update)]/25 bg-[var(--osio-update)]/12 text-[var(--osio-update)] hover:border-[var(--osio-update)]/40 hover:bg-[var(--osio-update)]/18",
      )}
    >
      <RefreshCw size={12} aria-hidden className={busy ? "animate-spin" : undefined} />
      <span aria-live="polite" className="tabular-nums">{progressLabel(progress, pending)}</span>
    </button>
    {confirming ? (
      <ConfirmDialog
        title="Rebuild the stack?"
        confirmLabel="Rebuild"
        onCancel={() => setConfirming(false)}
        onConfirm={() => { void onConfirmRebuild(); }}
      >
        Rebuild the ft_transcendence stack via `make all`? This recreates the containers and takes a few minutes.
      </ConfirmDialog>
    ) : null}
    </>
  );
};
