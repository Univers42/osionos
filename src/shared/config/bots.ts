// The robots as data. Portrait and tint are keys from this closed set, never a URL or a
// style string from user input (security ruling); colours live in app/styles/bots.css.

export const BOT_KEYS = ["assistant", "architect", "writer", "analyst", "guide", "apprentice", "keeper", "courier"] as const;
export type BotKey = (typeof BOT_KEYS)[number];

export interface Bot {
  key: BotKey;
  name: string;
  role: string;
  line: string;
  group: "agent" | "feature" | "planned";
}

export const BOTS: readonly Bot[] = [
  { key: "assistant", name: "Assistant", role: "General agent", line: "Answers anything in the workspace and can pass you to a specialist.", group: "agent" },
  { key: "architect", name: "Architect", role: "Database agent", line: "Shapes your tables. Every write it proposes waits for your approval.", group: "agent" },
  { key: "writer", name: "Writer", role: "Doc agent", line: "Drafts pages next to the work they describe.", group: "agent" },
  { key: "analyst", name: "Analyst", role: "Analysis agent", line: "Reads across your tools and shows what it found.", group: "agent" },
  { key: "guide", name: "Guide", role: "Guide agent", line: "Shows you around.", group: "agent" },
  { key: "apprentice", name: "Apprentice", role: "Your own skills", line: "Import a skill file and the agents learn a new job, written by you.", group: "feature" },
  { key: "keeper", name: "Keeper", role: "Memory", line: "The agents' memory. A fact is kept only after you approve it.", group: "feature" },
  { key: "courier", name: "Courier", role: "External systems", line: "Acting across systems such as Slack and Teams. Not built yet.", group: "planned" },
];

export const BUILTIN_AGENT_BOT: Record<string, BotKey> = {
  "db-architect": "architect",
  "doc-writer": "writer",
  analyst: "analyst",
  guide: "guide",
};

/** The general assistant (null id) is "assistant"; a custom agent has no bot. */
export function botForAgent(agentId: string | null | undefined): BotKey | null {
  if (agentId == null) return "assistant";
  return Object.hasOwn(BUILTIN_AGENT_BOT, agentId) ? BUILTIN_AGENT_BOT[agentId] : null;
}

export const botPortraitUrl = (key: BotKey): string => `/bots/${key}.webp`;
