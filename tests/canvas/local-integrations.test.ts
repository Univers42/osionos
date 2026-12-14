import assert from "node:assert/strict";
import test from "node:test";

import { ApiError } from "@/shared/api/client";
import { SERVER_ONLY_SECTIONS } from "@/features/settings/model/sections";
import type { PieceAction } from "@/features/integrations/api/localIntegrations";
import { DISCONNECT_NOTE, fillableProps, initialValues, integrationError, typedProps } from "@/features/integrations/model/actionForm";

const prop = (name: string, type: string, extra: Record<string, unknown> = {}) =>
  ({ name, type, displayName: name, description: "", required: false, defaultValue: null, fillable: true, ...extra });

const ask: PieceAction = {
  name: "ask_claude", displayName: "Ask Claude", description: "", classification: "READ",
  props: [
    prop("model", "DROPDOWN", { required: true }),
    prop("prompt", "LONG_TEXT", { required: true }),
    prop("maxTokens", "NUMBER", { defaultValue: 1000 }),
    prop("thinkingMode", "CHECKBOX"),
    prop("roles", "JSON"),
    prop("size", "STATIC_DROPDOWN", { options: [{ label: "Small", value: 1 }, { label: "Big", value: 2 }] }),
    prop("image", "FILE", { fillable: false }),
  ],
};

test("the form offers only the props it can fill, from the piece's defaults", () => {
  assert.deepEqual(fillableProps(ask).map((p) => p.name), ["model", "prompt", "maxTokens", "thinkingMode", "roles", "size"]);
  assert.deepEqual(initialValues(ask), { model: "", prompt: "", maxTokens: "1000", thinkingMode: false, roles: "", size: "" });
});

test("values go out typed, empty optional fields are left to the piece", () => {
  const values = { ...initialValues(ask), model: "claude-x", prompt: "Hello", roles: '[{"role":"user","content":"x"}]', size: "2" };
  assert.deepEqual(typedProps(ask, values), { props: { model: "claude-x", prompt: "Hello", maxTokens: 1000, thinkingMode: false, roles: [{ role: "user", content: "x" }], size: 2 } });
  assert.deepEqual(typedProps(ask, { ...values, maxTokens: "" }), { props: { model: "claude-x", prompt: "Hello", thinkingMode: false, roles: [{ role: "user", content: "x" }], size: 2 } });
});

test("a missing required field, a bad number and bad JSON name their field", () => {
  const values = { ...initialValues(ask), model: "m", prompt: "p" };
  assert.deepEqual(typedProps(ask, { ...values, prompt: "  " }), { field: "prompt", reason: "required" });
  assert.deepEqual(typedProps(ask, { ...values, maxTokens: "lots" }), { field: "maxTokens", reason: "number" });
  assert.deepEqual(typedProps(ask, { ...values, roles: "{not json" }), { field: "roles", reason: "json" });
});

test("errors read as sentences from the desktop's code alone", () => {
  assert.equal(integrationError(new ApiError("key_refused", 400)), "The provider refused this key.");
  assert.equal(integrationError(new ApiError("an unknown code", 500)), "Something went wrong.");
  assert.equal(integrationError(new ApiError("declined", 403)), "Not connected: the confirmation was cancelled.");
  assert.equal(integrationError(new Error("x")), "Something went wrong.");
});

test("the connected list says a disconnect does not revoke the key at the provider", () => {
  assert.match(DISCONNECT_NOTE, /forget the key on this computer/);
  assert.match(DISCONNECT_NOTE, /still works until you delete it in the provider's own settings/);
});

test("ASAP Local shows the Connections section, which serves the desktop's apps", () => {
  assert.equal(SERVER_ONLY_SECTIONS.has("connections"), false);
});
