/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   appHealth.ts                                       :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/16 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/16 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// What this device last saw of an app's addresses (Apps OS S1, ruling apps-os AO19, AO20, AO24).
// The desktop checks from the owner's machine and tells this page. The answers stay in memory:
// this file has no request and no storage, so reachability never reaches a server or another
// device. The web build and remote profiles have no bridge, and show no health at all.

import { create } from "zustand";

import { withHealthDetail, type AppHealthDetail } from "./appHealthDetail";

export type AppHealthState = "checking" | "up" | "down" | "address_changed" | "refused_address";

/** One address of one app, as the desktop last saw it. */
export interface AppHealthEntry {
  readonly appId: string;
  readonly endpointId: string;
  readonly state: AppHealthState | "removed";
}

export interface AppHealthBridge {
  list(): Promise<AppHealthEntry[]>;
  /** The owner opening or re-checking one app: the act the desktop waits for before it asks (AO19). */
  check(appId: string): void;
  onChange(listener: (change: AppHealthEntry) => void): () => void;
}

type HealthScope = { osionosDesktop?: { appHealth?: AppHealthBridge } };
type HealthByApp = Readonly<Record<string, Readonly<Record<string, AppHealthState>>>>;

const STATES: ReadonlySet<string> = new Set(["checking", "up", "down", "address_changed", "refused_address"]);

export const APP_HEALTH_LABEL: Readonly<Record<AppHealthState, string>> = {
  checking: "Checking",
  up: "Answering",
  down: "Not answering from this device",
  address_changed: "Answers from another network than before",
  refused_address: "Resolves to an address no app can use",
};

const without = <V>(record: Readonly<Record<string, V>>, key: string): Record<string, V> => Object.fromEntries(Object.entries(record).filter(([name]) => name !== key));

/** The stored states after one change: a removed address leaves, an unknown state is ignored. */
export function withAppHealthChange(byApp: HealthByApp, change: AppHealthEntry): HealthByApp {
  if (typeof change?.appId !== "string" || typeof change.endpointId !== "string") return byApp;
  if (change.state !== "removed" && !STATES.has(change.state)) return byApp;
  const others = without(byApp[change.appId] ?? {}, change.endpointId);
  const next = change.state === "removed" ? others : { ...others, [change.endpointId]: change.state };
  return Object.keys(next).length > 0 ? { ...byApp, [change.appId]: next } : without(byApp, change.appId);
}

/** One word for the whole app: it opens if any address answers; an address that moved needs
 *  its owner before a plain miss does. null when nothing was checked in this run. */
export function appHealthSummary(states: Readonly<Record<string, AppHealthState>> | undefined): AppHealthState | null {
  const seen = new Set(Object.values(states ?? {}));
  return (["up", "address_changed", "refused_address", "checking", "down"] as const).find((state) => seen.has(state)) ?? null;
}

type DetailsByApp = Readonly<Record<string, Readonly<Record<string, AppHealthDetail>>>>;

export const useAppHealthStore = create<{ byApp: HealthByApp; details: DetailsByApp }>(() => ({ byApp: {}, details: {} }));

/** The app's summary, re-rendering its row only when that one word changes. */
export const useAppHealth = (appId: string): AppHealthState | null => useAppHealthStore((store) => appHealthSummary(store.byApp[appId]));

/** What the desktop last saw of each address of the app, by address id; undefined before any check. */
export const useAppHealthDetails = (appId: string): Readonly<Record<string, AppHealthDetail>> | undefined => useAppHealthStore((store) => store.details[appId]);

/** One address's own word, for the line beside its detail. */
export const useAppAddressStates = (appId: string): Readonly<Record<string, AppHealthState>> | undefined => useAppHealthStore((store) => store.byApp[appId]);

const apply = (change: AppHealthEntry) => useAppHealthStore.setState((store) => ({ byApp: withAppHealthChange(store.byApp, change), details: withHealthDetail(store.details, change) }));
let connected: AppHealthBridge | null = null;

/** Reads what the desktop already knows and follows its changes; asks for no check (AO24).
 *  Safe to call on every mount: one subscription per bridge. False when there is no desktop. */
export function connectAppHealth(scope: HealthScope = globalThis as HealthScope): boolean {
  const bridge = scope.osionosDesktop?.appHealth ?? null;
  if (!bridge) return false;
  if (connected === bridge) return true;
  connected = bridge;
  bridge.onChange(apply);
  void bridge.list().then((entries) => (Array.isArray(entries) ? entries : []).forEach(apply), () => {});
  return true;
}

/** Whether this is a desktop that checks app addresses. */
export const hasAppHealth = (scope: HealthScope = globalThis as HealthScope): boolean => Boolean(scope.osionosDesktop?.appHealth);

export function checkAppHealth(appId: string, scope: HealthScope = globalThis as HealthScope): void {
  scope.osionosDesktop?.appHealth?.check(appId);
}
