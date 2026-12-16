/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   appApprovalsFlag.ts                                :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/16 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/16 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// Whether this bridge lets a workspace decide on apps: GET /api/capabilities `appApprovals`,
// which mirrors OSIONOS_APP_APPROVALS. Kept apart from the routes so the settings registry
// can read it without loading the API client.

import { createServedCapability } from "@/shared/lib/servedCapability";

export const appApprovals = createServedCapability("appApprovals");
