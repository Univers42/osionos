/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   sections.ts                                        :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/10/22 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/10/22 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The ONE list of settings sections. Navigation, search, the panel loader and
// the view header all read this registry — nothing else keeps its own copy.
// The ids and labels are the modal's, verbatim: saved links, menus.ts callers
// and tests keep pointing at the same things.

import {
  Bell,
  Bot,
  CalendarDays,
  CreditCard,
  Database,
  FileText,
  Globe,
  Import,
  Keyboard,
  KeyRound,
  Laptop,
  LayoutGrid,
  Mail,
  Images,
  Settings,
  Shield,
  
  Terminal,
  User,
  UserPlus,
  Users,
  Volume2,
  UserX,
} from "lucide-react";

import { isAccountDeleteEnabled } from "@/shared/config/featureFlags";

import { AI_SETTINGS_SECTIONS } from "./aiSections";
import { isH6AttachServed } from "./databaseAttachFlag";
import { PREFERENCE_SETTINGS_SECTIONS } from "./preferenceSections";
import type { SettingsAnchor, SettingsSection, SettingsSectionId } from "./sectionTypes";
import { BRAND } from "@/shared/config/brand";
import { IS_LOCAL_FILES_EDITION } from "@/shared/api/client";

export { SETTINGS_GROUPS } from "./sectionTypes";
export type { SettingsAnchor, SettingsGroup, SettingsGroupId, SettingsSection, SettingsSectionId } from "./sectionTypes";

const DANGER_ANCHOR: SettingsAnchor = { id: "danger", label: "Delete account", keywords: ["delete", "close", "remove account"] };

const DATABASE_ANCHORS: readonly SettingsAnchor[] = [
  { id: "attach-database", label: "Attach database", keywords: ["database", "attach", "postgres", "mysql", "connect", "dsn", "external", "sql"], description: "Connect an external database, read-only." },
];

const PROFILE_ANCHORS: readonly SettingsAnchor[] = [
  { id: "public-profile", label: "Public profile", keywords: ["name", "pronouns", "bio", "website", "links", "company", "location", "orcid", "patreon", "avatar", "photo"], description: "Edit your public profile." },
  { id: "account-security", label: "Account security", keywords: ["email", "password", "verification", "passkey", "two step"] },
  { id: "sessions", label: "Sessions", keywords: ["sessions", "sign out", "logout", "device", "web", "desktop", "mobile"] },
  { id: "user-id", label: "User ID", keywords: ["copy", "id", "identifier"] },
];

