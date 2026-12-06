import type { QueryResultRow } from 'pg';
import type { CardAgent } from '../agents/card.ts';
import type { AutoGate } from '../modes/autoGate.ts';
import type { ToolHooks } from '../tools/index.ts';

/**
 * The approvals: a write the assistant asked for, and the human who decides
 * it.
 *
 * The row IS the state. A run that asks for the right to write ends TERMINAL —
 * it did its job — and the approval row is what waits: the run may be finished
 * while the question is still open.
 *
 * The write tool never writes. It validates the arguments, stores them, and
 * asks. The write happens when the user decides, with the token of THAT
 * request: no token is ever stored in a row, an event or a log line.
 */

/** Where an approval comes from: a run of the assistant, or the remote MCP endpoint. */
export type ApprovalOrigin = 'run' | 'mcp';

/**
 * Who asks for the write, in the shape the row stores.
 *
 * A run names its run, its conversation and its owner. An MCP call names the
 * personal access token that asked and its owner, and NO run: it is an
 * outside agent's question, decided in osionos, and it never continues a run.
 */
export type ApprovalSource =
	| { kind: 'run'; runId: string; conversationId: string; ownerId: string }
	| { kind: 'mcp'; tokenId: string; ownerId: string };

/** The states of an approval. */
export type ApprovalStatus =
	| 'pending'
	| 'executing'
	| 'partial'
	| 'executed'
	| 'failed'
	| 'declined'
	| 'expired'
	| 'unknown';

/** Who decided a write: the user, or an auto mode (AM3). */
export type DecidedBy = 'user' | 'auto:accept_edits' | 'auto:auto';

/**
 * Why a write became a card for the human instead of being applied by an auto
 * mode (AM4): the FIRST check that failed, in the fixed order of `autoVerdict`.
 */
export type CardReason =
	| 'mode_manual'
	| 'mode_changed'
	| 'not_allowlisted'
	| 'tool_not_eligible'
	| 'tainted'
	| 'outside_anchor'
	| 'no_anchor'
	| 'outside_workspace'
	| 'no_credential'
	| 'credential_expiring'
	| 'credential_rejected'
	| 'turn_cap'
	| 'day_cap'
	| 'step_cap'
	| 'rate_limited'
	| 'budget_low';

/** A write an auto mode applied on its own: the run tells the client with `write.applied`. */
export interface WriteApplied {
	approvalId: string;
	tool: string;
	/** The page the write touched or made; empty when the bridge named none. */
	target: string;
	summary: string;
	decidedBy: DecidedBy;
	undoable: boolean;
	/** add_blocks: the first block the write made, where the starter's view puts the bot cursor (bots BT13). */
	blockId?: string;
}

/** The hooks of the write tools: the tool hooks, and what an auto-applied write tells the run. */
export interface WriteHooks extends ToolHooks {
	onApplied?(applied: WriteApplied): void | Promise<void>;
}

/** The row of an approval: what the user is asked, and what became of it. */
export interface ApprovalRow extends QueryResultRow {
	id: string;
	/** Where the question comes from. */
	origin: ApprovalOrigin;
	/** The run of a run-origin approval; null for an MCP one. */
	run_id: string | null;
	/** The conversation of a run-origin approval; null for an MCP one. */
	conversation_id: string | null;
	/** The personal access token of an MCP approval; null for a run one. */
	token_id: string | null;
	owner_id: string;
	workspace_id: string;
	tool: string;
	/** The arguments, exactly as they will be written. */
	args: Record<string, unknown>;
	/** The hash of the arguments: the duplicate key of the approval. */
	args_sha256: string;
	status: ApprovalStatus;
	/** The outcome of the write: a short result, nothing more. */
	result: unknown;
	/** The reason of a failure: a safe message, never an internal. */
	error: string | null;
	created_at: Date;
	decided_at: Date | null;
	expires_at: Date;
	/** Null until decided; written by the decision path, never by the insert. */
	decided_by: DecidedBy | null;
}

/**
 * The target of a write: the page, the title and the workspace.
 *
 * The card shows the target by NAME: a page id alone tells the user nothing,
 * and the workspace it lands in is half of the question.
 */
export interface ApprovalTarget {
	/** The page the write touches, when it touches one. */
	pageId?: string;
	/** The title the card shows: the new one for a rename, the current one otherwise. */
	title: string;
	/** The workspace the write lands in. */
	workspaceId: string;
	/** The name of that workspace, when the database knows it. */
	workspaceName: string;
}

/** What the preview of a write counts: the blocks of a page, its sub-pages, or the items of a builder plan. */
export type PreviewUnit = 'blocks' | 'sub_pages' | 'items' | 'none';

/** The preview of a write: a number, and what the number is. */
export interface ApprovalPreview {
	unit: PreviewUnit;
	count: number;
}

/** The plan of a write: the arguments, the target, and the preview. */
export interface ApprovalPlan {
	/** The arguments, exactly as they will be written. */
	args: Record<string, unknown>;
	/** What the card shows of the target. */
	target: ApprovalTarget;
	/** What the card shows of the scope of the write. */
	preview: ApprovalPreview;
}

/**
 * What the card of an MCP call shows besides the arguments (C281): who gets the
 * text, which tool, the words the user agreed to, and the hash that pins them.
 */
export interface McpCard {
	serverLabel: string;
	serverHost: string;
	toolName: string;
	description: string;
	snapshotSha256: string;
	/** The disclosure of C282: what approving sends, and where. */
	disclosure: string;
}

/**
 * What the write tools of a run need to know about that run.
 *
 * The run owns the approval: the row carries the run, the conversation and
 * the owner, and the provenance says where the request comes from.
 */
export interface ApprovalContext {
	/** The run the request belongs to. */
	runId: string;
	/** The conversation the run answers in. */
	conversationId: string;
	/** The caller: the only one who may decide. */
	ownerId: string;
	/**
	 * The pages the run had read or quoted.
	 *
	 * It is a function, not a list: the run reads more pages as it goes, and
	 * the provenance of an approval is what the run had seen WHEN it asked.
	 */
	provenance(): readonly string[];
	/** The agent of the run, from its pin: the card names it (C304). */
	agent?: CardAgent | null;
	/** Present only while the modes are on: the gate through which an auto mode may apply a write itself. */
	auto?: AutoGate;
}

/**
 * The event a run emits when it asks the user for the right to write.
 *
 * It is the DATA of the card: the tool in words, the target by name, every
 * argument verbatim, the scope of the write, the pages the run had read or
 * quoted (the provenance), and the number of the writes this run has already
 * had approved. The card itself is another brief.
 */
export interface PermissionAsked {
	/** The id of the approval: the card asks for it. */
	approvalId: string;
	/** The name of the tool the model called. */
	tool: string;
	/** The verb of the card, in plain words. */
	verb: string;
	/** The target of the write. */
	target: ApprovalTarget;
	/** The arguments, exactly as they will be written. */
	args: Record<string, unknown>;
	/** The scope of the write. */
	preview: ApprovalPreview;
	/** The pages the run had read or quoted: where the request comes from. */
	provenance: { pageIds: string[] };
	/** The number of the writes of this run that are already approved. */
	approvedInRun: number;
	/** When the question closes itself. */
	expiresAt: string;
	/** The card of an MCP call; absent for every other tool. */
	mcp?: McpCard;
	/** The servers whose output the conversation holds, absent when none (C286). */
	influencedBy?: string[];
	/** The agent that asked, from the run's pin; null for the general assistant. */
	agent: CardAgent | null;
	/** Why this write is a card and not applied; present only while the modes are on (AM4). */
	cardReason?: CardReason;
}
