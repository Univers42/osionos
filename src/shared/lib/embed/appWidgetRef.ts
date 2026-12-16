/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   appWidgetRef.ts                                    :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/16 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/16 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// An app's widget inside a page is an `embed` block whose `content` names the app, never its
// address: `osionos-app:<id>`. The page then carries no address to leak or to go stale, and a
// reader's own app list decides what, if anything, is drawn (ruling apps-os AO61, AO97, AO98).
// A client that predates this reads the content as a link that is not http(s) and draws plain
// text: nothing loads there.

export const APP_WIDGET_SCHEME = "osionos-app:";

// The one shape an app id has: the bridge's and ASAP Local's randomUUID(), lower case.
const APP_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** What an embed block's content says about an app widget. `appId: null`: waiting for a pick. */
export interface AppWidgetRef {
  appId: string | null;
}

/** The content of a block that shows `appId`'s widget; with no id, of one waiting for a pick. */
export function appWidgetRef(appId: string | null = null): string {
  return appId === null ? APP_WIDGET_SCHEME : APP_WIDGET_SCHEME + appId;
}

/**
 * Null unless `content` is exactly the scheme, alone or followed by one app id: no spaces, no
 * upper case, no path, query or second id. Anything else is not an app widget block.
 */
export function parseAppWidgetRef(content: unknown): AppWidgetRef | null {
  if (typeof content !== "string" || !content.startsWith(APP_WIDGET_SCHEME)) return null;
  const rest = content.slice(APP_WIDGET_SCHEME.length);
  if (rest === "") return { appId: null };
  return APP_ID.test(rest) ? { appId: rest } : null;
}