export const SETTINGS_SECTIONS: readonly SettingsSection[] = [
  {
    id: "profile", group: "account", label: "Profile", title: "Profile",
    subtitle: "Manage your profile, login information, and sessions", icon: User,
    // A getter so the palette and search read the flag when they run: a hidden row is never offered.
    get anchors(): readonly SettingsAnchor[] {
      return [...PROFILE_ANCHORS, ...(isAccountDeleteEnabled() ? [DANGER_ANCHOR] : [])];
    },
  },
  ...PREFERENCE_SETTINGS_SECTIONS,
  {
    id: "accessibility_voice", group: "preferences", label: "Accessibility & voice", title: "Accessibility & voice",
    subtitle: "Dictate what you say, and hear an answer read aloud — on your device by default", icon: Volume2,
    anchors: [{ id: "accessibility-voice", label: "Accessibility & voice", keywords: ["voice", "dictation", "speech", "read aloud", "microphone", "text to speech"] }],
  },
  {
    id: "notifications", group: "account", label: "Notifications", title: "Notifications",
    subtitle: "Decide when and how you want to be notified", icon: Bell,
    anchors: [
      { id: "in-app-notifications", label: "In-app notifications", keywords: ["meeting", "activity", "transcription"] },
      { id: "slack-notifications", label: "Slack notifications", keywords: ["slack", "notifications"] },
      { id: "discord-notifications", label: "Discord notifications", keywords: ["discord", "notifications"] },
      { id: "email-notifications", label: "Email notifications", keywords: ["email", "digest", "announcements", "updates"] },
    ],
  },
  {
    id: "connections", group: "account", label: "Connections", title: "Connections",
    subtitle: "Manage and explore connections", icon: LayoutGrid,
    anchors: [
      { id: "my-connections", label: "My connections", keywords: ["github", "slack", "chartbase", "whimsical"] },
      { id: "discover-connections", label: "Discover connections", keywords: ["connectors", "gallery", "install", "mcp"] },
    ],
  },
  {
    id: "contacts", group: "account", label: "Contacts", title: "Contacts",
    subtitle: "Manage your connections and the reports you filed", icon: UserPlus,
    anchors: [
      { id: "presence-status", label: "Presence and status", keywords: ["presence", "status", "away", "busy", "do not disturb", "invisible", "online"] },
      { id: "connections", label: "Your connections", keywords: ["contacts", "friends", "requests", "remove", "people"] },
      { id: "reports", label: "Reports you filed", keywords: ["report", "abuse", "filed", "flag"] },
    ],
  },
  {
    id: "moderation", group: "account", label: "Moderation", title: "Moderation",
    subtitle: "Blocked people, and who may reach you", icon: UserX,
    anchors: [
      { id: "blocked-users", label: "Blocked users",
        keywords: ["block", "blocked", "unblock", "hide", "people", "mute"] },
      { id: "interaction-limits", label: "Interaction limits",
        keywords: ["message", "connect", "comment", "limit", "restrict", "who can", "duration", "mute", "reach"] },
    ],
  },
  {
    id: "mail_calendar", group: "account", label: "Mail & Calendar", title: "Mail & Calendar",
    subtitle: `Manage emails and calendars connected to your ${BRAND.name} account`, icon: Mail,
    anchors: [
      { id: "connected-emails", label: "Connected emails", keywords: ["mail", "email", "address"] },
      { id: "connected-calendars", label: "Connected calendars", keywords: ["calendar", "holidays", "events"] },
    ],
  },
  {
    id: "general", group: "workspace", label: "General", title: "General",
    subtitle: "Manage your workspace name, domains, and more", icon: Settings,
    anchors: [
      { id: "workspace-settings", label: "Workspace settings", keywords: ["workspace", "name", "icon", "landing page", "variables", "env.json", "environment"] },
      { id: "export", label: "Export", keywords: ["export", "members", "workspace content"] },
      { id: "analytics", label: "Analytics", keywords: ["page views", "analytics", "views"] },
      { id: "danger-zone", label: "Delete workspace", keywords: ["danger", "delete", "workspace"] },
      { id: "workspace-id", label: "Workspace ID", keywords: ["copy", "id", "identifier"] },
    ],
  },
  {
    id: "people", group: "workspace", label: "People", title: "People",
    subtitle: "Manage people in your workspace and their roles", icon: Users,
    anchors: [{ id: "people", label: "People", keywords: ["members", "guests", "groups", "contacts", "invite"] }],
  },
  {
    id: "import", group: "workspace", label: "Import", title: "Import",
    subtitle: `Import data from other apps and files into ${BRAND.name}`, icon: Import,
    anchors: [
      { id: "import-content", label: "Import content", keywords: ["import", "upload", "csv", "pdf", "markdown", "html", "word"] },
      { id: "third-party-imports", label: "Third-party imports", keywords: ["asana", "confluence", "trello", "jira", "google docs"] },
    ],
  },
  {
    id: "page_settings", group: "workspace", label: "Page settings", title: "Page settings",
    subtitle: "Settings for the page you have open", icon: FileText,
    anchors: [
      { id: "style", label: "Page style", keywords: ["font", "default", "serif", "mono"] },
      { id: "actions", label: "Page actions", keywords: ["copy", "duplicate", "trash", "present", "translate", "export"] },
      { id: "page-switches", label: "Page switches", keywords: ["small text", "full width", "table of contents", "page properties", "lock page"] },
      { id: "history-connections", label: "History and connections", keywords: ["analytics", "version", "comments", "notify"] },
    ],
  },
  {
    id: "shortcuts", group: "workspace", label: "Keyboard shortcuts", title: "Keyboard shortcuts",
    subtitle: "Rebind, add, toggle, and export keyboard shortcuts — each is an editable automation",
    icon: Keyboard,
    anchors: [{ id: "keyboard-shortcuts", label: "Keyboard shortcuts", keywords: ["shortcut", "shortcuts", "keyboard", "keybinding", "hotkey", "automation", "combo", "vscode"], description: "Rebind, add, and export keyboard shortcuts." }],
  },
  ...AI_SETTINGS_SECTIONS,
  {
    id: "mcp", group: "features", label: `${BRAND.name} MCP`, title: `${BRAND.name} MCP`,
    subtitle: `Connect ${BRAND.name} to your AI tools to summarize, search, and move faster`, icon: Bot,
    anchors: [{ id: "osionos-mcp", label: `${BRAND.name} MCP`, keywords: ["mcp", "tools", "developer", "ai clients"] }],
  },
  {
    id: "developer", group: "features", label: "Developer", title: "Developer",
    subtitle: "Personal access tokens, and the apps that act for you", icon: Terminal,
    anchors: [
      { id: "personal-access-tokens", label: "Personal access tokens", keywords: ["token", "pat", "api key", "secret", "credential", "scope", "developer"] },
      { id: "authorized-apps", label: "Authorized apps", keywords: ["authorized", "apps", "mcp", "claude", "token", "access", "revoke"] },
      { id: "ssh-gpg-keys", label: "SSH and GPG keys", keywords: ["ssh", "gpg", "key", "fingerprint", "git", "signing", "deploy"] },
    ],
  },
  {
    id: "machines", group: "features", label: "Machines", title: "Machines",
    subtitle: `Your own computers, opened from ${BRAND.name}`, icon: Laptop,
    anchors: [{ id: "machines", label: "Machines", keywords: ["machine", "computer", "laptop", "pair", "terminal", "vs code", "ide", "node"] }],
  },
  {
    id: "databases", group: "features", label: "Databases", title: "Databases",
    subtitle: IS_LOCAL_FILES_EDITION ? "Attach your own databases" : "Attach an external database, read-only", icon: Database,
    available: isH6AttachServed,
    get anchors(): readonly SettingsAnchor[] {
      return isH6AttachServed() ? DATABASE_ANCHORS : [];
    },
  },
  {
    id: "public_pages", group: "features", label: "Published pages", title: "Published pages",
    subtitle: "The pages you published to the web", icon: Globe,
    anchors: [{ id: "public-pages", label: "Published pages", keywords: ["publish", "published", "web", "public", "live", "republish", "unpublish", "snapshot", "link"] }],
  },
  {
    id: "library", group: "features", label: "Uploads", title: "Uploads",
    subtitle: "Images and files you uploaded", icon: Images,
    anchors: [{ id: "library", label: "Uploads", keywords: ["emoji", "assets", "photos", "uploads", "library"] }],
  },
  {
    id: "teamspaces", group: "access", label: "Teamspaces", title: "Teamspaces",
    subtitle: "Manage teamspaces in this workspace", icon: Shield,
    anchors: [
      { id: "teams", label: "Teams", keywords: ["team", "teams", "group", "members"] },
      { id: "teamspaces", label: "Teamspaces", keywords: ["teamspace", "owner", "access", "security"] },
    ],
  },
  {
    id: "permissions", group: "access", label: "Permissions", title: "Permissions",
    subtitle: "Role × resource access matrix, field masks, and live decision testing", icon: KeyRound,
    anchors: [
      { id: "access-matrix", label: "Access matrix", keywords: ["permissions", "abac", "roles", "policies", "chmod", "matrix"], description: "Role × resource permission matrix." },
      { id: "policy-conditions", label: "Conditions and field masks", keywords: ["mask", "redact", "hide", "clearance", "department", "conditions"] },
      { id: "view-as", label: "View as", keywords: ["view as", "simulate", "decide", "allow", "deny"] },
    ],
  },
  {
    id: "billing", group: "access", label: "Billing", title: "Billing",
    subtitle: "Manage billing information and view your upcoming invoice", icon: CreditCard,
    anchors: [{ id: "billing", label: "Billing", keywords: ["plan", "payment", "invoice", "vat", "gst"] }],
  },
  {
    id: "plans", group: "access", label: "Explore plans", title: "Explore plans",
    subtitle: `Compare all ${BRAND.name} plans`, icon: CalendarDays,
    anchors: [{ id: "plans", label: "Explore plans", keywords: ["free", "plus", "business", "enterprise", "upgrade"] }],
  },
];

