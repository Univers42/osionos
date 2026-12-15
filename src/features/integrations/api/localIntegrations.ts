/**
 * ASAP Local's connected apps (groot apps/osionos-electron/native/integrations.mjs): Activepieces'
 * official pieces run in the desktop's main process. The page lists them, hands over a key once
 * (main checks it with the provider, asks the owner in a native dialog and seals it) and runs
 * actions by connection id. No answer from these routes ever carries a key.
 */
import { api, getActivePageJwt } from "@/shared/api/client";

export interface PieceProp {
  name: string;
  type: string;
  displayName: string;
  description: string;
  required: boolean;
  defaultValue: unknown;
  /** False for a prop type the form cannot fill in (a file, a dynamic group): it is left out. */
  fillable: boolean;
  options?: Array<{ label: string; value: unknown }>;
}

export interface PieceAction {
  name: string;
  displayName: string;
  description: string;
  /** Activepieces' own label: READ, SEARCH, WRITE or DESTRUCTIVE; null when the piece gives none. */
  classification: string | null;
  props: PieceProp[];
}

export interface Piece {
  name: string;
  displayName: string;
  description: string;
  auth: { type: string; displayName: string; description: string } | null;
  actions: PieceAction[];
}

export interface AppConnection {
  id: string;
  piece: string;
  label: string;
  createdAt: string;
}

export interface Connections {
  /** False when the system has no keychain: keys are then a plain file only this user can read. */
  sealed: boolean;
  connections: AppConnection[];
}

export interface DropdownChoices {
  disabled: boolean;
  placeholder: string | null;
  options: Array<{ label: string; value: unknown }>;
}

export interface ComposioStatus {
  sealed: boolean;
  connected: boolean;
}

/** An app Composio offers for a search, and whether the owner has signed in to it there. */
export interface ComposioApp {
  toolkit: string;
  description: string;
  connected: boolean;
}

// ASAP Local's own session holds the page token only; activeJwt() is null there (0.6.46, measured).
const jwt = () => getActivePageJwt() ?? undefined;
/** A saved connection's id, or the owner's Composio key (its tools are named by their slug). */
export type Target = { connectionId: string } | { composio: true };

export const listPieces = async () => (await api.get<{ pieces: Piece[] }>("/api/integrations/pieces", jwt())).pieces;
export const listConnections = () => api.get<Connections>("/api/integrations/connections", jwt());
export const connectApp = (piece: string, secret: string, label?: string) =>
  api.post<{ sealed: boolean; connection: AppConnection; verified: boolean }>("/api/integrations/connections", { piece, secret, ...(label ? { label } : {}) }, jwt());
export const disconnectApp = (id: string) => api.delete<void>(`/api/integrations/connections/${encodeURIComponent(id)}`, jwt());
export const runAction = (target: Target, action: string, props: Record<string, unknown>) =>
  "composio" in target
    ? api.post<{ output: unknown }>("/api/integrations/composio/run", { tool: action, args: props }, jwt())
    : api.post<{ output: unknown }>("/api/integrations/run", { ...target, action, props }, jwt());
export const dropdownChoices = (target: Target, action: string, prop: string, props: Record<string, unknown>) =>
  api.post<DropdownChoices>("/api/integrations/options", { ...target, action, prop, props }, jwt());

export const composioStatus = () => api.get<ComposioStatus>("/api/integrations/composio", jwt());
export const connectComposio = (secret: string) => api.post<{ sealed: boolean }>("/api/integrations/composio", { secret }, jwt());
export const disconnectComposio = () => api.delete<void>("/api/integrations/composio", jwt());
export const searchComposio = (query: string) =>
  api.post<{ apps: ComposioApp[]; actions: PieceAction[] }>("/api/integrations/composio/search", { query }, jwt());
/** The desktop opens Composio's sign-in page for the app in the owner's browser. */
export const signInComposioApp = (toolkit: string) => api.post<{ opened: boolean }>("/api/integrations/composio/connect-app", { toolkit }, jwt());
