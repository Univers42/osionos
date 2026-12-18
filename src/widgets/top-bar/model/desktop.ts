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
 * the top bar hides its window controls (see WindowControls). On macOS the
 * shell keeps the system's own buttons, and the bar leaves their corner empty.
 */

export interface WindowControlBridge {
  minimize: () => void;
  toggleMaximize: () => void;
  close: () => void;
}

type StateListener = (on: boolean) => void;

/** What the Electron preload exposes: the controls, plus the window's maximized and full-screen
 *  state. nativeWindowButtons: the system draws close / minimize / zoom itself (macOS). */
interface ElectronBridge extends WindowControlBridge {
  isMaximized?: () => Promise<boolean>;
  onMaximizedChange?: (listener: StateListener) => () => void;
  nativeWindowButtons?: boolean;
  zoomFactor?: () => number;
  placeWindowButtons?: (barHeight: number) => void;
  isFullScreen?: () => Promise<boolean>;
  onFullScreenChange?: (listener: StateListener) => () => void;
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

/** True when the system draws the window's buttons over the bar's top-left corner (macOS). */
export function hasNativeWindowButtons(): boolean {
  return electronBridge()?.nativeWindowButtons === true;
}

// WHY 80: the system's buttons end 74 points from the window's edge (12 in, three 16-point buttons
// 23 apart, read through Accessibility on macOS 27.2.1), plus a 6-point gap; 8 is the bar's padding.
const NATIVE_CORNER_POINTS = 80;
const BAR_PADDING_PX = 8;

/** Centers the system's buttons in a bar `barHeight` CSS px tall and returns the CSS width their
 *  corner needs. Both follow the page zoom: the buttons never scale, the bar does. A shell built
 *  before zoomFactor existed reads as zoom 1 and keeps its buttons where it put them. */
export function placeNativeWindowButtons(barHeight: number): number {
  const bridge = electronBridge();
  const zoom = bridge?.zoomFactor?.() || 1;
  bridge?.placeWindowButtons?.(barHeight * zoom);
  return Math.ceil(NATIVE_CORNER_POINTS / zoom) - BAR_PADDING_PX;
}

function watchState(read: (() => Promise<boolean>) | undefined, subscribe: ((listener: StateListener) => () => void) | undefined, listener: StateListener): () => void {
  if (!subscribe) return () => {};
  let active = true;
  const unsubscribe = subscribe((on) => { if (active) listener(on); });
  void read?.().then((on) => { if (active) listener(on); }, () => {});
  return () => { active = false; unsubscribe(); };
}

/** Calls `listener` with the window's maximized state now and on every change; returns the
 *  unsubscribe function. A no-op outside Electron (and in a shell built before the state existed). */
export function watchMaximized(listener: StateListener): () => void {
  const electron = electronBridge();
  return watchState(electron?.isMaximized, electron?.onMaximizedChange, listener);
}

/** The same for full screen, where macOS hides its window buttons. */
export function watchFullScreen(listener: StateListener): () => void {
  const electron = electronBridge();
  return watchState(electron?.isFullScreen, electron?.onFullScreenChange, listener);
}
