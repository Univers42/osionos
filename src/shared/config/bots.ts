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

/** The server's agent as the client sees it; `kind` "custom" is a person's own agent. */
interface NamedAgent {
  id: string;
  name: string;
  kind?: string;
}

const agentBot = (agent: NamedAgent): Bot | null => {
  const key = agent.kind === "custom" ? null : botForAgent(agent.id);
  return key ? (BOTS.find((bot) => bot.key === key) ?? null) : null;
};

/**
 * The one name the client shows for an agent: a built-in agent is its robot, a custom agent
 * keeps its own name. Display only: requests, @name parsing and stored values keep `agent.name`.
 */
export const agentDisplayName = (agent: NamedAgent): string => agentBot(agent)?.name ?? agent.name;

/** The robot's role for a built-in agent, as secondary text; null for a custom agent. */
export const agentDisplayRole = (agent: NamedAgent): string | null => agentBot(agent)?.role ?? null;

export const botPortraitUrl = (key: BotKey): string => `/bots/${key}.webp`;

/** How a robot moves; bots.css owns each animation. Only "working" may loop. */
export const BOT_MOODS = ["idle", "greeting", "working", "done"] as const;
export type BotMood = (typeof BOT_MOODS)[number];

/** A run seen from its avatar: still streaming, or it just stopped streaming. */
export function botRunMood({ working, finished }: { working: boolean; finished: boolean }): BotMood {
  if (working) return "working";
  return finished ? "done" : "idle";
}

const AGENT_FOR_BOT = new Map(Object.entries(BUILTIN_AGENT_BOT).map(([agentId, key]) => [key, agentId]));

/**
 * The robots that answer as built-in agents, in roster order, each with its agent id.
 * `offered` is the server's agent list: a robot whose agent it lacks is left out.
 * Absent, every agent robot is listed (a decorative team picks nothing).
 */
export function teamBots(offered?: readonly string[]): Array<{ bot: Bot; agentId: string }> {
  const team: Array<{ bot: Bot; agentId: string }> = [];
  for (const bot of BOTS) {
    const agentId = AGENT_FOR_BOT.get(bot.key);
    if (bot.group === "agent" && agentId && (!offered || offered.includes(agentId))) team.push({ bot, agentId });
  }
  return team;
}
