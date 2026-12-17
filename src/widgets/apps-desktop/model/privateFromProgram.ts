/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   privateFromProgram.ts                              :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/17 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/17 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// "Opens as…" on a program. A program only opens as a public https address (OR5), so main's box
// offers a local one to Private apps instead and answers with its own reading of it. The page adds
// that through the same path as Add app (the bridge checks the address again) and opens it.
import type { PageEntry } from "@/entities/page";
import { customAppDraft, customAppLink, type CustomAppBody } from "@/features/marketplace/model/customApp";
import { chooseSystemAppOpensAs, useSystemAppsStore } from "@/features/marketplace/model/systemApps";
import { createCustomApp } from "@/features/marketplace/model/useMarketplaceApps";

import { launchPrivateApp } from "./openPrivateApp";

type Created = { ok: true; app: PageEntry } | { ok: false; message: string };
interface Deps {
  scope?: Parameters<typeof chooseSystemAppOpensAs>[1];
  create?: (body: CustomAppBody) => Promise<Created>;
  launch?: (app: Pick<PageEntry, "_id" | "title">, href: string) => void;
}

const refuse = (message: string): false => {
  useSystemAppsStore.setState({ refusal: message });
  return false;
};

/** True when the owner chose, and an offered local address was added and opened. `onAdded`
 *  re-reads the shelf so the new Private app shows. */
export async function chooseHowProgramOpens(id: string, onAdded: () => void, deps: Deps = {}): Promise<boolean> {
  const { ok, offer } = await chooseSystemAppOpensAs(id, deps.scope);
  if (!ok || !offer) return ok;
  const draft = customAppDraft(offer.name, offer.address);
  if (!draft.ok) return refuse(draft.message);
  const created = await (deps.create ?? createCustomApp)(draft.body);
  if (!created.ok) return refuse(created.message);
  onAdded();
  const link = customAppLink(created.app);
  if (!link) return refuse("The app was added to Private apps, but its address cannot be opened here.");
  (deps.launch ?? launchPrivateApp)(created.app, link.href);
  return true;
}