// ASAP Local answers only the routes in shared/api/localFilesRoutes.json; each of these sections
// reads or writes nothing else, so there it would open on an error (codex audit, 2026-12-11).
// Connections is not one: in ASAP Local it lists the desktop's own apps (/api/integrations/*).
export const SERVER_ONLY_SECTIONS: ReadonlySet<string> = new Set([
  "notifications", "contacts", "moderation", "mail_calendar", "people", "ai_agents", "ai_skills",
  "ai_memory", "developer", "machines", "public_pages", "permissions", "billing", "plans",
]);

/** Unknown ids find nothing — callers may render a first-registry fallback. */
export const isSectionAvailable = (section: SettingsSection): boolean =>
  !(IS_LOCAL_FILES_EDITION && SERVER_ONLY_SECTIONS.has(section.id)) && (section.available?.() ?? true);

/** The sections a user can reach now: the registry minus any whose server flag is off. */
export const availableSections = (): SettingsSection[] => SETTINGS_SECTIONS.filter(isSectionAvailable);

export function findSection(id: string): SettingsSection | undefined {
  return availableSections().find((section) => section.id === id);
}

export interface SettingsSearchHit {
  section: SettingsSection;
  anchor: SettingsAnchor;
}

/** Registry order — an empty query answers with the same list the nav shows. */
const allHits = (): readonly SettingsSearchHit[] =>
  availableSections().flatMap((section) => section.anchors.map((anchor) => ({ section, anchor })));

