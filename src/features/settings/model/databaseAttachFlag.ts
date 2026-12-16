/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   databaseAttachFlag.ts                              :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// Whether Settings → Databases exists (H6, ADR 0089 RM23): the bridge says so through
// GET /api/capabilities `h6Attach`, which mirrors OSIONOS_H6_ATTACH. Off until the
// bridge answers true — an unknown answer (`null`) keeps it off, so a dark bridge or
// an older one shows nothing.
//
// The registry reads it synchronously (sections.ts), the nav and view subscribe.

import { createServedCapability } from "@/shared/lib/servedCapability";

const flag = createServedCapability("h6Attach");

export const isH6AttachServed = flag.isServed;
export const setH6AttachServed = flag.set;
export const refreshH6Attach = flag.refresh;
export const useH6AttachServed = flag.useServed;
