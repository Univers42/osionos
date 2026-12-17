/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   card-cell-tools.test.ts                            :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/13 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/13 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import test from "node:test";

import { isCardEditable } from "../../src/shared/notion-database-sys/src/components/views/shared/CardCell";

test("read-only card tools lock values and absent tools preserve card editability", () => {
  const text = { id: "text", name: "Text", type: "text" } as const;
  const checkbox = { id: "checkbox", name: "Checkbox", type: "checkbox" } as const;
  const computed = { id: "formula", name: "Formula", type: "formula" } as const;

  assert.equal(isCardEditable(text, { readOnly: true }), false);
  assert.equal(isCardEditable(checkbox, { readOnly: true }), false);
  assert.equal(isCardEditable(text), true);
  assert.equal(isCardEditable(checkbox), true);
  assert.equal(isCardEditable(computed), false);
});

test("a card of a database that takes no write offers no editor, whatever the value's type", () => {
  const text = { id: "text", name: "Text", type: "text" } as const;
  const checkbox = { id: "checkbox", name: "Checkbox", type: "checkbox" } as const;
  const title = { id: "title", name: "Name", type: "title" } as const;

  for (const property of [text, checkbox, title]) {
    assert.equal(isCardEditable(property, undefined, true), false, property.type);
    assert.equal(isCardEditable(property, { readOnly: false }, true), false, property.type);
    assert.equal(isCardEditable(property, undefined, false), true, property.type);
  }
});
