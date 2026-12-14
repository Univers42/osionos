/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   index.ts                                           :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */
export { MAX_URL, isBrowsableUrl, normalizeBrowserUrl, readAddress } from "./browserUrl";
export type { AddressReading, AddressRefusal } from "./browserUrl";
export { isPrivateAddress } from "./privateAddress";
export { DEFAULT_SEARCH_TEMPLATE, addressOrSearch, fillSearchTemplate, isSearchTemplate } from "./searchTemplate";
export { browserBackend, chooseBrowserBackend, desktopBrowserBridge, onBrowserChord, webTabMode } from "./browserBackend";
export type { BrowserAction, BrowserBackend, BrowserChord, BrowserProblem, BrowserState, ChordEvent, DesktopBrowserBridge, OpenResult, ProblemKind } from "./browserBackend";
export { createWebBackend } from "./webBackend";
export type { WebBackendDeps } from "./webBackend";
export { forgetWebTabIntent, markWebTabIntent, webTabIntent } from "./webTabIntent";
export type { WebTabIntent } from "./webTabIntent";
