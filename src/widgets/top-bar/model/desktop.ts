/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   desktop.ts                                         :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/06/25 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/06/25 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

/**
 * Desktop-shell detection + window-control bindings. Electron exposes
 * `window.osionosDesktop` (preload bridge: minimize/toggleMaximize/close);
 * Tauri exposes `window.__TAURI__`. On the plain web both are undefined and
 * the top bar hides its window controls (see WindowControls).
 */

export interface WindowControlBridge {
  minimize: () => void;
  toggleMaximize: () => void;
  close: () => void;
}

/** What the Electron preload exposes: the controls, plus the window's maximized state. */
interface ElectronBridge extends WindowControlBridge {
  isMaximized?: () => Promise<boolean>;
  onMaximizedChange?: (listener: (maximized: boolean) => void) => () => void;
}

interface TauriWindowApi {
  minimize: () => Promise<void>;
  toggleMaximize: () => Promise<void>;
  close: () => Promise<void>;
}

interface TauriGlobal {
  window?: { getCurrentWindow: () => TauriWindowApi };
}

function electronBridge(): ElectronBridge | null {
  return (globalThis as unknown as { osionosDesktop?: ElectronBridge }).osionosDesktop ?? null;
}

function tauriGlobal(): TauriGlobal | null {
  return (globalThis as unknown as { __TAURI__?: TauriGlobal }).__TAURI__ ?? null;
}

/** True when running inside the Electron or Tauri desktop shell. */
export function isDesktop(): boolean {
  return electronBridge() !== null || tauriGlobal()?.window != null;
}

/** Window min/max/close callbacks for the active shell, or null on the web. */
export function windowControls(): WindowControlBridge | null {
  const electron = electronBridge();
  // contextBridge clones every argument it is handed, and a React click event
  // cannot be cloned: passed as onClick directly, the bridge threw before any IPC.
  if (electron) {
    return {
      minimize: () => electron.minimize(),
      toggleMaximize: () => electron.toggleMaximize(),
      close: () => electron.close(),
    };
  }
  const tauri = tauriGlobal();
  if (tauri?.window) {
    const current = () => tauri.window!.getCurrentWindow();
    return {
      minimize: () => { void current().minimize(); },
      toggleMaximize: () => { void current().toggleMaximize(); },
      close: () => { void current().close(); },
    };
  }
  return null;
}

/** Calls `listener` with the window's maximized state now and on every change; returns the
 *  unsubscribe function. A no-op outside Electron (and in a shell built before the state existed). */
export function watchMaximized(listener: (maximized: boolean) => void): () => void {
  const electron = electronBridge();
  if (!electron?.onMaximizedChange) return () => {};
  let active = true;
  const unsubscribe = electron.onMaximizedChange((maximized) => { if (active) listener(maximized); });
  void electron.isMaximized?.().then((maximized) => { if (active) listener(maximized); }, () => {});
  return () => { active = false; unsubscribe(); };
}
