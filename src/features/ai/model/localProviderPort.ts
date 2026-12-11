/**
 * The Assistant's port in ASAP Local: the conversation goes to the desktop's main process, which
 * answers from the provider the owner set up (api/localProvider.ts). There is no service here, so
 * the history is sent with each turn; nothing about the run outlives the stream.
 */
import { pumpSseStream } from "@osionos/http-gate";

import { openLocalChat, type ChatTurn } from "../api/localProvider";
import type { InferencePort, InferenceRequest, StreamInferenceRequest } from "@/features/chat/model/inferencePort";

/** Enough context for a conversation without sending a novel each turn. */
const HISTORY_TURNS = 40;

const MESSAGES: Record<string, string> = {
  no_provider: "No AI provider is set up yet. Open Settings → AI connections to add one.",
  busy: "Another answer is still being written. Wait for it, or stop it, and try again.",
  provider_auth: "The provider refused the key. Check it in Settings → AI connections.",
  provider_rate_limited: "The provider says you are sending too many requests. Try again in a moment.",
  provider_unreachable: "The provider could not be reached. Check your connection or the provider's address.",
};
const messageOf = (code: string) => MESSAGES[code] ?? "The provider could not answer.";

/** The turns sent: the conversation so far, ending with this question. */
export function turnsFor(history: readonly ChatTurn[], text: string): ChatTurn[] {
  const kept = history.filter((t) => t.content.trim()).slice(-HISTORY_TURNS);
  const last = kept[kept.length - 1];
  return last?.role === "user" && last.content === text ? kept : [...kept, { role: "user", content: text }];
}

/** history(conversationId): the finished messages of that conversation, oldest first. */
export function localProviderPort(history: (conversationId: string) => ChatTurn[]): InferencePort {
  const run = async (turns: ChatTurn[], onEvent: Parameters<NonNullable<InferencePort["stream"]>>[1], signal?: AbortSignal) => {
    let response: Response;
    try {
      response = await openLocalChat(turns, signal);
    } catch (error) {
      if (signal?.aborted) return;
      const code = (error as { code?: string }).code ?? "provider_unreachable";
      onEvent("error", { code, message: messageOf(code) });
      return;
    }
    onEvent("run.started", { retrievedCount: 0 });
    let failed: string | null = null;
    try {
      await pumpSseStream(response, (event, data) => {
        if (event === "error") { failed = String((data as { code?: unknown }).code ?? "provider_error"); return; }
        const content = (data as { choices?: Array<{ delta?: { content?: unknown } }> })?.choices?.[0]?.delta?.content;
        if (typeof content === "string" && content) onEvent("text.delta", { text: content });
      });
    } catch {
      if (signal?.aborted) return;
      failed = "provider_unreachable";
    }
    if (failed) { onEvent("error", { code: failed, message: messageOf(failed) }); return; }
    onEvent("done", {});
  };
  const stream: NonNullable<InferencePort["stream"]> = (request: StreamInferenceRequest, onEvent, signal) =>
    run(turnsFor(history(request.conversationId), request.text), onEvent, signal);

  return {
    async complete(request: InferenceRequest) {
      let content = "";
      let error: string | null = null;
      const turns = request.messages.filter((m) => m.content.trim()).map((m) => ({ role: m.role, content: m.content }));
      await run(
        turns,
        (event, data) => { if (event === "text.delta") content += data.text ?? ""; if (event === "error") error = data.message ?? "error"; },
      );
      if (error && !content) throw new Error(error);
      return { content };
    },
    stream,
  };
}
