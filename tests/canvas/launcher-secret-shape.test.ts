/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   launcher-secret-shape.test.ts                      :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// ADR 0114 LS23: what never leaves the device as a web or AI completion request. The table
// carries the refusals the ruling names and the ordinary searches that must still pass.

import assert from "node:assert/strict";
import test from "node:test";

import { looksSecret } from "../../src/widgets/top-bar/model/launcher/secretShape.ts";

const refused: readonly string[] = [
  "notes/2026",
  "C:\\Users\\me",
  "~ home",
  "host:8080",
  "me@example.org",
  "back\\slash",
  "c: drive",
  "D: drive cleanup",
  "Tr0ub4dor&3xyzabc",
  "my pw Hx9kQ2mZpL7vRt4w",
  "aZ9!bY8@cX7#dW6$",
  "qwertyuiopasdfghjklzxcvbnm",
  "kd8f2j4h6g9s3l1q0w7e5r",
  "call 0612345678",
  "card 4111111111111111",
  "123456",
  "sk-abc",
  "token sk-proj-xyz",
  "ghp_abcdef",
  "gho_abcdef",
  "xoxb-123",
  "AKIAIOSFODNN",
  "eyJhbGciOi",
  "-----BEGIN PRIVATE KEY",
];

const passed: readonly string[] = [
  "weather paris",
  "how to bake bread",
  "rust borrow checker",
  "Acme merger",
  "iphone 15 pro max",
  "best pizza near me",
  "react useEffect cleanup",
  "1984 orwell",
  "tax return 2025",
  "Paris to Lyon train",
  "phone 12345",
  "C++ templates",
  "what is sk learn",
  "eye exam",
  "AKA meaning",
  "internationalization",
];

test("LS23 refuses every shape the ruling names", () => {
  for (const text of refused) assert.equal(looksSecret(text), true, text);
});

test("LS23 lets ordinary searches through", () => {
  for (const text of passed) assert.equal(looksSecret(text), false, text);
});

test("the table holds at least 30 rows", () => {
  assert.ok(refused.length + passed.length >= 30);
});
