/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   browserPaneView.ts                                 :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// What a web tab shows, decided from plain data so the restore rule (ADR 0111 BD14) is
// tested without a DOM: no page loads until the user asked for it in this session.
import { isSameOrigin } from "@/shared/lib/embed";
import { isPreviewAddress, isSearchIntent, type BrowserBackend, type BrowserChord, type BrowserProblem, type BrowserState, type OpenResult, type ProblemKind, type WebTabIntent } from "@/shared/lib/webTab";

export type PaneView = "blank" | "load" | "ended" | "page" | "problem";

export interface PaneFacts {
  state: BrowserState | null;
  /** The tab's stored address; absent on an empty web tab. */
  url: string | undefined;
  /** Whether this session asked the backend to open the tab. */
  requested: boolean;
}

// A preview that would wait for Load has no token left to load with: main minted it for one open
// and the app never mints another (ADR 0112 LP10), so it says ended instead of offering Load.
export function paneView(facts: PaneFacts): PaneView {
  const view = viewOf(facts);
  return view === "load" && isPreviewAddress(facts.state?.url ?? facts.url) ? "ended" : view;
}

function viewOf({ state, url, requested }: PaneFacts): PaneView {
  if (state?.problem) return "problem";
  if (state) return state.live ? "page" : "load";
  if (requested) return "page";
  return url ? "load" : "blank";
}

// Ruling 2026-12-16 (WR-1, WR-2): main closes a hidden view to save memory. Its owner coming back to
// the tab is them asking for the page, so it loads again without the Load button; a tab closed while
// it was on screen keeps the button, or two visible tabs could close each other for room forever.
/** The close a return opens again, 0 when this state waits for its button. */
export function returnOpens(state: BrowserState | null): number {
  const retired = state?.retired;
  if (!state || !retired || state.live || state.problem || isPreviewAddress(state.url)) return 0;
  return retired.why === "idle" || !retired.wasShown ? retired.n : 0;
}

/** `armed`: the close this tab was seen hidden with. `opening`: the close it is loading again for. */
export interface ReturnMemory { armed: number; opening: number }
const NO_RETURN: ReturnMemory = { armed: 0, opening: 0 };

/** One step of a tab's return: it opens only for a close it was hidden with, once. The same object
 *  comes back when nothing changed, so a render can compare by identity.
 *  Caveat: "shown" is the tab being its pane's front tab. A view closed under a dialog left open
 *  over a front tab was never hidden to this rule, and waits for its button. */
export function returnMemory(memory: ReturnMemory, close: number, shown: boolean): ReturnMemory {
  let next = NO_RETURN;
  if (close && !shown) next = { armed: close, opening: 0 };
  else if (close && (memory.armed === close || memory.opening === close)) next = { armed: 0, opening: close };
  return next.armed === memory.armed && next.opening === memory.opening ? memory : next;
}

/** `spentFor`: the address whose one automatic reload is used up. */
export interface RetryMemory { spentFor: string | null; wasShown: boolean }

/** WR-11: a load main calls retryable is asked again once, when the network comes back while the
 *  tab is shown or when the tab is shown again; a second failure of that address keeps its button. */
export function retryStep(memory: RetryMemory, state: BrowserState | null, shown: boolean, cameOnline: boolean): { memory: RetryMemory; reload: boolean } {
  const loaded = Boolean(state?.live && !state.problem && !state.loading);
  const spentFor = loaded ? null : memory.spentFor;
  const failing = Boolean(state?.live && state.problem?.kind === "failed" && state.problem.retryable === true);
  const asked = shown && (cameOnline || !memory.wasShown);
  const reload = failing && asked && spentFor !== state?.url;
  return { memory: { spentFor: reload && state ? state.url : spentFor, wasShown: shown }, reload };
}

const PROBLEM_MESSAGE: Readonly<Record<ProblemKind, string>> = {
  certificate: "The site's certificate is not trusted and the app does not accept it.",
  blocked: "The app does not open this page in a web tab.",
  failed: "The page could not be reached.",
  crashed: "The page stopped working.",
};

