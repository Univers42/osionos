/**
 * The form for one piece action: the props a person can fill in, their starting values, and the
 * typed values sent to the desktop. Pure, so it is tested without a page.
 */
import { ApiError } from "@/shared/api/client";
import type { PieceAction, PieceProp } from "../api/localIntegrations";

export type FormValues = Record<string, string | boolean>;

export const fillableProps = (action: PieceAction): PieceProp[] => action.props.filter((p) => p.fillable);

/** Text for every field, a checkbox's boolean, each from the piece's default when it has one. */
export function initialValues(action: PieceAction): FormValues {
  const values: FormValues = {};
  for (const p of fillableProps(action)) {
    if (p.type === "CHECKBOX") values[p.name] = p.defaultValue === true;
    else if (p.defaultValue === null || p.defaultValue === undefined) values[p.name] = "";
    else values[p.name] = typeof p.defaultValue === "string" ? p.defaultValue : JSON.stringify(p.defaultValue);
  }
  return values;
}

const STRUCTURED = new Set(["JSON", "OBJECT", "ARRAY"]);

/**
 * The values the piece receives, or the first field that is missing or does not read as its type.
 * An empty optional field is left out, so the piece applies its own default.
 */
export function typedProps(action: PieceAction, values: FormValues): { props: Record<string, unknown> } | { field: string; reason: "required" | "number" | "json" } {
  const props: Record<string, unknown> = {};
  for (const p of fillableProps(action)) {
    const value = values[p.name];
    if (p.type === "CHECKBOX") { props[p.name] = value === true; continue; }
    const text = typeof value === "string" ? value.trim() : "";
    if (text === "") {
      if (p.required) return { field: p.name, reason: "required" };
      continue;
    }
    if (p.type === "NUMBER") {
      const n = Number(text);
      if (!Number.isFinite(n)) return { field: p.name, reason: "number" };
      props[p.name] = n;
    } else if (STRUCTURED.has(p.type)) {
      try { props[p.name] = JSON.parse(text); } catch { return { field: p.name, reason: "json" }; }
    } else if (p.type === "STATIC_DROPDOWN") {
      // The option's own value, which may be a number or a boolean; the select carries its JSON.
      const option = p.options?.find((o) => JSON.stringify(o.value) === text);
      props[p.name] = option ? option.value : text;
    } else {
      props[p.name] = typeof value === "string" ? value : text;
    }
  }
  return { props };
}

const MESSAGES: Record<string, string> = {
  key_refused: "The provider refused this key.",
  provider_auth: "The provider refused the saved key. Disconnect and connect again with a new key.",
  provider_rate_limited: "The provider is limiting requests. Try again in a moment.",
  piece_failed: "The app answered with an error.",
  declined: "Cancelled in the confirmation box: nothing was sent.",
  connection_not_found: "This connection no longer exists.",
  piece_timeout: "The app took too long to answer.",
  busy: "Several actions are already running. Try again in a moment.",
  output_too_large: "The answer was too large to show.",
  pieces_host_failing: "Connected apps keep failing to start. Try again in a minute.",
  keychain_locked: "The keychain did not open ASAP's saved keys. Quit ASAP, open it again and choose Allow.",
  unknown_prop: "This action does not take one of the fields sent.",
  unknown_action: "This action is no longer offered.",
  composio_not_connected: "Connect your Composio key first.",
  app_not_connected: "Sign in to this app through Composio first, then run the action again.",
  composio_auth: "Composio refused the saved key. Disconnect and connect again with a new key.",
  composio_failed: "Composio answered with an error.",
  composio_timeout: "Composio took too long to answer.",
  composio_unreachable: "Composio could not be reached. Check the internet connection.",
  composio_unsupported: "This Composio key does not offer the tools ASAP uses.",
  composio_connected: "A Composio key is already connected. Disconnect it first to use another.",
};

/** A person-readable line for a failed call. The desktop sends a code only, never the provider's text. */
export function integrationError(error: unknown): string {
  if (!(error instanceof ApiError)) return "Something went wrong.";
  return MESSAGES[error.message] ?? "Something went wrong.";
}

/** Shown with the connected apps (ruling p1-pieces C7): forgetting a key here does not revoke it. */
export const DISCONNECT_NOTE = "Disconnect makes ASAP forget the key on this computer. The key still works until you delete it in the provider's own settings.";

/** Shown before a Composio key is kept (ruling integrations IN29); the desktop's own box says it again. */
export const COMPOSIO_NOTE = "With Composio, the apps you sign in to keep their logins on Composio's cloud, not on this computer. Composio sees what each action sends and what it answers, and Composio's own terms apply.";
/** Shown with a kept Composio key: forgetting it here does not sign out of anything at Composio. */
export const COMPOSIO_DISCONNECT_NOTE = "Disconnect makes ASAP forget your Composio key on this computer. The key and the apps you signed in to stay active until you remove them in Composio's own dashboard.";
