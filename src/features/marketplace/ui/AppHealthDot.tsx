/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   AppHealthDot.tsx                                   :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/16 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/16 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import React from "react";

import { type AppHealthState } from "../model/appHealth";

const TONE: Readonly<Record<AppHealthState, string>> = {
  checking: "animate-pulse bg-[var(--osio-fg-subtle)] motion-reduce:animate-none",
  up: "bg-[var(--osio-success)]",
  down: "bg-[var(--osio-danger)]",
  address_changed: "bg-[var(--osio-warning)]",
  refused_address: "bg-[var(--osio-warning)]",
};

/** The colour of an app's health. Decorative: the caller writes the words next to it. */
export const AppHealthDot: React.FC<{ state: AppHealthState; className?: string }> = ({ state, className = "h-1.5 w-1.5" }) => (
  <span aria-hidden="true" className={`shrink-0 rounded-full ${className} ${TONE[state]}`} />
);
