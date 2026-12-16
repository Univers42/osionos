/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   MarketplaceAppEditor.tsx                           :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/06/25 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/06/25 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import React, { useState } from "react";

import { Modal } from "@osionos/ui/primitives/Modal";
import { Button } from "@osionos/ui/atoms/Button";
import { ModerationWarningNotice } from "@/shared/moderation/ModerationWarningNotice";
import type { ModerationWarning } from "@/shared/moderation/moderationWarning";
import type { PageEntry, PagePropertyEntry } from "@/entities/page";
import { appTabsAvailable } from "@/shared/lib/webTab";

import { APP_KEYS, readAppMeta } from "../model/appMeta";
import { saveApp, updateApp, publishApp, removeApp } from "../model/useMarketplaceApps";
import { normalizeAppAddress } from "../model/customApp";
import { hostsOf, surfacesProperty, widgetDraft, widgetFromDraft, type WidgetDraft } from "../model/appWidget";
import { appForbiddenOrigins } from "@/shared/lib/embed";
import { hasAppHealth } from "../model/appHealth";
import { AppAddressInfo } from "./AppAddressInfo";
import { AppWidgetFields } from "./AppWidgetFields";
import { RemoveAppButton } from "./RemoveAppButton";

const FIELD = "w-full rounded-md border border-[var(--osio-border-default)] bg-[var(--osio-bg-surface)] px-2 py-1.5 text-sm text-[var(--osio-fg-default)] placeholder:text-[var(--osio-fg-subtle)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--osio-accent)]";
// Where an app has a view of its own, removing it clears that view's storage (ruling apps-os AO39).
const REMOVE_ALSO = "This also deletes what the app stored on this device, its sign-in included.";
const LABEL = "flex flex-col gap-1 text-xs font-medium text-[var(--osio-fg-subtle)]";

interface Props {
  app: PageEntry;
  onClose: () => void;
  onSaved: () => void;
}

