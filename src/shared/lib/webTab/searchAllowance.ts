/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   searchAllowance.ts                                 :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// ADR 0111 BD9: the custom search templates this device's owner has allowed. Device-local on
// purpose: a template that arrives by sync must be seen here before it is used, so the record
// of "seen" can never travel with it.

type AllowanceStorage = Pick<Storage, "getItem" | "setItem">;

// Caveat: only the newest MAX_ALLOWED templates are kept, so an owner who cycles through more
// custom engines than that is asked again for the oldest one.
const MAX_ALLOWED = 16;

function readAllowed(storage: AllowanceStorage | null, key: string): string[] {
  try {
    const parsed: unknown = JSON.parse(storage?.getItem(key) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}

export interface SearchAllowance {
  isAllowed(template: string): boolean;
  allow(template: string): void;
}

export function createSearchAllowance(storage: AllowanceStorage | null, key: string): SearchAllowance {
  return {
    isAllowed: (template) => readAllowed(storage, key).includes(template),
    allow: (template) => {
      const kept = readAllowed(storage, key).filter((item) => item !== template);
      try {
        storage?.setItem(key, JSON.stringify([...kept, template].slice(-MAX_ALLOWED)));
      } catch {
        // A full or blocked storage only means the owner is asked again next time.
      }
    },
  };
}
