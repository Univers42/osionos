/**
 * ASAP Local's AI provider (groot ADR 0094): the desktop's main process keeps the key and is the
 * only one that calls the provider. The page reads and changes the provider's coordinates and
 * sends messages; it never holds the key after saving it, and it never sends a URL to chat with.
 */
import { api, API_BASE, ApiError, getActivePageJwt } from "@/shared/api/client";

export type ProviderWire = "openai" | "anthropic";

export interface LocalProvider {
  configured: boolean;
  wire: ProviderWire | null;
  baseUrl: string | null;
  model: string | null;
  /** False when the system has no keychain: the key is then a plain file only this user can read. */
  sealed: boolean;
  /** True when the desktop keychain refused to open the saved AI key for this launch. */
  locked?: boolean;
}

export interface LocalProviderInput {
  wire: ProviderWire;
  baseUrl: string;
  model: string;
  apiKey?: string;
}

const PATH = "/api/ai/local/provider";
// ASAP Local's own session holds the page token only; activeJwt() is null there (0.6.46, measured).
const jwt = () => getActivePageJwt() ?? undefined;

export const readLocalProvider = () => api.get<LocalProvider>(PATH, jwt());
export const saveLocalProvider = (input: LocalProviderInput) => api.put<LocalProvider>(PATH, input, jwt());
export const forgetLocalProvider = () => api.delete<void>(PATH, jwt());

export interface ChatTurn {
  role: "system" | "user" | "assistant";
  content: string;
}

/** Opens the chat stream: an SSE response of OpenAI-style deltas, or an ApiError carrying the main process's code. */
export async function openLocalChat(messages: ChatTurn[], signal?: AbortSignal): Promise<Response> {
  const token = jwt();
  const response = await fetch(`${API_BASE}/api/ai/local/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "text/event-stream", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify({ messages }),
    ...(signal ? { signal } : {}),
  });
  if (response.ok) return response;
  const body = (await response.json().catch(() => null)) as { error?: string } | null;
  const code = body?.error ?? "provider_error";
  throw new ApiError(code, response.status, code);
}