/** Owner form to fill a draft app's fields, Save (PATCH) and Publish to the marketplace. */
export const MarketplaceAppEditor: React.FC<Props> = ({ app, onClose, onSaved }) => {
  const meta = readAppMeta(app);
  const [f, setF] = useState({
    title: app.title, icon: app.icon ?? "icon:box", company: meta.company, website: meta.website,
    description: meta.description, version: meta.version, launchUrl: meta.launchUrl, categories: meta.categories.join(", "), verified: meta.verified,
  });
  const [widget, setWidget] = useState<WidgetDraft>(() => widgetDraft(meta));
  const [busy, setBusy] = useState(false);
  const [warning, setWarning] = useState<ModerationWarning | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const set = (k: keyof typeof f, v: string | boolean) => setF((p) => ({ ...p, [k]: v }));

  const properties = (surface?: PagePropertyEntry): PagePropertyEntry[] => [
    { key: APP_KEYS.company, label: "Company", type: "text", value: f.company },
    { key: APP_KEYS.verified, label: "Verified", type: "checkbox", value: f.verified },
    { key: APP_KEYS.website, label: "Website", type: "url", value: f.website },
    { key: APP_KEYS.description, label: "Description", type: "text", value: f.description },
    { key: APP_KEYS.version, label: "Version", type: "text", value: f.version },
    { key: APP_KEYS.identifier, label: "Identifier", type: "text", value: meta.identifier },
    { key: APP_KEYS.categories, label: "Categories", type: "multi_select", value: f.categories.split(",").map((s) => s.trim()).filter(Boolean) },
    { key: APP_KEYS.resources, label: "Resources", type: "multi_select", value: meta.resources },
    { key: APP_KEYS.published, label: "Published", type: "checkbox", value: meta.published },
    { key: APP_KEYS.launchKind, label: "Launch", type: "text", value: meta.custom ? "external" : "embed" },
    ...(meta.custom ? [{ key: APP_KEYS.custom, label: "Custom", type: "checkbox", value: true } satisfies PagePropertyEntry] : []),
    { key: APP_KEYS.launchUrl, label: "Launch URL", type: "url", value: f.launchUrl },
    ...(surface ? [surface] : []),
  ];

  const save = async () => {
    const address = meta.custom ? normalizeAppAddress(f.launchUrl) : null;
    if (address && !address.ok) {
      setFailed(address.message);
      return;
    }
    // Only a custom app's widget is ruled on and drawn; the address list is the stored one
    // with the first address as typed, which is what the bridge will compare too.
    const drawn = meta.custom ? widgetFromDraft(widget, [f.launchUrl, ...meta.endpoints.slice(1).map((endpoint) => endpoint.url)], hostsOf(appForbiddenOrigins())) : null;
    if (drawn && !drawn.ok) {
      setFailed(drawn.message);
      return;
    }
    setFailed(null);
    setBusy(true);
    const surface = drawn ? surfacesProperty({ window: meta.surfaces.window, widget: drawn.widget }) : undefined;
    const saved = await saveApp(app._id, { title: f.title, icon: f.icon, properties: properties(surface) });
    setBusy(false);
    if (!saved.ok) {
      setFailed(saved.message);
      return;
    }
    onSaved();
  };
  // The modal closes ONLY when the app is really published: a warning from L0
  // keeps it open (the author edits the fields, or publishes anyway), and so
  // does any other failure.
  const publish = async (acknowledgeWarning = false) => {
    setBusy(true);
    try {
      await updateApp(app._id, { title: f.title, icon: f.icon, properties: properties() });
      const result = await publishApp(app._id, { acknowledgeWarning });
      if (!result.ok) {
        setWarning("warning" in result ? result.warning : null);
        setFailed("message" in result ? result.message : null);
        return;
      }
      setWarning(null);
      setFailed(null);
      onSaved();
      onClose();
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    const removed = await removeApp(app._id);
    setBusy(false);
    if (!removed) {
      setFailed("The app could not be removed.");
      return;
    }
    onSaved();
    onClose();
  };

  return (
    <Modal open onClose={onClose} size="lg" title={meta.published ? "Edit app" : "Edit draft app"}>
      <div className="flex flex-col gap-3 p-4">
        <label className={LABEL}>Name<input name="marketplace-app-field" className={FIELD} value={f.title} onChange={(e) => set("title", e.target.value)} /></label>
        <div className="grid grid-cols-2 gap-3">
          <label className={LABEL}>Icon (iconValue)<input name="icon" className={FIELD} value={f.icon} onChange={(e) => set("icon", e.target.value)} placeholder="icon:box" /></label>
          <label className={LABEL}>Company<input name="company" className={FIELD} value={f.company} onChange={(e) => set("company", e.target.value)} /></label>
        </div>
        <label className={LABEL}>Short description<input name="marketplace-app-field" className={FIELD} value={f.description} onChange={(e) => set("description", e.target.value)} /></label>
        <div className="grid grid-cols-2 gap-3">
          <label className={LABEL}>Website<input name="website" className={FIELD} value={f.website} onChange={(e) => set("website", e.target.value)} placeholder="https://…" /></label>
          <label className={LABEL}>{meta.custom ? "Address (opens in a new tab)" : "Launch URL (embed)"}<input name="launch-url" className={FIELD} value={f.launchUrl} onChange={(e) => set("launchUrl", e.target.value)} placeholder="https://app.example.com" /></label>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label className={LABEL}>Version<input name="version" className={FIELD} value={f.version} onChange={(e) => set("version", e.target.value)} /></label>
          <label className={LABEL}>Categories (comma-separated)<input name="categories" className={FIELD} value={f.categories} onChange={(e) => set("categories", e.target.value)} /></label>
        </div>
        <label className="flex items-center gap-2 text-sm text-[var(--osio-fg-default)]">
          <input name="verified" type="checkbox" checked={f.verified} onChange={(e) => set("verified", e.target.checked)} /> Verified publisher
        </label>
        {meta.custom ? <AppWidgetFields draft={widget} onChange={setWidget} fieldClass={FIELD} labelClass={LABEL} /> : null}
        {meta.custom && hasAppHealth() ? <AppAddressInfo appId={app._id} /> : null}
        <div className="mt-1 flex items-center justify-between gap-3">
          <span className="text-xs text-[var(--osio-fg-subtle)]">{meta.custom ? "Private — only you see it. Custom apps cannot be published." : meta.published ? "Published — visible to everyone." : "Draft — only you see it until you publish."}</span>
          <div className="flex gap-2">
            {meta.custom ? <RemoveAppButton onRemove={() => void remove()} disabled={busy} note={appTabsAvailable() ? REMOVE_ALSO : undefined} /> : null}
            <Button tone="ghost" onClick={onClose} disabled={busy}>Cancel</Button>
            <Button tone="default" onClick={save} disabled={busy}>Save</Button>
            {!meta.published && !meta.custom ? <Button tone="primary" onClick={() => void publish()} disabled={busy}>Publish</Button> : null}
          </div>
        </div>
        {/* The warning is announced, not shouted: the author hears it once. */}
        <div aria-live="polite">
          {warning && (
            <ModerationWarningNotice
              warning={warning}
              onEdit={() => setWarning(null)}
              onConfirm={() => void publish(true)}
              confirmLabel="Publish anyway"
            />
          )}
          {failed && <p className="text-xs text-[var(--osio-danger)]">{failed}</p>}
        </div>
      </div>
    </Modal>
  );
};
