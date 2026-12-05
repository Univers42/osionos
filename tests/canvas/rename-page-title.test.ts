/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   rename-page-title.test.ts                          :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import { test } from "node:test";

const { usePageStore } = await import("../../src/store/usePageStore.ts");
const { useToastStore } = await import("@osionos/ui/primitives/useToastStore");
const { renamePageTitle } = await import("../../src/features/page-management/model/renamePage.ts");

function record() {
  const renames: Array<[string, string]> = [];
  const toasts: Array<{ kind?: string; title?: string }> = [];
  usePageStore.setState({ updatePageTitle: (id: string, title: string) => void renames.push([id, title]) } as never);
  useToastStore.setState({ push: (toast: { kind?: string; title?: string }) => void toasts.push(toast) } as never);
  return { renames, toasts };
}

test("renamePageTitle stores a valid name and reports success", () => {
  const { renames, toasts } = record();
  assert.equal(renamePageTitle("p1", "Roadmap"), true);
  assert.deepEqual(renames, [["p1", "Roadmap"]]);
  assert.deepEqual(toasts, []);
});

test("renamePageTitle refuses a name with a separator and says why in a toast", () => {
  const { renames, toasts } = record();
  assert.equal(renamePageTitle("p1", "a/b"), false);
  assert.deepEqual(renames, []);
  assert.equal(toasts.length, 1);
  assert.equal(toasts[0].kind, "error");
  assert.equal(toasts[0].title, "Could not rename page");
});
