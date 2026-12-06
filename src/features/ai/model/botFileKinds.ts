/**
 * Bot files (H4): the one table of kinds the Library tabs, the editor and its
 * checks read. A skill, rule or command is a markdown file with front matter
 * (`name` is its id, Anthropic's SKILL.md / command-file convention); notes,
 * style and permissions are one file per bot, named by their kind.
 *
 * Caveat: the limits are copied from the service (context/botFiles.ts,
 * routes/skills.ts fieldsShape); if they move there and not here, the service
 * still refuses and the editor shows its generic failure line. The front
 * matter is read line by line (skillDraftFromMarkdown), not as YAML.
 */

import { skillDraftFromMarkdown, type SkillDraft } from "@/features/ai/model/workspaceSkills";

export type BotFileKind = "skill" | "rule" | "command" | "notes" | "style" | "permissions";
export type BotFileDraft = SkillDraft;

export interface BotFileKindSpec {
  kind: BotFileKind;
  label: string;
  /** null: one file per bot, its slug is the kind and it has no front matter. */
  slug: { pattern: RegExp; rule: string } | null;
  descriptionMax: number;
  bodyMax: number;
  template: string;
  bodyProblem?: (body: string) => string | null;
}

const NAME_MAX = 80;
const BODY_MAX = 6000;
const KEBAB = { pattern: /^[a-z][a-z0-9-]{1,31}$/, rule: "2 to 32 characters: lowercase letters, digits, dashes, starting with a letter" };
const TOOL_PATTERN = /^[a-zA-Z][a-zA-Z0-9_-]{0,63}\*?$/;
const LEVELS = new Set(["allow", "ask", "deny"]);

function permissionsProblem(body: string): string | null {
  const refused = 'Permissions are JSON: {"tool_or_prefix*": "allow, ask or deny"}, at most 32 entries.';
  if (/always/i.test(body) || body.length > 2000) return refused;
  let value: unknown;
  try {
    value = JSON.parse(body);
  } catch {
    return refused;
  }
  if (typeof value !== "object" || value === null || Array.isArray(value)) return refused;
  const entries = Object.entries(value);
  const ok = entries.length <= 32 && entries.every(([key, level]) => TOOL_PATTERN.test(key) && LEVELS.has(String(level)));
  return ok ? null : refused;
}

export const BOT_FILE_KINDS: readonly BotFileKindSpec[] = [
  {
    kind: "skill",
    label: "Skill",
    slug: { pattern: /^[a-z0-9][a-z0-9-]{0,63}$/, rule: "up to 64 characters: lowercase letters, digits, dashes" },
    descriptionMax: 1024,
    bodyMax: BODY_MAX,
    template: "---\nname: my-skill\ndescription: What it does and when the bot should use it\n---\nSteps the bot follows.",
  },
  {
    kind: "rule",
    label: "Rule",
    slug: KEBAB,
    descriptionMax: 160,
    bodyMax: 1200,
    template: "---\nname: my-rule\ndescription: What this rule is for\n---\nAlways answer in metric units.",
  },
  {
    kind: "command",
    label: "Command",
    slug: KEBAB,
    descriptionMax: 160,
    bodyMax: BODY_MAX,
    template: "---\nname: my-command\ndescription: What the command does\n---\nSummarise $ARGUMENTS in three bullets.",
    bodyProblem: (body) => (body.split("$ARGUMENTS").length > 2 ? "A command uses $ARGUMENTS at most once." : null),
  },
  { kind: "notes", label: "Notes", slug: null, descriptionMax: 160, bodyMax: BODY_MAX, template: "What the bot should know about you. Import a rule with @rule-name." },
  { kind: "style", label: "Style", slug: null, descriptionMax: 160, bodyMax: 1200, template: "Short answers, plain words." },
  { kind: "permissions", label: "Permissions", slug: null, descriptionMax: 160, bodyMax: 2000, template: '{"archive_page": "deny"}', bodyProblem: permissionsProblem },
];

export function botFileKind(kind: string): BotFileKindSpec | null {
  return BOT_FILE_KINDS.find((spec) => spec.kind === kind) ?? null;
}

function spec(kind: BotFileKind): BotFileKindSpec {
  return botFileKind(kind) as BotFileKindSpec;
}

/** What is wrong with a draft of that kind, in a sentence; null when it can be sent. */
export function botFileProblem(kind: BotFileKind, draft: BotFileDraft): string | null {
  const { slug, descriptionMax, bodyMax, bodyProblem } = spec(kind);
  if (slug && !slug.pattern.test(draft.slug)) return `The name is ${slug.rule}.`;
  if (draft.name.length === 0 || draft.name.length > NAME_MAX) return `The name is 1 to ${NAME_MAX} characters.`;
  if (draft.description.length === 0 || draft.description.length > descriptionMax || /[\r\n]/.test(draft.description)) {
    return `The description is one line of 1 to ${descriptionMax} characters.`;
  }
  if (draft.body.length === 0 || draft.body.length > bodyMax) return `The text is 1 to ${bodyMax} characters.`;
  return bodyProblem?.(draft.body) ?? null;
}

/** The draft an editor's text stands for, and what is wrong with it. */
export function parseBotFile(kind: BotFileKind, text: string): { draft: BotFileDraft; problem: string | null } {
  const { slug, label } = spec(kind);
  const draft: BotFileDraft = slug
    ? skillDraftFromMarkdown(text)
    : { slug: kind, name: label, description: label, body: text.replace(/\r\n?/g, "\n").trim() };
  return { draft, problem: botFileProblem(kind, draft) };
}

/** The editor's text of a draft: front matter for the kinds that carry a name. */
export function botFileText(kind: BotFileKind, draft: BotFileDraft): string {
  if (!spec(kind).slug) return draft.body;
  return `---\nname: ${draft.slug}\ndescription: ${draft.description}\n---\n${draft.body}`;
}
