/**
 * The providers ASAP Local knows how to fill in. Two wire formats reach all of them: most speak
 * OpenAI's chat completions (Gemini and Ollama included, at the URLs below); Anthropic speaks its own.
 * "Custom" is any other OpenAI-compatible endpoint.
 * WHY here and not in features/ai: this page never calls these addresses. They are the form's
 * defaults, handed to the desktop app, which is the one that dials (groot ADR 0094). The AI client
 * is fenced from provider addresses (tests/canvas/connectors-fence.test.ts), and stays so.
 */
import type { ProviderWire } from "@/features/ai/api/localProvider";

export interface ProviderPreset {
  id: string;
  label: string;
  wire: ProviderWire;
  baseUrl: string;
  model: string;
  /** Runs on this computer: no key needed, prompts stay here. */
  local?: boolean;
}

export const PROVIDER_PRESETS: readonly ProviderPreset[] = [
  { id: "openai", label: "OpenAI", wire: "openai", baseUrl: "https://api.openai.com/v1", model: "gpt-4o-mini" },
  { id: "anthropic", label: "Anthropic", wire: "anthropic", baseUrl: "https://api.anthropic.com", model: "claude-sonnet-5-5" },
  { id: "openrouter", label: "OpenRouter (any model)", wire: "openai", baseUrl: "https://openrouter.ai/api/v1", model: "openrouter/auto" },
  { id: "gemini", label: "Google Gemini", wire: "openai", baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai", model: "gemini-2.5-flash" },
  { id: "groq", label: "Groq", wire: "openai", baseUrl: "https://api.groq.com/openai/v1", model: "llama-3.3-70b-versatile" },
  { id: "mistral", label: "Mistral", wire: "openai", baseUrl: "https://api.mistral.ai/v1", model: "mistral-small-latest" },
  { id: "deepseek", label: "DeepSeek", wire: "openai", baseUrl: "https://api.deepseek.com/v1", model: "deepseek-chat" },
  { id: "ollama", label: "Ollama (this computer)", wire: "openai", baseUrl: "http://localhost:11434/v1", model: "llama3.2", local: true },
  { id: "lmstudio", label: "LM Studio (this computer)", wire: "openai", baseUrl: "http://localhost:1234/v1", model: "local-model", local: true },
  { id: "custom", label: "Other (OpenAI-compatible)", wire: "openai", baseUrl: "", model: "" },
];

/** The preset a stored provider came from, or Custom. */
export function presetOf(wire: ProviderWire | null, baseUrl: string | null): ProviderPreset {
  const found = PROVIDER_PRESETS.find((p) => p.id !== "custom" && p.wire === wire && p.baseUrl === baseUrl);
  return found ?? PROVIDER_PRESETS[PROVIDER_PRESETS.length - 1];
}