// What main says of a page it blocked, where the plain line would mislead.
const BLOCKED_MESSAGE: Readonly<Record<string, string>> = {
  "mixed-content": "An http page cannot show inside this https app.",
  "address-changed": "This app no longer answers from where it was added, so its page was not shown. If you moved it, remove the app and add it again.",
};

export function problemMessage(problem: BrowserProblem): string {
  const said = problem.kind === "blocked" && Object.hasOwn(BLOCKED_MESSAGE, problem.detail) ? BLOCKED_MESSAGE[problem.detail] : undefined;
  return said ?? PROBLEM_MESSAGE[problem.kind];
}

export const PREVIEW_ENDED = "This preview ended. Open the file again from the Explorer.";

const REFUSAL_MESSAGE: Readonly<Record<Exclude<OpenResult, { ok: true }>["reason"], string>> = {
  "not-an-address": "That is not a web address.",
  "refused-scheme": "Web tabs open http and https addresses only.",
  "too-long": "That address is too long.",
  off: "Web tabs are turned off in this app.",
  "refused-template": "The web search engine is not an https address with {query} in it.",
  ended: PREVIEW_ENDED,
  gone: "This app has no address any more.",
};

export const openRefusalMessage = (result: OpenResult): string | null => (result.ok ? null : REFUSAL_MESSAGE[result.reason]);

export type ChordAction = "address" | "close" | "launcher";

const CHORD_ACTION = new Map<string, ChordAction>([
  ["address" satisfies BrowserChord, "address"],
  ["close-tab" satisfies BrowserChord, "close"],
  ["launcher" satisfies BrowserChord, "launcher"],
]);

/** What a chord pressed inside the native view does here; the native view keeps the keys, so
 *  the launcher's chord reaches the page only this way. */
export const chordAction = (chord: string): ChordAction | null => CHORD_ACTION.get(chord) ?? null;

/** Caveat: an iframe that fires no load event in this time is taken as a site refusing to be
 *  embedded. A slow site looks refused too, and a site that frames a blank page instead of
 *  refusing fires load and is not detected; the new-tab button covers both. */
export const WEB_FRAME_LOAD_TIMEOUT_MS = 8000;

export interface WebTabRef { tabId: string; url?: string; appId?: string }

/** What an app opened from its web address shows in its address field (ruling OR7): its name while
 *  the top frame is on its home origin or has not loaded yet, the origin it went to while away, so
 *  a sign-in page on another site never reads as the app. */
export function appChromeLabel(url: string, homeOrigin: string, name: string): string {
  if (name && (!url || isSameOrigin(url, homeOrigin))) return name;
  try {
    const { origin } = new URL(url);
    return origin === "null" ? url : origin;
  } catch {
    return url;
  }
}

/** A tab opened in this session with an address loads at once, one opened for a search searches;
 *  one opened for a preview asks main to show it; any other waits for a click. */
export function startWebTab(backend: Pick<BrowserBackend, "open" | "search" | "openPreview" | "openApp">, tab: WebTabRef, intent: WebTabIntent | null): Promise<OpenResult> | null {
  // An app is opened by its id and nothing else: its stored address is never handed to open.
  if (tab.appId) return intent === "load" ? backend.openApp(tab.tabId, tab.appId) : null;
  if (isSearchIntent(intent)) return backend.search(tab.tabId, intent.template, intent.search);
  if (intent === "preview") return tab.url ? backend.openPreview(tab.tabId, tab.url) : null;
  if (intent === "live-preview") return tab.url ? backend.openPreview(tab.tabId, tab.url, { live: true }) : null;
  return intent === "load" && tab.url ? backend.open(tab.tabId, tab.url) : null;
}

// A page with no <title> yet reports "", which would wipe the tab's stored name mid-load. An app
// opened from its web address keeps its own name: the name is what OR7 shows at home, and a page
// title ("Inbox (3)") would rename the app on every unread count.
/** The url and title to store for `tab` after `state`, null when nothing changes. */
export function storedTabPatch(tab: WebTabRef & { title?: string; homeOrigin?: string }, state: BrowserState | null): { url: string; title: string | undefined } | null {
  if (!state) return null;
  const title = tab.homeOrigin ? tab.title : state.title || tab.title;
  return state.url === tab.url && title === tab.title ? null : { url: state.url, title };
}
