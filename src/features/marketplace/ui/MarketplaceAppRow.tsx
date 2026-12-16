/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   MarketplaceAppRow.tsx                              :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/06/25 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/06/25 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import React from "react";
import { Activity, Settings } from "lucide-react";

import { IconValueView } from "@osionos/ui/atoms/IconValueView";
import { Button } from "@osionos/ui/atoms/Button";
import type { PageEntry } from "@/entities/page";

import { APP_HEALTH_LABEL, checkAppHealth, useAppHealth, type AppHealthState } from "../model/appHealth";
import { readAppMeta } from "../model/appMeta";

const HEALTH_DOT: Readonly<Record<AppHealthState, string>> = {
  checking: "animate-pulse bg-[var(--osio-fg-subtle)]",
  up: "bg-[var(--osio-success)]",
  down: "bg-[var(--osio-danger)]",
  address_changed: "bg-[var(--osio-warning)]",
  refused_address: "bg-[var(--osio-warning)]",
};

interface Props {
  app: PageEntry;
  installed: boolean;
  isDraft?: boolean;
  /** Shipped with osionos: labelled instead of offering Install. */
  isBuiltIn?: boolean;
  onOpen: () => void;
  onInstall?: () => void;
  onConfig?: () => void;
  /** A custom Link app: the row opens this address in a new tab instead of calling onOpen. */
  link?: { href: string; displayHost: string } | null;
  /** A custom app (private by default, RL22): labelled Private. */
  isCustom?: boolean;
  /** This desktop checks app addresses: the row offers a check and shows what it saw. */
  canCheck?: boolean;
}

/** One marketplace list row: icon · title (+ Draft / Built in pill) · description · company✓ + install count / Install. */
export const MarketplaceAppRow: React.FC<Props> = ({ app, installed, isDraft, isBuiltIn, onOpen, onInstall, onConfig, link, isCustom, canCheck }) => {
  const meta = readAppMeta(app);
  const health = useAppHealth(app._id);
  const description = isCustom ? (link?.displayHost ?? "This address can no longer be opened.") : meta.description;
  const body = (
    <>
      <IconValueView value={app.icon ?? (isCustom ? "icon:link" : undefined)} size={32} className="mt-0.5 shrink-0 rounded-xs" />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <span className="truncate text-sm font-medium text-[var(--osio-fg-default)]">{app.title}</span>
          {isDraft && !isCustom ? <span className="shrink-0 rounded-xs bg-[var(--osio-block-tint-yellow-bg)] px-1 py-0.5 text-3xs font-semibold uppercase text-[var(--osio-block-tint-yellow-fg)]">Draft</span> : null}
          {isCustom ? <span className="shrink-0 rounded-xs bg-[var(--osio-bg-subtle)] px-1 py-0.5 text-3xs font-semibold uppercase text-[var(--osio-fg-muted)]">Private</span> : null}
          {isBuiltIn ? <span className="shrink-0 rounded-xs bg-[var(--osio-bg-subtle)] px-1 py-0.5 text-3xs font-semibold uppercase text-[var(--osio-fg-muted)]">Built in</span> : null}
        </span>
        <span className="block truncate text-xs text-[var(--osio-fg-muted)]">{description}</span>
        <span className="mt-0.5 flex items-center gap-1 text-xs text-[var(--osio-fg-subtle)]">
          {health ? (
            <span className="flex min-w-0 items-center gap-1">
              <span aria-hidden="true" className={`h-1.5 w-1.5 shrink-0 rounded-full ${HEALTH_DOT[health]}`} />
              <span className="truncate">{APP_HEALTH_LABEL[health]}</span>
            </span>
          ) : null}
          <span className="truncate">{meta.company}</span>
          {meta.verified ? <IconValueView value="icon:badge-check;color=var(--osio-accent-text)" size={11} className="shrink-0" /> : null}
          {!installed && meta.downloads ? <span className="shrink-0">· {meta.downloads.toLocaleString("en-US")}</span> : null}
        </span>
      </span>
    </>
  );
  const main = "flex min-w-0 flex-1 items-start gap-2 text-left";
  return (
    <div className="group flex items-start gap-2 rounded-md px-2 py-2 hover:bg-[var(--osio-bg-hover)]">
      {link ? (
        <a href={link.href} target="_blank" rel="noopener noreferrer" className={main} onClick={() => checkAppHealth(app._id)}>{body}</a>
      ) : (
        <button type="button" onClick={onOpen} className={main}>{body}</button>
      )}
      <span className="flex shrink-0 items-center gap-1 osio-reveal opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100">
        {!installed && onInstall ? (
          <Button tone="primary" className="px-2 py-1 text-xs" onClick={onInstall}>
            Install
          </Button>
        ) : null}
        {canCheck && isCustom ? (
          <button type="button" onClick={() => checkAppHealth(app._id)} aria-label={`Check that ${app.title} answers`} title="Check that it answers" className="rounded-xs p-1 text-[var(--osio-fg-subtle)] hover:text-[var(--osio-fg-default)]">
            <Activity size={14} />
          </button>
        ) : null}
        {onConfig ? (
          <button type="button" onClick={onConfig} aria-label="Configure" className="rounded-xs p-1 text-[var(--osio-fg-subtle)] hover:text-[var(--osio-fg-default)]">
            <Settings size={14} />
          </button>
        ) : null}
      </span>
    </div>
  );
};
