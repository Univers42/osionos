import type { AgentMessage } from "./types";

/** The thread without a failed answer and the question above it, plus that question to send again. */
export function takeFailedTurn(
  messages: AgentMessage[],
  assistantId: string,
): { messages: AgentMessage[]; prompt: string } | null {
  const index = messages.findIndex((message) => message.id === assistantId);
  const answer = messages[index];
  const question = messages[index - 1];
  if (!answer?.error || question?.role !== "user") return null;
  return { messages: messages.filter((_, at) => at !== index && at !== index - 1), prompt: question.body };
}
