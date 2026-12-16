/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   sectionTypes.ts                                    :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/10/22 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/10/22 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The shapes of the settings registry (sections.ts), apart so the registry itself
// stays one list under the 300-line rule.

import type { LucideIcon } from "lucide-react";

export type SettingsSectionId =
  | "profile"
  | "appearance"
  | "motion"
  | "editing"
  | "privacy"
  | "accessibility_voice"
  | "notifications"
  | "connections"
  | "contacts"
  | "moderation"
  | "mail_calendar"
  | "general"
  | "people"
  | "import"
  | "page_settings"
  | "shortcuts"
  | "ai"
  | "ai_connections"
  | "ai_agents"
  | "ai_skills"
  | "ai_memory"
  | "mcp"
  | "developer"
  | "machines"
  | "databases"
  | "public_pages"
  | "library"
  | "teamspaces"
  | "workspace_apps"
  | "permissions"
  | "billing"
  | "plans";

export type SettingsGroupId = "account" | "preferences" | "workspace" | "features" | "access";

export interface SettingsGroup {
  id: SettingsGroupId;
  label: string;
}

export const SETTINGS_GROUPS: readonly SettingsGroup[] = [
  { id: "account", label: "Account" },
  { id: "preferences", label: "Preferences" },
  { id: "workspace", label: "Workspace" },
  { id: "features", label: "Features" },
  { id: "access", label: "Access & billing" },
];

/** One scroll target inside a panel (`[data-settings-anchor]`); the search index
 *  of the old modal, moved here so the registry is the only place it lives. */
export interface SettingsAnchor {
  id: string;
  label: string;
  keywords: string[];
  description?: string;
}

export interface SettingsSection {
  id: SettingsSectionId;
  group: SettingsGroupId;
  /** Nav label (the profile entry renders the persona name instead). */
  label: string;
  /** Panel heading. */
  title: string;
  /** One-line summary under the heading. */
  subtitle: string;
  icon: LucideIcon;
  anchors: readonly SettingsAnchor[];
  /** Absent = always shown. A section behind a server flag answers false while the flag is off:
   *  the nav, search, the palette and deep links then act as if it were not registered. */
  available?: () => boolean;
}