function normalize(value: string): string {
  return value.trim().toLowerCase();
}

export function searchSettings(query: string): SettingsSearchHit[] {
  const normalized = normalize(query);
  if (!normalized) return [...allHits()];
  const terms = normalized.split(/\s+/).filter(Boolean);

  return allHits().map((hit) => {
      const haystack = normalize([
        hit.anchor.label,
        hit.anchor.description ?? "",
        hit.section.id,
        hit.anchor.id,
        ...hit.anchor.keywords,
      ].join(" "));
      const score = terms.reduce((total, term) => {
        if (normalize(hit.anchor.label).startsWith(term)) return total + 4;
        if (haystack.includes(term)) return total + 1;
        return total;
      }, 0);
      return { hit, score };
    })
    .filter(({ score }) => score > 0)
    .sort((left, right) => right.score - left.score || left.hit.anchor.label.localeCompare(right.hit.anchor.label))
    .map(({ hit }) => hit);
}

/** The sections the nav keeps while a query is typed: a label match, or any anchor hit. */
export function sectionsMatching(query: string): Set<SettingsSectionId> {
  const term = normalize(query);
  const ids = new Set(searchSettings(query).map((hit) => hit.section.id));
  for (const section of availableSections()) if (normalize(section.label).includes(term)) ids.add(section.id);
  return ids;
}
