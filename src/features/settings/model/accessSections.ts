/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   accessSections.ts                                  :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/16 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/16 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The access sections of the settings registry (sections.ts spreads them in, in this order):
// who is in the workspace's teams, which apps it took, what each role may do, and the plan.

import { AppWindow, CalendarDays, CreditCard, KeyRound, Shield } from "lucide-react";

import { appApprovals } from "@/features/marketplace/model/appApprovalsFlag";
import { BRAND } from "@/shared/config/brand";

import type { SettingsAnchor, SettingsSection } from "./sectionTypes";

const WORKSPACE_APP_ANCHORS: readonly SettingsAnchor[] = [
  { id: "app-requests", label: "App requests", keywords: ["app", "apps", "approve", "refuse", "request", "pending", "marketplace"], description: "Approve or refuse the apps members bring." },
  { id: "share-app", label: "Share an app", keywords: ["app", "share", "workspace", "add"] },
];

export const ACCESS_SETTINGS_SECTIONS: readonly SettingsSection[] = [
  {
    id: "teamspaces", group: "access", label: "Teamspaces", title: "Teamspaces",
    subtitle: "Manage teamspaces in this workspace", icon: Shield,
    anchors: [
      { id: "teams", label: "Teams", keywords: ["team", "teams", "group", "members"] },
      { id: "teamspaces", label: "Teamspaces", keywords: ["teamspace", "owner", "access", "security"] },
    ],
  },
  {
    id: "workspace_apps", group: "access", label: "Apps", title: "Apps",
    subtitle: "The apps members bring into this workspace, and what it said", icon: AppWindow,
    available: appApprovals.isServed,
    get anchors(): readonly SettingsAnchor[] {
      return appApprovals.isServed() ? WORKSPACE_APP_ANCHORS : [];
    },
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
