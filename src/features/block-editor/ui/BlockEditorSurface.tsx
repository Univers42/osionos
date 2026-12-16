/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   BlockEditorSurface.tsx                             :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/05/18 21:19:16 by dlesieur          #+#    #+#             */
/*   Updated: 2026/05/18 21:19:16 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import React, { useCallback, useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { defaultRangeExtractor, type Range } from "@tanstack/react-virtual";
import { Plus } from "lucide-react";

import type { Block } from "@/entities/block";
import { flattenColumns, findBlockInTree, isParentable, selfRendersChildren, styleAttributes, wrapperStyleAttributes } from "@/entities/block";
import { dictationSession } from "@/features/voice/model/useDictation";
import { insertTranscript } from "@/features/voice/model/insertTranscript";
import { dictationLanguage } from "@/features/voice/model/language";
import { useVoiceSettingsStore } from "@/store/settings";
import {
	estimateBlockHeight,
	measureScrollMargin,
	ROOT_BLOCK_VIRTUALIZATION_OVERSCAN,
	ROOT_BLOCK_VIRTUALIZATION_THRESHOLD,
} from "@/entities/block/model/blockVirtualization";
import { ReadOnlyBlockList } from "@/entities/block/ui/ReadOnlyBlockList";
import { VirtualWindow, type VirtualWindowHandle } from "@/shared/ui/virtual-window/VirtualWindow";
import { BlockVisibilityPopover } from "./visibility/BlockVisibilityPopover";
import { VisibilityScopeProvider } from "@/entities/block/model/visibilityScope";
import { AppWidgetPageContext } from "@/entities/block/ui/appWidgetSlot";
import { ReadOnlyEmbedModeContext } from "@/entities/block/ui/readOnlyEmbedMode";
import { RenderModeProvider } from "@/entities/block/ui/renderMode";
import { useLayoutModes } from "@/entities/block/ui/layoutModes";
import { SlashCommandMenu } from "@/features/slash-commands";
import { parseSlashQuery } from "@/features/slash-commands/model/slashMenuCatalog";
import { useSlashSectionSelect } from "@/features/slash-commands/model/useSlashSectionSelect";
import { loadSlashSection } from "@/features/slash-commands/model/mySections";
import { complete as completeRoute } from "@/features/ai/api/aiClient";
import { registerInlineAiDeps, useInlineAiStore } from "@/features/ai/model/inlineAiStore";
import { parseMarkdownClipboard } from "@/services/page-actions/blockClipboardSerialize";
import { resolveColorName } from "@osionos/ui/molecules/IconPicker/ColorSwatches";
import {
	usePlaygroundBlockEditor,
	type PlaygroundBlockEditorSource,
} from "@/features/block-editor/model/usePlaygroundBlockEditor";
import { BlockContextMenu } from "./BlockContextMenu";
import { LayoutInspectorHost } from "./layout-inspector/LayoutInspectorHost";
import { PageSelectorMenu } from "./PageSelectorMenu";
import { VariableMenu } from "@/features/variables/ui/VariableMenu";
import { PasteLinkMenu } from "./PasteLinkMenu";
import { EmojiPicker } from "@/shared/ui";
import { ColorMenu } from "./ColorMenu";
import { getBlockSurfaceClass, getBlockSurfaceStyle, resolveBlockTint } from "../model/blockColors";
import { appendBlockToColumn, insertColumnForTarget } from "../model/columnLayout";
import { ColumnAppendZone } from "./ColumnAppendZone";
import { treeSurface, treeSurfaces, watchTreeLine } from "@/features/machines/model/treeDrop";
import { hasDesktopLocalFolders } from "@/features/machines/model/desktopFilesFrame";
import { insertBlockRelative } from "../model/blockContextMenu.helpers";
import { VIRTUAL_BLOCK_FOCUS_EVENT } from "../model/blockDomFocus";
import { commitBlockDraft, getBlockDraftContent, useBlockDraftContent } from "../model/blockDraftStore";
import { useSurfaceMarquee } from "../model/useSurfaceMarquee";
import { useCrossTextSelection } from "../model/useCrossTextSelection";
import { useBlockSelection, selectIdsForSurface } from "../model/blockSelectionStore";
import { useEditorCommandBus, type EditorHandle } from "../model/editorCommandBus";
import { isTextEntryTarget } from "../model/marqueeGeometry";
import { EditorSurfaceIdContext } from "../model/editorSurfaceId";
import { requestLinkDialog } from "../model/linkDialogRequests";
import { expandSelectionWithDescendants, removeBlocksFromTree } from "@/entities/block/model/blockTreeUtils";
import { isBlockSelectEnabled } from "@/shared/config/featureFlags";
import { toCssPx } from "@/shared/lib/dom/cssZoom";
import { childNumberedDepth, numberedRunIndexes } from "@/entities/block/model/listStyle";
import { startPointerBlockDrag } from "./pointerBlockDrag";
import { usePageContextMenu } from "../model/usePageContextMenu";
import { clampViewportMenuPosition } from "@/shared/ui";

// useEvent: an identity-STABLE wrapper whose call always runs the latest fn. The
// callbacks returned by usePlaygroundBlockEditor get a fresh identity on every
// surface render (each 250ms persistence commit, each keystroke), which flows into
// every EditableBlock and defeats its React.memo — so a keystroke re-renders every
// visible block on a heavy page. Wrapping them here freezes the identity (the memo
// holds) while the ref keeps the behavior current. Event-time calls only, so the
// ref (updated in a layout effect) is always fresh before any handler fires.
function useStableFn<A extends unknown[], R>(fn: (...args: A) => R): (...args: A) => R {
	const ref = useRef(fn);
	useLayoutEffect(() => {
		ref.current = fn;
	});
	// ref.current is read at CALL time (inside the callback), never during render,
	// so the identity is frozen (empty deps) while the behavior stays current.
	return useCallback((...args: A): R => ref.current(...args), []);
}

type DropPosition = "above" | "below" | "inside" | "left" | "right" | null;
const DND_TYPE = "application/x-playground-block-id";
const DND_PAYLOAD_TYPE = "application/x-playground-block-payload";
const EMPTY_BLOCKS: Block[] = [];

interface BlockDragPayload {
	blockId: string;
	sourceKey: string;
	block: Block;
}

interface SurfaceRegistryEntry {
	getContent: () => Block[];
	updateContent: (blocks: Block[]) => void;
}

const surfaceRegistry = new Map<string, SurfaceRegistryEntry>();

interface DropIntent {
	position: Exclude<DropPosition, null>;
	targetParentBlockId: string | null;
	targetIndex: number;
}

export interface SurfaceBlockEditorProps {
	pageId: string;
	block: Block;
	numberedIndex: number;
	numberedDepth: number;
	bulletDepth: number;
	isSelected?: boolean;
	/** Top-level page-body block: tables/databases bleed to the page edge before scrolling. */
	wideBlock?: boolean;
	onChange: (text: string) => void;
	onKeyDown: (e: React.KeyboardEvent) => void;
	onPaste?: (e: React.ClipboardEvent) => void;
	onDeleteCodeBlock?: () => void;
	onUpdateBlock?: (blockId: string, updates: Partial<Block>) => void;
	onBeforeStructuralEdit?: () => void;
	onRequestSlashMenu?: (position: { x: number; y: number; top: number }) => void;
	renderChildren?: () => React.ReactNode;
	focusBlock: (blockId: string, cursorEnd?: boolean) => void;
}

interface BlockEditorSurfaceProps {
	pageId: string;
	source?: PlaygroundBlockEditorSource;
	locked?: boolean;
	compact?: boolean;
	className?: string;
	emptyPlaceholder?: string;
	/** The page body itself: its top-level tables/databases may bleed to the page edge. */
	wideBlocks?: boolean;
	renderBlockEditor: (props: SurfaceBlockEditorProps) => React.ReactNode;
	/** Shown under an empty page's placeholder; `commitContent` is one undo step. */
	renderEmptyStarter?: (editor: EmptyStarterEditor) => React.ReactNode;
}

export interface EmptyStarterEditor {
	commitContent: (blocks: Block[]) => void;
	focusBlock: (blockId: string) => void;
}

type EditorSurfaceSource =
	| { kind: "page"; pageId: string }
	| { kind: "cell"; pageId: string; layoutBlockId: string; cellId: string };

function shouldRenderChildren(block: Block): boolean {
	if (!block.children?.length) return false;
	if (selfRendersChildren(block.type)) return false;
	// Any externally-rendered container honours `collapsed` (toggle, but also
	// collapsible list items): collapsed hides the nested subtree.
	if (block.collapsed) return false;
	return true;
}

function getNestedTreeClassName(parentBlockType: Block["type"] | null, isRoot: boolean) {
	if (isRoot || !parentBlockType) return "";
	if (parentBlockType === "bulleted_list" || parentBlockType === "numbered_list") return "ml-8 mt-0.5";
	if (parentBlockType === "to_do") return "ml-6 mt-0.5";
	if (parentBlockType === "toggle") return "ml-6 mt-0.5 pl-3 border-l-2 border-[var(--osio-border-default)]";
	if (parentBlockType === "column") return "mt-0.5";
	// Callout lines all share one left edge (flat surface, no "title"); different
	// alignment comes from other styles (toggle rail, list indent, quote bar).
	if (parentBlockType === "callout") return "mt-0.5";
	return "ml-6 mt-0.5";
}

function blockContainsBlock(block: Block, candidateId: string): boolean {
	return Boolean(block.children?.some((child) => child.id === candidateId || blockContainsBlock(child, candidateId)));
}

function blockContainsBlockOrSelf(block: Block, candidateId: string): boolean {
	return block.id === candidateId || blockContainsBlock(block, candidateId);
}

function cloneBlock(block: Block): Block {
	return { ...block, children: block.children?.map(cloneBlock) };
}

function removeBlockById(blocks: Block[], blockId: string): { blocks: Block[]; removed: Block | null } {
	let removed: Block | null = null;
	const next: Block[] = [];

	for (const block of blocks) {
		if (block.id === blockId) {
			removed = cloneBlock(block);
			continue;
		}

		const childResult = block.children?.length ? removeBlockById(block.children, blockId) : null;
		if (childResult?.removed) {
			removed = childResult.removed;
			next.push({ ...cloneBlock(block), children: childResult.blocks });
		} else {
			next.push(cloneBlock(block));
		}
	}

	return { blocks: next, removed };
}

function normalizeColumnRatio(column: Block, columnCount: number): number {
	return typeof column.widthRatio === "number" && Number.isFinite(column.widthRatio)
		? Math.max(0.08, column.widthRatio)
		: 1 / Math.max(columnCount, 1);
}

function updateColumnRatiosInTree(
	blocks: Block[],
	columnListId: string,
	leftColumnId: string,
	rightColumnId: string,
	leftRatio: number,
	rightRatio: number,
): Block[] {
	return blocks.map((block) => {
		if (block.id === columnListId) {
			return {
				...block,
				children: block.children?.map((column) => {
					if (column.id === leftColumnId) return { ...column, widthRatio: leftRatio };
					if (column.id === rightColumnId) return { ...column, widthRatio: rightRatio };
					return column;
				}),
			};
		}

		return {
			...block,
			children: block.children
				? updateColumnRatiosInTree(block.children, columnListId, leftColumnId, rightColumnId, leftRatio, rightRatio)
				: undefined,
		};
	});
}

function splitBlocksIntoColumns(blocks: Block[], draggedId: string, targetId: string, side: "left" | "right"): Block[] {
	const withoutDragged = removeBlockById(blocks, draggedId);
	if (!withoutDragged.removed) return blocks;
	return insertColumnForTarget(withoutDragged.blocks, targetId, withoutDragged.removed, side);
}

function insertBlockIntoEditorTree(
	blocks: Block[],
	draggedBlock: Block,
	targetParentBlockId: string | null,
	targetIndex: number,
): Block[] {
	const nextBlocks = blocks.map(cloneBlock);
	const insertionIndex = (length: number) => Math.max(0, Math.min(targetIndex, length));

	if (!targetParentBlockId) {
		nextBlocks.splice(insertionIndex(nextBlocks.length), 0, cloneBlock(draggedBlock));
		return nextBlocks;
	}

	const insertInParent = (list: Block[]): boolean => {
		for (const block of list) {
			if (block.id === targetParentBlockId) {
				block.children = block.children ?? [];
				block.children.splice(insertionIndex(block.children.length), 0, cloneBlock(draggedBlock));
				return true;
			}
			if (block.children && insertInParent(block.children)) return true;
		}
		return false;
	};

	if (!insertInParent(nextBlocks)) nextBlocks.splice(insertionIndex(nextBlocks.length), 0, cloneBlock(draggedBlock));
	return nextBlocks;
}

function insertExternalBlockByDropIntent(
	blocks: Block[],
	draggedBlock: Block,
	targetBlockId: string,
	intent: DropIntent,
): Block[] {
	if (intent.position === "left" || intent.position === "right") {
		return insertColumnForTarget(blocks, targetBlockId, cloneBlock(draggedBlock), intent.position);
	}

	return insertBlockIntoEditorTree(blocks, draggedBlock, intent.targetParentBlockId, intent.targetIndex);
}

function readDragPayload(dataTransfer: DataTransfer): BlockDragPayload | null {
	try {
		const rawPayload = dataTransfer.getData(DND_PAYLOAD_TYPE);
		if (!rawPayload) return null;
		const payload = JSON.parse(rawPayload) as Partial<BlockDragPayload>;
		if (
			typeof payload.blockId === "string" &&
			typeof payload.sourceKey === "string" &&
			payload.block &&
			typeof payload.block.id === "string"
		) {
			return payload as BlockDragPayload;
		}
	} catch {
		return null;
	}
	return null;
}

function getDropIntent(
	block: Block,
	blocks: Block[],
	parentBlockId: string | null,
	clientX: number,
	clientY: number,
	rect: DOMRect,
): DropIntent | null {
	const targetIdx = blocks.findIndex((candidate) => candidate.id === block.id);
	if (targetIdx < 0) return null;

	const height = Math.max(rect.height, 1);
	const width = Math.max(rect.width, 1);
	const relativeY = (clientY - rect.top) / height;
	const relativeX = (clientX - rect.left) / width;
	const horizontalIndentIntent = clientX > rect.left + Math.min(96, rect.width * 0.28);

	if (width > 220 && relativeY > 0.15 && relativeY < 0.85) {
		if (relativeX < 0.14) return { position: "left", targetParentBlockId: parentBlockId, targetIndex: targetIdx };
		if (relativeX > 0.86) return { position: "right", targetParentBlockId: parentBlockId, targetIndex: targetIdx + 1 };
	}

	if (isParentable(block.type) && horizontalIndentIntent && relativeY > 0.2) {
		return { position: "inside", targetParentBlockId: block.id, targetIndex: block.children?.length ?? 0 };
	}

	if (relativeY < 0.5) return { position: "above", targetParentBlockId: parentBlockId, targetIndex: targetIdx };
	return { position: "below", targetParentBlockId: parentBlockId, targetIndex: targetIdx + 1 };
}

function getHighlightedRootBlockId(blocks: Block[], focusedBlockId: string | null): string | null {
	if (!focusedBlockId) return null;
	return findBlockInTree(blocks, focusedBlockId)?.id ?? null;
}

function getDropIndicatorClassName(position: Exclude<DropPosition, null>) {
	switch (position) {
		case "above": return "h-0.5 -top-px left-0 right-0";
		case "below": return "h-0.5 -bottom-px left-0 right-0";
		case "inside": return "h-0.5 -bottom-px left-6 right-0";
		case "left": return "left-0 top-1 bottom-1 w-0.5";
		case "right": return "right-0 top-1 bottom-1 w-0.5";
	}
}

function resolveScrollElement(root: HTMLElement | null): HTMLElement | null {
	return root?.closest<HTMLElement>(".osionos-page") ?? null;
}

// Index of the root item holding the caret: the nearest block ancestor of the focused
// element that is a root item (nested blocks are not in the root list).
function focusedRootIndex(indexById: ReadonlyMap<string, number>): number | null {
	let node = document.activeElement?.closest<HTMLElement>("[data-block-id]") ?? null;
	while (node) {
		const index = indexById.get(node.dataset.blockId ?? "");
		if (index !== undefined) return index;
		node = node.parentElement?.closest<HTMLElement>("[data-block-id]") ?? null;
	}
	return null;
}

function getVirtualFocusBlockId(event: Event): string | null {
	const detail = (event as CustomEvent<{ blockId?: unknown }>).detail;
	return typeof detail?.blockId === "string" ? detail.blockId : null;
}

const BlockEditorSurfaceBody: React.FC<BlockEditorSurfaceProps> = ({
	pageId,
	source,
	locked = false,
	compact = false,
	className = "",
	emptyPlaceholder = "Click here to start writing...",
	wideBlocks = false,
	renderBlockEditor,
	renderEmptyStarter,
}) => {
	const surfaceId = useContext(EditorSurfaceIdContext);
	const {
		slashMenu,
		setSlashMenu,
		pageSelector,
		setPageSelector,
		variableMenu,
		handleVariableSelect,
		closeVariableMenu,
		emojiMenu,
		setEmojiMenu,
		handleEmojiSelect,
		pasteMenu,
		choosePaste,
		dismissPasteMenu,
		colorMenu,
		setColorMenu,
		handleColorSelect,
		contextMenu,
		contextMenuSections,
		openContextMenu,
		closeContextMenu,
		showWhenTarget,
		closeShowWhen,
		handleBlockChange,
		handleKeyDown,
		handlePaste,
		handleSlashSelect,
		handleSlashTurnIntoSelect,
		handleSlashDatabaseViewSelect,
		handleSlashMediaSelect,
		handleSlashCreatePageSelect,
		handleSlashInlineSelect,
		handleSlashWhiteboardSelect,
		handleSlashProfileFieldSelect,
		handleSlashAiImageSelect,
		handlePageSelectorSelect,
		handlePageSelectorCreate,
		handleAddBlock,
		handleInitBlock,
		registerBlockRef,
		focusBlock,
		content: blocks,
		source: resolvedSource,
		sourceKey,
		updateBlock,
		insertBlock,
		deleteBlock,
		updateContent,
		commitContent,
		moveBlock,
		moveBlockAcrossTree,
		pushSnapshot,
		canUndo,
		canRedo,
		commandUndo,
		commandRedo,
		flushPendingDrafts,
	} = usePlaygroundBlockEditor(source ?? pageId);
	const getStructuralContent = useCallback(() => flushPendingDrafts("structural"), [flushPendingDrafts]);
	const handleSlashSectionSelect = useSlashSectionSelect({ slashMenu, setSlashMenu, getContent: getStructuralContent, commitContent, focusBlock, loadBlocks: loadSlashSection });
	const [draggedBlockId, setDraggedBlockId] = useState<string | null>(null);
	const [focusedBlockId, setFocusedBlockId] = useState<string | null>(null);
	// The dictation: its state, and the language of the settings.
	const voiceSettings = useVoiceSettingsStore((state) => state.data);
	const [dictation, setDictation] = useState(() => dictationSession.getState());
	useEffect(() => dictationSession.subscribe(setDictation), []);
	const visibilityPopoverBlockId = showWhenTarget?.blockId ?? null;
	const visibilityPopoverPosition = showWhenTarget
		? clampViewportMenuPosition(showWhenTarget.x, showWhenTarget.y, { width: Math.min(384, globalThis.innerWidth * 0.9), maxHeight: 320, margin: 12 })
		: null;
	const selectionRootRef = useRef<HTMLDivElement | null>(null);
	const blocksRef = useRef<Block[]>(blocks);
	// A page with no block shows one button instead of the block tree: a file dropped from the folder
	// tree lands on that button and becomes the first block.
	const emptyRootRef = useRef<HTMLButtonElement | null>(null);
	const emptyBody = blocks.length === 0;
	useLayoutEffect(() => {
		const root = selectionRootRef.current ?? emptyRootRef.current;
		if (!root || compact || locked || resolvedSource.kind !== "page" || !hasDesktopLocalFolders()) return;
		root.dataset.treePage = pageId;
		treeSurfaces.set(root, treeSurface(pageId, () => blocksRef.current, getStructuralContent, commitContent, getDropIntent));
		return () => { treeSurfaces.delete(root); delete root.dataset.treePage; };
	}, [emptyBody, compact, locked, pageId, resolvedSource.kind, getStructuralContent, commitContent]);
	// Pointer-down position on the bottom append zone, to tell a click from a drag.
	const appendZonePointer = useRef<{ x: number; y: number } | null>(null);
	const highlightedRootBlockId = useMemo(() => getHighlightedRootBlockId(blocks, focusedBlockId), [blocks, focusedBlockId]);

	// Block selection now lives in a store so the context menu + keyboard dispatcher share it.
	const selectedIds = useBlockSelection(selectIdsForSurface(sourceKey));
	const selectedBlockIds = useMemo(() => new Set(selectedIds), [selectedIds]);
	const hasFullPageLayout = blocks.length === 1 && blocks[0]?.type === "layout" && blocks[0]?.layoutMode === "full_page";
	useSurfaceMarquee({
		rootRef: selectionRootRef,
		sourceKey,
		pageId,
		enabled: !compact && blocks.length > 0 && !hasFullPageLayout,
		anchor: isBlockSelectEnabled() ? "page" : "column",
		getBlocks: () => blocksRef.current,
	});

	// The text twin of the marquee: drags that START inside a block's text and
	// leave it become a cross-block text selection (custom-painted; the anchor
	// block keeps its native partial). Copy/cut/typing are intercepted while active.
	useCrossTextSelection({
		rootRef: selectionRootRef,
		sourceKey,
		pageId,
		enabled: !compact && blocks.length > 0 && !hasFullPageLayout,
		getBlocks: () => blocksRef.current,
		flushBlocks: () => flushPendingDrafts("structural"),
		updateContent,
	});

	const buildSelectAll = useCallback(() => {
		const current = blocksRef.current;
		const ids = expandSelectionWithDescendants(current, current.map((block) => block.id));
		useBlockSelection.getState().select(sourceKey, pageId, [...ids]);
	}, [pageId, sourceKey]);

	// The active-editor handle the command bus resolves keyboard/menu actions against.
	const editorHandle = useMemo<EditorHandle>(() => ({
		sourceKey,
		pageId,
		kind: "linear",
		getContent: () => flushPendingDrafts("structural"),
		// commitContent snapshots before replacing, so a menu/keyboard structural
		// command (heading, move, duplicate, delete, paste) is one undoable step.
		updateContent: commitContent,
		undo: commandUndo,
		redo: commandRedo,
		canUndo,
		canRedo,
		focusBlock,
		selectAll: buildSelectAll,
	}), [sourceKey, pageId, flushPendingDrafts, commitContent, commandUndo, commandRedo, canUndo, canRedo, focusBlock, buildSelectAll]);
	// Mirror the memoized handle into a ref so the focus/selection listeners below
	// read the current handle without re-binding (refs must be written in an effect).
	const editorHandleRef = useRef<EditorHandle | null>(null);
	useEffect(() => {
		editorHandleRef.current = editorHandle;
	}, [editorHandle]);
	useEffect(() => {
		const bus = useEditorCommandBus.getState();
		bus.registerPageHandle(editorHandle);
		return () => bus.unregisterPageHandle(editorHandle);
	}, [editorHandle]);

	const { menu: pageMenuState, sections: pageMenuSections, open: openPageMenu, close: closePageMenu } = usePageContextMenu(sourceKey);

	// The surface holding a non-empty selection becomes the active editor, so the
	// right-click menu + keyboard automations resolve clipboard actions against it.
	useEffect(() => {
		if (selectedIds.length === 0) return;
		const handle = editorHandleRef.current;
		if (handle) useEditorCommandBus.getState().setActive(handle);
	}, [selectedIds]);

	// Right-click routing: inside the current selection → selection menu; on another
	// block → single-block menu (clearing the selection); flag off → legacy path.
	const handleBlockContextMenu = useCallback((event: React.MouseEvent, blockId: string) => {
		if (!isBlockSelectEnabled()) {
			openContextMenu(event, blockId);
			return;
		}
		const ids = useBlockSelection.getState().selectedIdsFor(sourceKey);
		if (ids.length > 0 && ids.includes(blockId)) {
			openPageMenu(event);
		} else {
			useBlockSelection.getState().clearSelection();
			openContextMenu(event, blockId);
		}
	}, [openContextMenu, openPageMenu, sourceKey]);

	useEffect(() => {
		blocksRef.current = blocks;
	}, [blocks]);

	useEffect(() => {
		const entry: SurfaceRegistryEntry = {
			getContent: () => flushPendingDrafts("structural"),
			updateContent,
		};
		surfaceRegistry.set(sourceKey, entry);
		return () => {
			if (surfaceRegistry.get(sourceKey) === entry) surfaceRegistry.delete(sourceKey);
		};
	}, [flushPendingDrafts, sourceKey, updateContent]);

	// The inline AI writes through THIS editor: its tree, its drafts. The
	// bundle is keyed by page, so a second editor on another page never
	// answers for this one.
	useEffect(() => {
		return registerInlineAiDeps(pageId, {
			complete: completeRoute,
			updateBlock,
			insertBlock,
			flushPendingDrafts,
			markdownToBlocks: parseMarkdownClipboard,
			getBlockSource: (_pid, blockId) => {
				const block = findBlockInTree(blocksRef.current, blockId);
				// null: this editor does not hold that block (another editor of
				// the same page does).
				if (!block) return null;
				return getBlockDraftContent(sourceKey, blockId, block.content);
			},
		});
	}, [flushPendingDrafts, insertBlock, pageId, sourceKey, updateBlock]);

	useEffect(() => {
		const syncFocusedBlock = () => {
			const activeElement = document.activeElement as HTMLElement | null;
			const activeBlockId = activeElement?.closest<HTMLElement>("[data-block-id]")?.dataset.blockId ?? null;
			setFocusedBlockId(activeBlockId);
		};

		const handleFocusIn = (event: FocusEvent) => {
			const target = event.target as HTMLElement | null;
			const blockEl = target?.closest<HTMLElement>("[data-block-id]") ?? null;
			const blockId = blockEl?.dataset.blockId ?? null;
			setFocusedBlockId(blockId);
			if (!blockId) return;
			// Editing a block's text clears any marquee selection.
			useBlockSelection.getState().clearSelection();
			// The surface owning the focused block becomes the active editor.
			if (selectionRootRef.current?.contains(blockEl)) {
				const handle = editorHandleRef.current;
				if (handle) useEditorCommandBus.getState().setActive(handle);
			}
		};

		const handleFocusOut = () => globalThis.setTimeout(syncFocusedBlock, 0);
		document.addEventListener("focusin", handleFocusIn);
		document.addEventListener("focusout", handleFocusOut);
		return () => {
			document.removeEventListener("focusin", handleFocusIn);
			document.removeEventListener("focusout", handleFocusOut);
		};
	}, []);

	useEffect(() => () => {
		useEditorCommandBus.getState().clearActive(sourceKey);
	}, [sourceKey]);

	const runEditorAction = useCallback((action: Promise<unknown>) => {
		action.catch((error: unknown) => {
			console.error("[BlockEditorSurface] Async editor action failed", error);
		});
	}, []);

	const handleRequestSlashMenu = useCallback((blockId: string, position: { x: number; y: number; top: number }) => {
		setSlashMenu({ blockId, position, filter: "" });
	}, [setSlashMenu]);

	const handleBeforeStructuralEdit = useCallback(() => {
		const currentBlocks = flushPendingDrafts("structural");
		blocksRef.current = currentBlocks;
		pushSnapshot(currentBlocks);
	}, [flushPendingDrafts, pushSnapshot]);

	// Stable identities so a persistence commit's surface re-render doesn't defeat
	// every EditableBlock's React.memo (inline arrows here were a fresh identity per
	// render → all visible blocks re-rendered on each 250ms idle commit).
	const handleDeleteBlock = useCallback(
		(blockId: string) => deleteBlock(pageId, blockId),
		[deleteBlock, pageId],
	);
	const handleUpdateBlock = useCallback(
		(blockId: string, updates: Partial<Block>) => updateBlock(pageId, blockId, updates),
		[updateBlock, pageId],
	);

	// usePlaygroundBlockEditor returns these with a fresh identity every render, so
	// even the useCallback'd handles above (deps include store fns that also churn)
	// change per keystroke and defeat every EditableBlock's memo. Freeze their
	// identities with useEvent so the tree of memoized blocks stays put; the wrapped
	// call always runs the latest logic. Behavior identical, re-renders collapse to
	// the block that actually changed. (source/rootBlocks change by value each key —
	// ignored in editableBlockPropsEqual, being drag-only fallbacks.)
	const stableChange = useStableFn(handleBlockChange);
	const stableKeyDown = useStableFn(handleKeyDown);
	const stablePaste = useStableFn(handlePaste);
	const stableDeleteBlock = useStableFn(handleDeleteBlock);
	const stableUpdateBlock = useStableFn(handleUpdateBlock);
	const stableMoveBlock = useStableFn(moveBlock);
	const stableMoveBlockAcrossTree = useStableFn(moveBlockAcrossTree);
	const stableUpdateContent = useStableFn(updateContent);

	// Left-click the drag handle → single-select the whole block. Delegated off the
	// handle's data-testid so no setter needs drilling through the block tree; the
	// existing onContextMenu (right-click, on the <article>) is untouched.
	// Notion-style GAP insertion: the free vertical space between components is
	// itself a target — double-click there inserts a paragraph at that spot.
	// The gap lives inside the articles' own padding, so the hit is resolved
	// geometrically: the DEEPEST block article containing the point decides
	// (top half → before it, bottom half → after it); a click below every
	// x-overlapping article anchors after the last one. Content itself
	// (editables, media, controls) is never hijacked — dblclick there keeps
	// its native word-select. Container articles (column_list) defer to their
	// x-filtered descendants so a gap inside a column inserts IN that column.
	const handleGapDoubleClick = useCallback((event: React.MouseEvent<HTMLDivElement>) => {
		if (compact || locked) return;
		const target = event.target as Element | null;
		if (target?.closest('[contenteditable="true"], input, textarea, button, a, img, video, audio, [data-testid="block-drag-handle"]')) return;
		const root = selectionRootRef.current;
		if (!root) return;
		const x = event.clientX;
		const y = event.clientY;
		// A double-click INSIDE a column scopes anchoring to that column — a
		// full-width root block above the split must never steal the anchor
		// (that put the new block at page level instead of in the column).
		const columnEl = target?.closest<HTMLElement>("[data-column-id]") ?? null;
		const scope: ParentNode = columnEl ?? root;
		const articles = Array.from(scope.querySelectorAll<HTMLElement>("article[data-draggable-block-id]")).filter((el) => {
			const r = el.getBoundingClientRect();
			return x >= r.left && x <= r.right;
		});
		let anchorId: string | null = null;
		let position: "before" | "after" = "after";
		for (const el of articles) {
			const r = el.getBoundingClientRect();
			const isContainer = el.dataset.blockType === "column_list";
			if (r.bottom <= y && !isContainer) {
				anchorId = el.dataset.draggableBlockId ?? null;
				position = "after";
			} else if (r.top <= y && y <= r.bottom && !isContainer) {
				// DOM order puts descendants after ancestors, so the deepest
				// containing article wins by ending the loop's last assignment.
				anchorId = el.dataset.draggableBlockId ?? null;
				position = y < r.top + r.height / 2 ? "before" : "after";
			}
		}
		const newBlock: Block = { id: crypto.randomUUID(), type: "paragraph", content: "" };
		if (anchorId) {
			event.preventDefault();
			const { blocks: nextBlocks } = insertBlockRelative(blocksRef.current, anchorId, newBlock, position);
			updateContent(nextBlocks);
			focusBlock(newBlock.id);
			return;
		}
		// No anchorable sibling under the point — an EMPTY column. Append into it.
		if (columnEl?.dataset.columnId) {
			event.preventDefault();
			updateContent(appendBlockToColumn(blocksRef.current, columnEl.dataset.columnId, newBlock));
			focusBlock(newBlock.id);
		}
	}, [compact, locked, updateContent, focusBlock]);

	const handleSurfaceClick = useCallback((event: React.MouseEvent<HTMLDivElement>) => {
		if (compact) return;
		const handle = (event.target as Element | null)?.closest?.('[data-testid="block-drag-handle"]');
		if (!handle) return;
		const blockId = handle.closest<HTMLElement>("[data-draggable-block-id]")?.dataset.draggableBlockId;
		if (!blockId) return;
		// Selecting a parent takes its whole subtree with it. The block menu opens
		// at the handle (Notion ⋮⋮ parity: left-click = select + menu, drag = move).
		const ids = expandSelectionWithDescendants(blocksRef.current, [blockId]);
		useBlockSelection.getState().select(sourceKey, pageId, [...ids]);
		openContextMenu(event, blockId);
	}, [compact, openContextMenu, pageId, sourceKey]);

	// Delete/Backspace removes the selected block(s) with their whole subtree — but only
	// when focus is not in a text-entry surface, so typing is never hijacked. Reads the
	// selection store imperatively and commits ONE new tree (never a per-block loop, which
	// would orphan a parent's children via deleteBlockFromTree's child-promotion). When the
	// automations flag owns the key, the capture-phase dispatcher stops this from firing.
	useEffect(() => {
		if (compact) return;
		const handleDeleteKey = (event: KeyboardEvent) => {
			if (event.key !== "Backspace" && event.key !== "Delete") return;
			const ids = useBlockSelection.getState().selectedIdsFor(sourceKey);
			if (ids.length === 0 || isTextEntryTarget(document.activeElement)) return;
			event.preventDefault();
			const current = flushPendingDrafts("structural");
			const idSet = expandSelectionWithDescendants(current, ids);
			updateContent(removeBlocksFromTree(current, idSet));
			useBlockSelection.getState().clearSelection();
		};
		document.addEventListener("keydown", handleDeleteKey);
		return () => document.removeEventListener("keydown", handleDeleteKey);
	}, [compact, sourceKey, flushPendingDrafts, updateContent]);

	// Right-click on the page margins / empty whitespace (not on a block) opens the
	// selection/paste menu too — so the menu is reachable from anywhere on the page.
	useEffect(() => {
		if (compact || !isBlockSelectEnabled()) return;
		const scrollEl = selectionRootRef.current?.closest<HTMLElement>(".osionos-page");
		if (!scrollEl) return;
		const onContextMenu = (event: MouseEvent) => {
			const target = event.target as Element | null;
			if (target?.closest("[data-block-id]")) return; // block right-clicks handled per block
			openPageMenu(event);
		};
		scrollEl.addEventListener("contextmenu", onContextMenu);
		return () => scrollEl.removeEventListener("contextmenu", onContextMenu);
	}, [compact, openPageMenu]);

	if (locked) {
		return (
			<div data-testid="locked-page-body" className={`relative flex min-w-0 flex-col ${className}`}>
				{blocks.length === 0 ? (
					<p className="py-8 text-sm italic text-[var(--osio-fg-subtle)]">This page is locked and has no content.</p>
				) : <ReadOnlyBlockList blocks={blocks} wideBlock={wideBlocks} />}
			</div>
		);
	}

	if (blocks.length === 0) {
		return (
			<>
				<button
					ref={emptyRootRef}
					type="button"
					data-page-editor-empty-trigger
					className={`min-h-[120px] min-w-0 flex-1 cursor-text text-left ${className}`}
					onClick={() => handleInitBlock(blocks)}
				>
					<p className="select-none pt-1 text-sm italic text-[var(--osio-fg-subtle)]">{emptyPlaceholder}</p>
				</button>
				{renderEmptyStarter?.({ commitContent, focusBlock })}
			</>
		);
	}

	return (
		<div ref={selectionRootRef} className={`relative flex min-w-0 flex-col ${className}`} onClick={handleSurfaceClick} onDoubleClick={handleGapDoubleClick}>
			<BlockTree
				blocks={blocks}
				pageId={pageId}
				isRoot
				allowWideBlocks={wideBlocks}
				highlightedRootBlockId={highlightedRootBlockId}
				selectedBlockIds={selectedBlockIds}
				moveBlock={stableMoveBlock}
				moveBlockAcrossTree={stableMoveBlockAcrossTree}
				updateContent={stableUpdateContent}
				source={resolvedSource}
				sourceKey={sourceKey}
				rootBlocks={blocks}
				draggedBlockId={draggedBlockId}
				setDraggedBlockId={setDraggedBlockId}
				onChange={stableChange}
				onKeyDown={stableKeyDown}
				onPaste={stablePaste}
				onDeleteBlock={stableDeleteBlock}
				onUpdateBlock={stableUpdateBlock}
				registerRef={registerBlockRef}
				focusBlock={focusBlock}
				onBeforeStructuralEdit={handleBeforeStructuralEdit}
				onRequestSlashMenu={handleRequestSlashMenu}
				onContextMenu={handleBlockContextMenu}
				renderBlockEditor={renderBlockEditor}
			/>

			{compact ? null : (
				// Notion parity: the WHOLE empty area below the last block continues
				// writing on click — not just a thin hover strip. A click focuses the
				// trailing empty paragraph when one exists (never stacks empties),
				// else appends one. Pointer-travel guard: a marquee drag that ends
				// here must not create a block, so only a near-stationary click acts.
				<button
					type="button"
					data-testid="editor-append-zone"
					className="group mt-1 flex min-h-[20vh] flex-1 cursor-text items-start gap-2 px-1 py-2 text-left text-sm text-[var(--osio-fg-subtle)] transition-colors hover:text-[var(--osio-fg-muted)]"
					onPointerDown={(event) => {
						appendZonePointer.current = { x: event.clientX, y: event.clientY };
					}}
					onClick={(event) => {
						const start = appendZonePointer.current;
						appendZonePointer.current = null;
						if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 5) return;
						const last = blocksRef.current.at(-1);
						if (last && last.type === "paragraph" && !(last.content ?? "").trim()) {
							focusBlock(last.id);
							return;
						}
						handleAddBlock(blocksRef.current);
					}}
				>
					<Plus size={14} className="osio-reveal opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100" />
					<span className="osio-reveal opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100">Add a block</span>
				</button>
			)}

			{dictation.status === "recording" ? (
				<div
					role="status"
					data-testid="dictation-recording"
					className="mx-auto mb-2 flex w-fit items-center gap-2 rounded-md border border-[var(--osio-accent)] px-2 py-1 text-2xs text-[var(--osio-fg-default)]"
				>
					<span className="h-1.5 w-1.5 rounded-full bg-[var(--osio-accent)] animate-pulse" />
					Listening… {dictation.secondsLeft}s left
				</div>
			) : null}

			{slashMenu ? (
				<SlashCommandMenu
					key={slashMenu.blockId}
					pageId={pageId}
					position={slashMenu.position}
					filter={slashMenu.filter}
					onSelect={(item) => {
						const currentBlocks = flushPendingDrafts("shortcut");
						blocksRef.current = currentBlocks;
						if (item.kind === "link-block") {
							// A command that brings its own content (an app widget) asks for no link.
							handleSlashMediaSelect(item.blockType, item.content ?? "", currentBlocks, (id) => (item.content === undefined ? requestLinkDialog(surfaceId, id, item.hintId) : undefined));
							return;
						}
						if (item.kind === "turn-into") {
							handleSlashTurnIntoSelect(item.blockType, currentBlocks, {
								calloutIcon: item.calloutIcon,
								placeholderText: item.placeholderText,
								layoutMode: item.layoutMode,
							});
							return;
						}
						if (item.kind === "create-page") {
							runEditorAction(handleSlashCreatePageSelect(currentBlocks));
							return;
						}
						if (item.kind === "ai") {
							const trigger = slashMenu;
							// The "/summarize" the user just typed is text in the block:
							// take it out before the AI reads the block.
							handleSlashInlineSelect("", currentBlocks);
							if (trigger) {
								useInlineAiStore.getState().open({ pageId, blockId: trigger.blockId }, item.command);
								// "ask" opens the panel with its input focused; every other
								// command runs at once.
								if (item.command !== "ask") {
									void useInlineAiStore.getState().run(item.command);
								}
							}
							return;
						}
						if (item.kind === "dictate") {
							// The dictation writes at the caret: the "/dictate" leaves
							// the block, and the transcript lands where it was.
							const trigger = slashMenu;
							handleSlashInlineSelect("", currentBlocks);
							if (trigger) {
								const anchor = trigger.anchor ?? 0;
								void dictationSession.start((text) => {
									const block = findBlockInTree(blocksRef.current, trigger.blockId);
									if (!block) return;
									const content = insertTranscript(block.content ?? "", text, anchor);
									updateBlock(pageId, trigger.blockId, { content });
									focusBlock(trigger.blockId, true);
								}, dictationLanguage(voiceSettings));
							}
							return;
						}
						if (item.kind === "inline") {
							const trigger = slashMenu;
							// Emoji / color open their own picker at the caret instead of
							// inserting text: strip the "/emoji"|"/color …" trigger, then open.
							if (item.id === "inline:emoji") {
								handleSlashInlineSelect("", currentBlocks);
								if (trigger) setEmojiMenu({ blockId: trigger.blockId, position: trigger.position, filter: "" });
								return;
							}
							// "/color gray" / "/background gray" apply the named color directly; the bare
							// command opens the picker. Same picker + handler; mode picks the target field.
							if (item.id === "inline:color" || item.id === "inline:background") {
								const mode = item.id === "inline:background" ? "background" : "text";
								const arg = parseSlashQuery(trigger?.filter ?? "").arg;
								const color = (mode === "background" && resolveBlockTint(arg)) || resolveColorName(arg);
								handleSlashInlineSelect("", currentBlocks);
								if (color && trigger) {
									handleColorSelect(color, trigger.blockId, mode);
								} else if (trigger) {
									setColorMenu({ blockId: trigger.blockId, position: trigger.position, mode });
								}
								return;
							}
							handleSlashInlineSelect(item.insertText, currentBlocks);
							return;
						}
						if (item.kind === "whiteboard") {
							handleSlashWhiteboardSelect(parseSlashQuery(slashMenu.filter).arg, currentBlocks);
							return;
						}
						if (item.kind === "profile-field") {
							handleSlashProfileFieldSelect();
							return;
						}
						if (item.kind === "section") {
							handleSlashSectionSelect(item);
							return;
						}
						if (item.kind === "ai-image") {
							handleSlashAiImageSelect(parseSlashQuery(slashMenu.filter).arg, currentBlocks);
							return;
						}
						if (item.kind === "database-view") {
							handleSlashDatabaseViewSelect(item.databaseId, item.viewId, currentBlocks);
							return;
						}
						handleSlashSelect(item.blockType, currentBlocks, item.calloutIcon, item.layoutMode, item.layoutPreset, item.databaseTemplate);
					}}
					onMediaSelect={(kind, value) => {
						const currentBlocks = flushPendingDrafts("shortcut");
						blocksRef.current = currentBlocks;
						handleSlashMediaSelect(kind, value, currentBlocks);
					}}
					onClose={() => {
						const closingBlockId = slashMenu.blockId;
						setSlashMenu(null);
						focusBlock(closingBlockId, true);
					}}
				/>
			) : null}

			{pageSelector ? (
				<PageSelectorMenu
					key={pageSelector.blockId}
					position={pageSelector.position}
					filter={pageSelector.filter}
					onSelect={handlePageSelectorSelect}
					onCreate={() => runEditorAction(handlePageSelectorCreate())}
					onClose={() => setPageSelector(null)}
				/>
			) : null}

			{variableMenu ? (
				<VariableMenu
					key={variableMenu.blockId}
					pageId={pageId}
					position={variableMenu.position}
					trigger={variableMenu.trigger}
					onSelect={handleVariableSelect}
					onClose={closeVariableMenu}
				/>
			) : null}

			{emojiMenu && typeof document !== "undefined"
				? createPortal(
						// IconPicker self-positions `absolute` under its parent, so anchor it to
						// the caret via a fixed, viewport-clamped wrapper (mirrors the old EmojiMenu
						// portal). It flips above the caret when it would overflow the bottom edge.
						<div
							className="fixed z-[var(--osio-z-popover)]"
							style={{
								left: Math.min(
									Math.max(emojiMenu.position.x, 8),
									(globalThis.innerWidth || 1024) - 348,
								),
								top:
									emojiMenu.position.y + 420 > (globalThis.innerHeight || 768) - 8
										? Math.max(emojiMenu.position.top - 428, 8)
										: emojiMenu.position.y,
							}}
						>
							<EmojiPicker
								initialQuery={emojiMenu.filter}
								onSelect={handleEmojiSelect}
								onRemove={() => undefined}
								onClose={() => setEmojiMenu(null)}
							/>
						</div>,
						document.body,
					)
				: null}

			{colorMenu ? (
				<ColorMenu
					position={colorMenu.position}
					onPick={handleColorSelect}
					onClose={() => setColorMenu(null)}
				/>
			) : null}

			{pasteMenu ? (
				<PasteLinkMenu
					position={pasteMenu.position}
					initialChoice={pasteMenu.initialChoice}
					onChoose={choosePaste}
					onDismiss={dismissPasteMenu}
				/>
			) : null}

			<BlockContextMenu menu={contextMenu} sections={contextMenuSections} onClose={closeContextMenu} />
			<LayoutInspectorHost sourceKey={sourceKey} blocks={blocks} readContent={() => flushPendingDrafts("structural")} onCommit={commitContent} />
			<BlockContextMenu menu={pageMenuState} sections={pageMenuSections} onClose={closePageMenu} />
			{/* Portal to <body>: the pane's `contain: paint` would otherwise anchor
			    `position: fixed` to the pane and clip the popover at its edge. */}
			{visibilityPopoverBlockId && findBlockInTree(blocks, visibilityPopoverBlockId) ? createPortal(
				<div style={visibilityPopoverPosition ? { position: "fixed", left: visibilityPopoverPosition.left, top: visibilityPopoverPosition.top, zIndex: 50 } : undefined}>
					<BlockVisibilityPopover
						block={findBlockInTree(blocks, visibilityPopoverBlockId)!}
						onSave={(updates) => { updateBlock(pageId, visibilityPopoverBlockId, updates); closeShowWhen(); }}
						onClose={closeShowWhen}
					/>
				</div>,
				document.body,
			) : null}
		</div>
	);
};

interface BlockTreeProps {
	blocks: Block[];
	pageId: string;
	isRoot?: boolean;
	parentBlockType?: Block["type"] | null;
	parentBlockId?: string | null;
	allowWideBlocks?: boolean;
	numberedDepth?: number;
	bulletDepth?: number;
	highlightedRootBlockId: string | null;
	selectedBlockIds: Set<string>;
	isHighlightedBranch?: boolean;
	moveBlock: (pageId: string, blockId: string, targetIndex: number, parentBlockId?: string | null) => void;
	moveBlockAcrossTree: (pageId: string, blockId: string, targetParentBlockId: string | null, targetIndex: number) => void;
	updateContent: (blocks: Block[]) => void;
	source: EditorSurfaceSource;
	sourceKey: string;
	rootBlocks: Block[];
	draggedBlockId: string | null;
	setDraggedBlockId: (id: string | null) => void;
	onChange: (blockId: string, text: string) => void;
	onKeyDown: (e: React.KeyboardEvent, blockId: string, parentBlockId?: string | null) => void;
	onPaste: (e: React.ClipboardEvent, blockId: string) => void;
	onDeleteBlock: (blockId: string) => void;
	onUpdateBlock: (blockId: string, updates: Partial<Block>) => void;
	registerRef: (blockId: string, el: HTMLElement | null) => void;
	focusBlock: (blockId: string, cursorEnd?: boolean) => void;
	onBeforeStructuralEdit: () => void;
	onContextMenu: (e: React.MouseEvent, blockId: string) => void;
	onRequestSlashMenu: (blockId: string, position: { x: number; y: number; top: number }) => void;
	renderBlockEditor: (props: SurfaceBlockEditorProps) => React.ReactNode;
}

const BlockTree: React.FC<BlockTreeProps> = ({
	blocks,
	pageId,
	isRoot = false,
	parentBlockType = null,
	parentBlockId = null,
	allowWideBlocks = false,
	numberedDepth = 0,
	bulletDepth = 0,
	highlightedRootBlockId,
	selectedBlockIds,
	isHighlightedBranch = false,
	moveBlock,
	moveBlockAcrossTree,
	updateContent,
	source,
	sourceKey,
	rootBlocks,
	draggedBlockId,
	setDraggedBlockId,
	onChange,
	onKeyDown,
	onPaste,
	onDeleteBlock,
	onUpdateBlock,
	registerRef,
	focusBlock,
	onBeforeStructuralEdit,
	onContextMenu,
	onRequestSlashMenu,
	renderBlockEditor,
}) => {
		const listRef = useRef<HTMLUListElement | null>(null);
		const windowRef = useRef<VirtualWindowHandle | null>(null);
		const [scrollMargin, setScrollMargin] = useState(0);
		const renderItems = useMemo(() => {
			const runIndexes = numberedRunIndexes(blocks);
			return blocks.map((block, position) => {
				const numberedIndex = runIndexes[position];
				const nextNumberedDepth = childNumberedDepth(block, numberedDepth);
				const nextBulletDepth = block.type === "bulleted_list" ? bulletDepth + 1 : bulletDepth;
				const isHighlighted = isHighlightedBranch || (highlightedRootBlockId !== null && block.id === highlightedRootBlockId);

				return { block, numberedIndex, nextNumberedDepth, nextBulletDepth, isHighlighted };
			});
		}, [blocks, bulletDepth, highlightedRootBlockId, isHighlightedBranch, numberedDepth]);
		const shouldVirtualize = isRoot && blocks.length >= ROOT_BLOCK_VIRTUALIZATION_THRESHOLD;
		// The caret's block is never unmounted by the window: an Enter that crosses the
		// threshold, or a scroll away from the caret, used to drop focus to <body> and lose
		// the keys typed next (blockEditOps.spec "virtualisation threshold").
		const rangeExtractor = useCallback((range: Range) => {
			const indexes = defaultRangeExtractor(range);
			const caret = focusedRootIndex(new Map(renderItems.map((item, index) => [item.block.id, index])));
			if (caret === null || indexes.includes(caret)) return indexes;
			return [...indexes, caret].sort((a, b) => a - b);
		}, [renderItems]);

		useLayoutEffect(() => {
			if (!shouldVirtualize) return;
			const root = listRef.current;
			const nextScrollElement = resolveScrollElement(root);
			if (!root || !nextScrollElement) return;

			const updateScrollMargin = () => {
				setScrollMargin(measureScrollMargin(root, nextScrollElement));
			};

			updateScrollMargin();
			const resizeObserver = new ResizeObserver(updateScrollMargin);
			resizeObserver.observe(root);
			resizeObserver.observe(nextScrollElement);
			globalThis.addEventListener("resize", updateScrollMargin);
			return () => {
				resizeObserver.disconnect();
				globalThis.removeEventListener("resize", updateScrollMargin);
			};
		}, [blocks.length, shouldVirtualize]);

		useEffect(() => {
			if (!shouldVirtualize) return;
			const handleVirtualFocus = (event: Event) => {
				const blockId = getVirtualFocusBlockId(event);
				if (!blockId) return;
				const index = renderItems.findIndex((item) => item.block.id === blockId);
				if (index < 0) return;
				windowRef.current?.scrollToIndex(index, { align: "auto" });
			};

			document.addEventListener(VIRTUAL_BLOCK_FOCUS_EVENT, handleVirtualFocus);
			return () => document.removeEventListener(VIRTUAL_BLOCK_FOCUS_EVENT, handleVirtualFocus);
		}, [renderItems, shouldVirtualize]);

		const renderItem = (item: (typeof renderItems)[number]) => {
			const { block, numberedIndex, nextNumberedDepth, nextBulletDepth, isHighlighted } = item;

			return (
				<>
					<DraggablePlaygroundBlock
						block={block}
						blocks={blocks}
						pageId={pageId}
						parentBlockId={parentBlockId}
						moveBlock={moveBlock}
						moveBlockAcrossTree={moveBlockAcrossTree}
						updateContent={updateContent}
						source={source}
						sourceKey={sourceKey}
						rootBlocks={rootBlocks}
						draggedBlockId={draggedBlockId}
						setDraggedBlockId={setDraggedBlockId}
						selectedBlockIds={selectedBlockIds}
						onContextMenu={onContextMenu}
					>
						<EditableBlock
							pageId={pageId}
							block={block}
							parentBlockId={parentBlockId}
							wideBlock={allowWideBlocks && isRoot}
							numberedIndex={numberedIndex}
							numberedDepth={numberedDepth}
							bulletDepth={bulletDepth}
							isHighlighted={isHighlighted}
							onChange={onChange}
							onKeyDown={onKeyDown}
							onPaste={onPaste}
							onDeleteBlock={onDeleteBlock}
							onUpdateBlock={onUpdateBlock}
							registerRef={registerRef}
							focusBlock={focusBlock}
							onBeforeStructuralEdit={onBeforeStructuralEdit}
							onRequestSlashMenu={onRequestSlashMenu}
							moveBlock={moveBlock}
							moveBlockAcrossTree={moveBlockAcrossTree}
							updateContent={updateContent}
							source={source}
							sourceKey={sourceKey}
							rootBlocks={rootBlocks}
							draggedBlockId={draggedBlockId}
							setDraggedBlockId={setDraggedBlockId}
							selectedBlockIds={selectedBlockIds}
							onContextMenu={onContextMenu}
							renderBlockEditor={renderBlockEditor}
						/>
					</DraggablePlaygroundBlock>

					{shouldRenderChildren(block) ? (
						<div className={isHighlighted ? "rounded-md bg-[var(--osio-bg-subtle)]" : "rounded-md transition-colors"}>
							<BlockTree
								blocks={block.children!}
								pageId={pageId}
								parentBlockType={block.type}
								parentBlockId={block.id}
								numberedDepth={nextNumberedDepth}
								bulletDepth={nextBulletDepth}
								highlightedRootBlockId={highlightedRootBlockId}
								selectedBlockIds={selectedBlockIds}
								isHighlightedBranch={isHighlighted}
								moveBlock={moveBlock}
								moveBlockAcrossTree={moveBlockAcrossTree}
								updateContent={updateContent}
								source={source}
								sourceKey={sourceKey}
								rootBlocks={rootBlocks}
								draggedBlockId={draggedBlockId}
								setDraggedBlockId={setDraggedBlockId}
								onChange={onChange}
								onKeyDown={onKeyDown}
								onPaste={onPaste}
								onDeleteBlock={onDeleteBlock}
								onUpdateBlock={onUpdateBlock}
								registerRef={registerRef}
								focusBlock={focusBlock}
								onBeforeStructuralEdit={onBeforeStructuralEdit}
								onContextMenu={onContextMenu}
								onRequestSlashMenu={onRequestSlashMenu}
								renderBlockEditor={renderBlockEditor}
							/>
						</div>
					) : null}
				</>
			);
		};

	return (
		<VirtualWindow
			count={shouldVirtualize ? renderItems.length : 0}
			// Observed from mount for the root list, so the render that crosses the threshold
			// already knows the viewport; with a 0 size the range is null and no row renders.
			getScrollElement={() => (isRoot ? resolveScrollElement(listRef.current) : null)}
			estimateSize={(index) => estimateBlockHeight(renderItems[index]?.block ?? blocks[0])}
			getItemKey={(index) => renderItems[index]?.block.id ?? index}
			overscan={ROOT_BLOCK_VIRTUALIZATION_OVERSCAN}
			rangeExtractor={rangeExtractor}
			scrollMargin={scrollMargin}
			handleRef={windowRef}
		>
			{({ items, totalSize, measureElement }) => shouldVirtualize ? (
				<ul
					ref={listRef}
					data-testid="block-tree-root"
					data-parent-block-type=""
					data-parent-block-id=""
					className="relative m-0 list-none p-0"
					style={{ height: totalSize }}
				>
					{items.map((virtualItem) => {
						const item = renderItems[virtualItem.index];
						if (!item) return null;

						return (
							<li
								key={virtualItem.key}
								data-index={virtualItem.index}
								data-virtual-block-id={item.block.id}
								ref={measureElement}
								className="group/block-branch absolute left-0 right-0 top-0 rounded-md"
								style={{ transform: `translateY(${virtualItem.start - scrollMargin}px)` }}
							>
								{renderItem(item)}
							</li>
						);
					})}
				</ul>
			) : (
				<ul
					ref={isRoot ? listRef : undefined}
					data-testid={isRoot ? "block-tree-root" : `${parentBlockType ?? "nested"}-children`}
					data-parent-block-type={parentBlockType ?? ""}
					data-parent-block-id={parentBlockId ?? ""}
					className={`${getNestedTreeClassName(parentBlockType, isRoot)} m-0 list-none p-0`}
				>
					{renderItems.map((item) => {
						const { block } = item;
						return (
							<li key={block.id} className="group/block-branch rounded-md">
								{renderItem(item)}
							</li>
						);
					})}
				</ul>
			)}
		</VirtualWindow>
	);
};

// Inter-block vertical rhythm — the ONE home for it (block content owns only its
// internal box padding, never inter-block margin). Rule: top > bottom > 0. More
// space ABOVE each block, less below but always present, so a block binds to what
// follows it (a heading hugs its section; a paragraph hugs the next line). Values
// stay on the 4pt scale; headings jump tiers (section breaks), lists cluster tight.
/** Block types whose drag handle stays at the static top-left position: their
 *  only contenteditable is a caption/footer, so leaf-alignment would sink the
 *  handle to the card's bottom edge. */
function isMediaHandleBlock(type: Block["type"]): boolean {
	switch (type) {
		case "image":
		case "video":
		case "audio":
		case "file":
		case "code":
		case "equation":
		case "database_inline":
		case "database_full_page":
		case "graph_view":
		case "draw":
		case "whiteboard":
		case "diagram":
		case "embed":
		case "bookmark":
			return true;
		default:
			return false;
	}
}

/** One body row: a media handle centres on this much of its anchor's top. */
const MEDIA_HANDLE_ROW_PX = 28;

/** The visible top of a media/embed block: its database title, else its first picture,
 *  player, frame or link card, else an explicit `data-handle-anchor` (the empty row). */
function findMediaHandleAnchor(article: HTMLElement, blockId: string): HTMLElement | null {
	const scope = article.querySelector<HTMLElement>(`[data-block-id="${blockId}"]`) ?? article;
	return (
		scope.querySelector<HTMLElement>("[data-database-title]") ??
		scope.querySelector<HTMLElement>("img, video, audio, iframe, a[href], [data-handle-anchor]")
	);
}

function getBlockSpacing(type: Block["type"]): { pt: string; pb: string; handleTop: string } {
	switch (type) {
		// Headings: big space above (new section), tight below (bind to content).
		case "heading_1": return { pt: "pt-8", pb: "pb-1",   handleTop: "top-9" };
		case "heading_2": return { pt: "pt-6", pb: "pb-1",   handleTop: "top-7" };
		case "heading_3": return { pt: "pt-5", pb: "pb-0.5", handleTop: "top-6" };
		case "heading_4": return { pt: "pt-4", pb: "pb-0.5", handleTop: "top-5" };
		case "heading_5":
		case "heading_6": return { pt: "pt-3", pb: "pb-0.5", handleTop: "top-4" };
		// Media / code / equation: generous, still asymmetric.
		// Code: the handle centres on the card's language row, its first line.
		case "code":      return { pt: "pt-3",   pb: "pb-1.5", handleTop: "top-6.5" };
		case "equation":  return { pt: "pt-3",   pb: "pb-1.5", handleTop: "top-4" };
		case "image":
		case "video":
		case "audio":
		case "file":      return { pt: "pt-6",   pb: "pb-4.5", handleTop: "top-4" };
		// Embeds read as native page content — the most air above.
		case "database_inline": return { pt: "pt-6", pb: "pb-4", handleTop: "top-5" };
		case "database_full_page":
		case "graph_view":
		case "draw":
		case "whiteboard":
		case "diagram":   return { pt: "pt-4",  pb: "pb-2",   handleTop: "top-5" };
		// A link card's air lives here, not as a margin on the card, so it starts
		// level with its neighbours at the top of a column.
		case "embed":
		case "bookmark":  return { pt: "pt-5",  pb: "pb-3",   handleTop: "top-5" };
		// Boxed blocks: medium.
		case "callout":
		case "quote":     return { pt: "pt-2",   pb: "pb-1",   handleTop: "top-3" };
		// The one exception to the rhythm: a separator is a hairline, so it stays the
		// tightest block — just enough shell pad to hover/select/drag it, no more.
		// The handle centres on the hairline (pt-1 down), not below it on the next block.
		case "divider":   return { pt: "pt-1",   pb: "pb-0.5", handleTop: "-top-1.5" };
		case "toggle":    return { pt: "pt-1.5", pb: "pb-0.5", handleTop: "top-2" };
		// List items cluster tightly and evenly so a list reads as one unit.
		case "bulleted_list":
		case "numbered_list":
		case "to_do":     return { pt: "pt-0.5", pb: "pb-0.5", handleTop: "top-1.5" };
		// Paragraph & everything else: tight body rhythm, top a hair over bottom.
		default:          return { pt: "pt-1",   pb: "pb-0.5", handleTop: "top-2" };
	}
}

interface DraggablePlaygroundBlockProps {
	block: Block;
	blocks: Block[];
	pageId: string;
	parentBlockId: string | null;
	moveBlock: (pageId: string, blockId: string, targetIndex: number, parentBlockId?: string | null) => void;
	moveBlockAcrossTree: (pageId: string, blockId: string, targetParentBlockId: string | null, targetIndex: number) => void;
	updateContent: (blocks: Block[]) => void;
	source: EditorSurfaceSource;
	sourceKey: string;
	rootBlocks: Block[];
	draggedBlockId: string | null;
	setDraggedBlockId: (id: string | null) => void;
	selectedBlockIds: Set<string>;
	onContextMenu: (e: React.MouseEvent, blockId: string) => void;
	children: React.ReactNode;
}

const DraggablePlaygroundBlock: React.FC<DraggablePlaygroundBlockProps> = ({
	block,
	blocks,
	pageId,
	parentBlockId,
	moveBlock,
	moveBlockAcrossTree,
	updateContent,
	source,
	sourceKey,
	rootBlocks,
	draggedBlockId,
	setDraggedBlockId,
	selectedBlockIds,
	onContextMenu,
	children,
}) => {
	const [dropPosition, setDropPosition] = useState<DropPosition>(null);


	const handleDragOver = useCallback((e: React.DragEvent<HTMLDivElement>) => {
		if (!e.dataTransfer.types.includes(DND_TYPE)) return;
		e.preventDefault();
		e.stopPropagation();
		e.dataTransfer.dropEffect = "move";
		const rect = e.currentTarget.getBoundingClientRect();
		const intent = getDropIntent(block, blocks, parentBlockId, e.clientX, e.clientY, rect);
		setDropPosition(intent?.position ?? null);
	}, [block, blocks, parentBlockId]);

	const handleDragLeave = useCallback((e: React.DragEvent<HTMLDivElement>) => {
		if (!e.currentTarget.contains(e.relatedTarget as Node)) setDropPosition(null);
	}, []);

	const handleDrop = useCallback((e: React.DragEvent<HTMLDivElement>) => {
		e.preventDefault();
		e.stopPropagation();
		setDropPosition(null);
		const payload = readDragPayload(e.dataTransfer);
		const draggedId = e.dataTransfer.getData(DND_TYPE) || payload?.blockId;
		if (!draggedId || draggedId === block.id) return;

		const currentRootBlocks = surfaceRegistry.get(sourceKey)?.getContent() ?? rootBlocks;
		const draggedBlock = findBlockInTree(currentRootBlocks, draggedId) ?? payload?.block ?? null;
		if (!draggedBlock || blockContainsBlock(draggedBlock, block.id)) return;
		if (source.kind === "cell" && blockContainsBlockOrSelf(draggedBlock, source.layoutBlockId)) return;

		const rect = e.currentTarget.getBoundingClientRect();
		const intent = getDropIntent(block, blocks, parentBlockId, e.clientX, e.clientY, rect);
		if (!intent) return;

		if (payload?.sourceKey && payload.sourceKey !== sourceKey) {
			const originSurface = surfaceRegistry.get(payload.sourceKey);
			if (!originSurface) return;
			const originResult = removeBlockById(originSurface.getContent(), draggedId);
			if (!originResult.removed) return;
			originSurface.updateContent(originResult.blocks);
			updateContent(insertExternalBlockByDropIntent(currentRootBlocks, originResult.removed, block.id, intent));
			setDraggedBlockId(null);
			return;
		}

		if (intent.position === "left" || intent.position === "right") {
			updateContent(splitBlocksIntoColumns(currentRootBlocks, draggedId, block.id, intent.position));
			setDraggedBlockId(null);
			return;
		}

		const isSameLevel = blocks.some((candidate) => candidate.id === draggedId);
		if (isSameLevel && intent.targetParentBlockId === parentBlockId) {
			moveBlock(pageId, draggedId, intent.targetIndex, parentBlockId);
		} else {
			moveBlockAcrossTree(pageId, draggedId, intent.targetParentBlockId, intent.targetIndex);
		}
		setDraggedBlockId(null);
	}, [block, blocks, moveBlock, moveBlockAcrossTree, pageId, parentBlockId, rootBlocks, setDraggedBlockId, source, sourceKey, updateContent]);

	const handleDragEnd = useCallback(() => {
		setDraggedBlockId(null);
		setDropPosition(null);
	}, [setDraggedBlockId]);

	const handlePointerDown = useCallback((e: React.PointerEvent<HTMLButtonElement>) => {
		startPointerBlockDrag(e.nativeEvent, e.currentTarget, {
			data: {
				[DND_TYPE]: block.id,
				[DND_PAYLOAD_TYPE]: JSON.stringify({ blockId: block.id, sourceKey, block } satisfies BlockDragPayload),
			},
			onStart: () => setDraggedBlockId(block.id),
			onEnd: handleDragEnd,
		});
	}, [block, handleDragEnd, setDraggedBlockId, sourceKey]);

	const isDragged = draggedBlockId === block.id;
	const isSelected = selectedBlockIds.has(block.id);
	const { pt, pb, handleTop } = getBlockSpacing(block.type);

	// Dynamic handle alignment: the static per-type `handleTop` class is only the
	// first-paint fallback — real block first-line metrics vary (heading sizes,
	// wrapped text, callout padding), so on hover the handle is measured against
	// THIS block's own leaf and centered on its first line box. Direct style
	// write, no state: runs once per hover, never re-renders.
	const articleRef = useRef<HTMLElement | null>(null);
	useLayoutEffect(() => {
		if (hasDesktopLocalFolders()) return watchTreeLine(articleRef.current, setDropPosition);
	}, []);
	const handleRef = useRef<HTMLButtonElement | null>(null);
	const alignHandle = useCallback(() => {
		const article = articleRef.current;
		const handle = handleRef.current;
		if (!article || !handle) return;
		// Media/embed blocks keep the static top-left fallback. Their only
		// contenteditable is the CAPTION at the bottom of the card, so aligning
		// to "the first editable leaf" dragged the handle to the bottom edge —
		// the exact opposite of the Notion top-left-corner affordance. Clear any
		// inline top a pre-conversion hover left behind (e.g. paragraph -> image
		// keeps the same element), so the class fallback takes effect again.
		if (isMediaHandleBlock(block.type)) {
			const anchor = findMediaHandleAnchor(article, block.id);
			if (!anchor) {
				handle.style.top = "";
				return;
			}
			// Centred on the anchor's first row (a picture's or card's top edge), or on
			// the whole anchor when it is a single row (a title, the empty media row).
			// The static class sat ~17px above them: it ignored the frame's my-3 and p-2.
			const rect = anchor.getBoundingClientRect();
			const single = rect.height < 2 * MEDIA_HANDLE_ROW_PX;
			const row = Math.max(single ? rect.height : MEDIA_HANDLE_ROW_PX, handle.offsetHeight);
			const top = toCssPx(rect.top - article.getBoundingClientRect().top, article) + (row - handle.offsetHeight) / 2;
			handle.style.top = `${Math.max(0, Math.round(top))}px`;
			return;
		}
		const leaf = article.querySelector<HTMLElement>(
			`[data-block-id="${block.id}"] [contenteditable="true"]`,
		);
		if (!leaf) return; // no editable leaf at all → static fallback
		const styles = getComputedStyle(leaf);
		let line = Number.parseFloat(styles.lineHeight);
		if (Number.isNaN(line)) line = Number.parseFloat(styles.fontSize) * 1.5;
		// The first line starts below the leaf's padding and border (py-0.5 on body
		// text): leaving them out put every text block's handle 2px above its line.
		const lineTop =
			toCssPx(leaf.getBoundingClientRect().top - article.getBoundingClientRect().top, article) +
			Number.parseFloat(styles.borderTopWidth) +
			Number.parseFloat(styles.paddingTop);
		const top = lineTop + (line - handle.offsetHeight) / 2;
		handle.style.top = `${Math.max(0, Math.round(top))}px`;
		// block.type is a real dep: /image converts paragraph -> image UNDER THE
		// SAME id, and a [block.id]-only closure kept aligning as a paragraph —
		// to the caption editable at the card's bottom edge.
	}, [block.id, block.type]);
	// The block shell paints a background ONLY when the block is selected (left-click
	// the drag handle → isSelected, the accent box + ring below). Hover and edit-focus
	// deliberately paint NO background — a hover/focus box on every block reads as noise
	// and hid the fact that selection is the real affordance. Embeds (database/graph)
	// keep no rounded shell at all so they read as native page content.
	const isEmbedBlock =
		block.type === "database_inline" ||
		block.type === "database_full_page" ||
		block.type === "graph_view" ||
		block.type === "draw" ||
		block.type === "whiteboard" ||
		block.type === "diagram" ||
		block.type === "embed" ||
		block.type === "bookmark";
	const shellChrome = isEmbedBlock ? "" : "rounded-md";

	return (
		<article
			ref={articleRef}
			data-testid="draggable-block"
			data-draggable-block-id={block.id}
			data-selected={isSelected ? "true" : undefined}
			data-block-type={block.type}
			className={`group/block relative transition-colors transition-opacity ${shellChrome} ${pt} ${pb} ${isDragged ? "opacity-40" : ""} ${isSelected ? "bg-[var(--osio-accent-subtle)]" : ""}`}
			// stopPropagation: the DEEPEST block owns its context menu. Without it
			// the event bubbles to enclosing container articles (column_list,
			// toggle, callout) whose handler runs later and RETARGETS the menu —
			// coloring a block inside a column then tinted the whole row.
			onContextMenu={(e) => {
				e.stopPropagation();
				onContextMenu(e, block.id);
			}}
			onPointerEnter={alignHandle}
			onDragOver={handleDragOver}
			onDragLeave={handleDragLeave}
			onDrop={handleDrop}
		>
			<button
				ref={handleRef}
				type="button"
				data-testid="block-drag-handle"
				onPointerDown={handlePointerDown}
				className={`absolute -left-7 ${handleTop} flex h-6 w-6 min-h-[24px] min-w-[24px] items-center justify-center cursor-grab touch-none rounded-md text-[var(--osio-fg-subtle)] opacity-0 transition-colors transition-opacity hover:bg-[var(--osio-bg-hover)] hover:text-[var(--osio-fg-muted)] focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--osio-focus-ring-color)] osio-drag-handle active:cursor-grabbing`}
				aria-label="Open block menu, or drag to reorder block"
				title="Click for menu · Drag to reorder"
			>
				<svg className="h-4 w-4" viewBox="0 0 16 16" fill="currentColor" aria-hidden>
					<circle cx="5.5" cy="3.5" r="1.5" />
					<circle cx="10.5" cy="3.5" r="1.5" />
					<circle cx="5.5" cy="8" r="1.5" />
					<circle cx="10.5" cy="8" r="1.5" />
					<circle cx="5.5" cy="12.5" r="1.5" />
					<circle cx="10.5" cy="12.5" r="1.5" />
				</svg>
			</button>

			{dropPosition ? (
				<div data-testid="block-drop-indicator" className={`pointer-events-none absolute z-[var(--osio-z-raised)] rounded-full bg-[var(--osio-accent)] ${getDropIndicatorClassName(dropPosition)}`} />
			) : null}

			{children}
		</article>
	);
};

interface EditableBlockProps {
	pageId: string;
	block: Block;
	parentBlockId?: string | null;
	wideBlock?: boolean;
	numberedIndex: number;
	numberedDepth: number;
	bulletDepth: number;
	isHighlighted: boolean;
	onChange: (blockId: string, text: string) => void;
	onKeyDown: (e: React.KeyboardEvent, blockId: string, parentBlockId?: string | null) => void;
	onPaste: (e: React.ClipboardEvent, blockId: string) => void;
	onDeleteBlock: (blockId: string) => void;
	onUpdateBlock: (blockId: string, updates: Partial<Block>) => void;
	registerRef: (blockId: string, el: HTMLElement | null) => void;
	focusBlock: (blockId: string, cursorEnd?: boolean) => void;
	onBeforeStructuralEdit: () => void;
	onRequestSlashMenu: (blockId: string, position: { x: number; y: number; top: number }) => void;
	moveBlock: (pageId: string, blockId: string, targetIndex: number, parentBlockId?: string | null) => void;
	moveBlockAcrossTree: (pageId: string, blockId: string, targetParentBlockId: string | null, targetIndex: number) => void;
	updateContent: (blocks: Block[]) => void;
	source: EditorSurfaceSource;
	sourceKey: string;
	rootBlocks: Block[];
	draggedBlockId: string | null;
	setDraggedBlockId: (id: string | null) => void;
	selectedBlockIds: Set<string>;
	onContextMenu: (e: React.MouseEvent, blockId: string) => void;
	renderBlockEditor: (props: SurfaceBlockEditorProps) => React.ReactNode;
}

/** Keys the block wrapper forwards for VOID blocks (divider, media, …) whose
 * focus fallback is the wrapper itself — without this, arrow navigation dies
 * on them (invisible caret, arrows scroll the page instead of moving on). */
const VOID_NAV_KEYS = new Set([
	"ArrowUp",
	"ArrowDown",
	"ArrowLeft",
	"ArrowRight",
	"Backspace",
	"Delete",
	"Enter",
	"Escape",
]);

const EditableBlockBase: React.FC<EditableBlockProps> = ({
	pageId,
	block,
	parentBlockId = null,
	wideBlock = false,
	numberedIndex,
	numberedDepth,
	bulletDepth,
	isHighlighted,
	onChange,
	onKeyDown,
	onPaste,
	onDeleteBlock,
	onUpdateBlock,
	registerRef,
	focusBlock,
	onBeforeStructuralEdit,
	onRequestSlashMenu,
	moveBlock,
	moveBlockAcrossTree,
	updateContent,
	source,
	sourceKey,
	rootBlocks,
	draggedBlockId,
	setDraggedBlockId,
	selectedBlockIds,
	onContextMenu,
	renderBlockEditor,
}) => {
	const draftContent = useBlockDraftContent(sourceKey, block.id, block.content);
	const editorBlock = useMemo(
		() => draftContent === block.content ? block : { ...block, content: draftContent },
		[block, draftContent],
	);
	const handleChange = useCallback((text: string) => onChange(block.id, text), [block.id, onChange]);
	const handleKey = useCallback((e: React.KeyboardEvent) => onKeyDown(e, block.id, parentBlockId), [block.id, onKeyDown, parentBlockId]);
	// Void blocks (divider, media, …) focus the wrapper itself (blockDomFocus
	// fallback). Keys from inner editors bubble through with a different
	// target and are already handled — forward only the wrapper's own keys so
	// the caret keeps travelling instead of dying on the block.
	const handleVoidNavKey = useCallback((e: React.KeyboardEvent) => {
		if (e.target !== e.currentTarget || e.defaultPrevented) return;
		if (!VOID_NAV_KEYS.has(e.key)) return;
		handleKey(e);
	}, [handleKey]);
	const handlePaste = useCallback((e: React.ClipboardEvent) => onPaste(e, block.id), [block.id, onPaste]);
	const blockElementRef = useRef<HTMLDivElement | null>(null);
	const refCb = useCallback((el: HTMLDivElement | null) => {
		blockElementRef.current = el;
		registerRef(block.id, el);
	}, [block.id, registerRef]);

	useEffect(() => {
		const element = blockElementRef.current;
		if (!element) return;

		const handleFocusOut = (event: FocusEvent) => {
			const nextTarget = event.relatedTarget as Node | null;
			if (nextTarget && element.contains(nextTarget)) return;
			commitBlockDraft(sourceKey, block.id, "blur");
		};

		element.addEventListener("focusout", handleFocusOut);
		return () => element.removeEventListener("focusout", handleFocusOut);
	}, [block.id, sourceKey]);

	useEffect(() => () => {
		commitBlockDraft(sourceKey, block.id, "unmount");
	}, [block.id, sourceKey]);

	const layoutModes = useLayoutModes();
	const childDepth = childNumberedDepth(block, numberedDepth);
	const renderChildren = useCallback(() => {
		if (!block.children?.length) return null;

		if (block.type === "column_list") {
			const columns = flattenColumns(block.children, layoutModes);
			return (
				<div className="osio-columns">
					<div className="osio-columns-row flex items-start gap-0 rounded-md" {...styleAttributes({ style: block.style }, layoutModes)}>
						{columns.map((column, index) => (
							<React.Fragment key={column.id}>
								{/* Per-COLUMN surface style: each column carries its own colors,
								    independent of its siblings and of the list. */}
								<div
									data-column-id={column.id}
									className="min-w-0 rounded-md px-1"
									style={{
										flexGrow: normalizeColumnRatio(column, columns.length),
										flexBasis: 0,
										...getBlockSurfaceStyle(column),
									}}
									{...styleAttributes(column, layoutModes)}
								>
									<BlockTree
										blocks={column.children ?? EMPTY_BLOCKS}
										pageId={pageId}
										parentBlockType="column"
										parentBlockId={column.id}
										numberedDepth={numberedDepth}
										bulletDepth={bulletDepth}
										highlightedRootBlockId={isHighlighted ? block.id : null}
										selectedBlockIds={selectedBlockIds}
										isHighlightedBranch={isHighlighted}
										moveBlock={moveBlock}
										moveBlockAcrossTree={moveBlockAcrossTree}
										updateContent={updateContent}
										source={source}
										sourceKey={sourceKey}
										rootBlocks={rootBlocks}
										draggedBlockId={draggedBlockId}
										setDraggedBlockId={setDraggedBlockId}
										onChange={onChange}
										onKeyDown={onKeyDown}
										onPaste={onPaste}
										onDeleteBlock={onDeleteBlock}
										onUpdateBlock={onUpdateBlock}
										registerRef={registerRef}
										focusBlock={focusBlock}
										onBeforeStructuralEdit={onBeforeStructuralEdit}
										onContextMenu={onContextMenu}
										onRequestSlashMenu={onRequestSlashMenu}
										renderBlockEditor={renderBlockEditor}
									/>
									<ColumnAppendZone
										column={column}
										rootBlocks={rootBlocks}
										updateContent={updateContent}
										focusBlock={focusBlock}
									/>
								</div>
								{index < columns.length - 1 ? (
									<ColumnResizeHandle
										rootBlocks={rootBlocks}
										updateContent={updateContent}
										columnListId={block.id}
										leftColumn={column}
										rightColumn={columns[index + 1]}
										columnCount={columns.length}
										sourceKey={sourceKey}
									/>
								) : null}
							</React.Fragment>
						))}
					</div>
				</div>
			);
		}

		return (
			<BlockTree
				blocks={block.children}
				pageId={pageId}
				parentBlockType={block.type}
				parentBlockId={block.id}
				numberedDepth={childDepth}
				bulletDepth={block.type === "bulleted_list" ? bulletDepth + 1 : bulletDepth}
				highlightedRootBlockId={isHighlighted ? block.id : null}
				selectedBlockIds={selectedBlockIds}
				isHighlightedBranch={isHighlighted}
				moveBlock={moveBlock}
				moveBlockAcrossTree={moveBlockAcrossTree}
				updateContent={updateContent}
				source={source}
				sourceKey={sourceKey}
				rootBlocks={rootBlocks}
				draggedBlockId={draggedBlockId}
				setDraggedBlockId={setDraggedBlockId}
				onChange={onChange}
				onKeyDown={onKeyDown}
				onPaste={onPaste}
				onDeleteBlock={onDeleteBlock}
				onUpdateBlock={onUpdateBlock}
				registerRef={registerRef}
				focusBlock={focusBlock}
					onBeforeStructuralEdit={onBeforeStructuralEdit}
				onContextMenu={onContextMenu}
				onRequestSlashMenu={onRequestSlashMenu}
				renderBlockEditor={renderBlockEditor}
			/>
		);
	}, [block.children, block.id, block.style, block.type, bulletDepth, childDepth, draggedBlockId, focusBlock, isHighlighted, layoutModes, moveBlock, moveBlockAcrossTree, numberedDepth, onBeforeStructuralEdit, onChange, onContextMenu, onDeleteBlock, onKeyDown, onPaste, onRequestSlashMenu, onUpdateBlock, pageId, registerRef, renderBlockEditor, rootBlocks, selectedBlockIds, setDraggedBlockId, source, sourceKey, updateContent]);

	return (
		<div data-block-id={block.id} data-block-type={block.type} data-page-id={pageId} ref={refCb} onKeyDown={handleVoidNavKey} className={`${getBlockSurfaceClass(block) || "-mx-1 rounded-md px-1"} focus:outline-none focus:ring-1 focus:ring-[var(--osio-accent)]`} style={getBlockSurfaceStyle(block)} {...wrapperStyleAttributes(block, layoutModes)}>
			{renderBlockEditor({
				pageId,
				block: editorBlock,
				numberedIndex,
				numberedDepth,
				bulletDepth,
				wideBlock,
				isSelected: selectedBlockIds.has(block.id),
				onChange: handleChange,
				onKeyDown: handleKey,
				onPaste: handlePaste,
				onDeleteCodeBlock: () => onDeleteBlock(block.id),
				onUpdateBlock,
				onBeforeStructuralEdit,
				focusBlock,
				onRequestSlashMenu: (position) => onRequestSlashMenu(block.id, position),
				renderChildren,
			})}
		</div>
	);
};

// Shallow-equal EXCEPT the drag-only fallback props `rootBlocks` and `source`:
// both rebuild by value on every keystroke / 250ms persistence commit, yet neither
// drives THIS block's render — content comes from block.content, and drag / column-
// resize handlers pull the freshest tree from surfaceRegistry.getContent(). Ignoring
// their identity (together with the useEvent-stabilized callback props) lets an
// unchanged sibling keep its memo across a keystroke, so typing no longer re-renders
// every visible block on a heavy page. All other props (incl. block identity, which
// updateBlockInTree preserves for unchanged blocks) are compared normally, so
// behavior is unchanged.
const IGNORED_MEMO_KEYS = new Set<keyof EditableBlockProps>(["rootBlocks", "source"]);
function editableBlockPropsEqual(
	prev: Readonly<EditableBlockProps>,
	next: Readonly<EditableBlockProps>,
): boolean {
	const prevKeys = Object.keys(prev) as (keyof EditableBlockProps)[];
	const nextKeys = Object.keys(next) as (keyof EditableBlockProps)[];
	if (prevKeys.length !== nextKeys.length) return false;
	for (const key of nextKeys) {
		if (IGNORED_MEMO_KEYS.has(key)) continue;
		if (prev[key] !== next[key]) return false;
	}
	return true;
}

const EditableBlock = React.memo(EditableBlockBase, editableBlockPropsEqual);

interface ColumnResizeHandleProps {
	rootBlocks: Block[];
	updateContent: (blocks: Block[]) => void;
	columnListId: string;
	leftColumn: Block;
	rightColumn: Block;
	columnCount: number;
	sourceKey: string;
}

const ColumnResizeHandle: React.FC<ColumnResizeHandleProps> = ({
	rootBlocks,
	updateContent,
	columnListId,
	leftColumn,
	rightColumn,
	columnCount,
	sourceKey,
}) => {
	const handlePointerDown = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
		event.preventDefault();
		event.stopPropagation();

		const handleEl = event.currentTarget;
		// The two columns flanking this handle in the flex row — driven DIRECTLY on
		// the DOM during the drag so NOT ONE React render fires per pointermove (the
		// old per-move updateContent rebuilt the whole block tree ~90×/s → jank/flicker).
		const leftEl = handleEl.previousElementSibling as HTMLElement | null;
		const rightEl = handleEl.nextElementSibling as HTMLElement | null;
		const totalWidth = Math.max(handleEl.parentElement?.getBoundingClientRect().width ?? 1, 1);
		const startX = event.clientX;
		const startLeft = normalizeColumnRatio(leftColumn, columnCount);
		const pairTotal = startLeft + normalizeColumnRatio(rightColumn, columnCount);
		const minRatio = Math.min(0.24, pairTotal / 2 - 0.02);

		let latestLeft = startLeft;
		let frame = 0;

		const paint = () => {
			frame = 0;
			if (leftEl) leftEl.style.flexGrow = String(latestLeft);
			if (rightEl) rightEl.style.flexGrow = String(pairTotal - latestLeft);
		};

		const handlePointerMove = (moveEvent: PointerEvent) => {
			const deltaRatio = (moveEvent.clientX - startX) / totalWidth;
			latestLeft = Math.min(pairTotal - minRatio, Math.max(minRatio, startLeft + deltaRatio));
			if (!frame) frame = requestAnimationFrame(paint);
		};

		const handlePointerUp = () => {
			globalThis.removeEventListener("pointermove", handlePointerMove);
			if (frame) cancelAnimationFrame(frame);
			document.body.style.cursor = "";
			document.body.style.userSelect = "";
			// Persist the final ratios ONCE, against the FRESHEST tree. The memoized
			// shell freezes its `rootBlocks` prop (drag-only, ignored by the comparator),
			// so that stale snapshot may not even contain this column_list → the ratio
			// update no-ops and the width snaps back. surfaceRegistry is the live tree.
			const freshRoot = surfaceRegistry.get(sourceKey)?.getContent() ?? rootBlocks;
			updateContent(updateColumnRatiosInTree(freshRoot, columnListId, leftColumn.id, rightColumn.id, latestLeft, pairTotal - latestLeft));
		};

		document.body.style.cursor = "col-resize";
		document.body.style.userSelect = "none";
		globalThis.addEventListener("pointermove", handlePointerMove);
		globalThis.addEventListener("pointerup", handlePointerUp, { once: true });
	}, [columnCount, columnListId, leftColumn, rightColumn, rootBlocks, sourceKey, updateContent]);

	return (
		<div
			role="separator"
			aria-orientation="vertical"
			title="Drag to resize columns"
			data-column-resize-handle
			className="group/resize flex w-6 shrink-0 self-stretch cursor-col-resize touch-none items-stretch justify-center"
			onPointerDown={handlePointerDown}
		>
			<div className="w-px rounded-full bg-transparent transition-colors group-hover/resize:bg-[var(--osio-accent)]" />
		</div>
	);
};

/** Every block this surface renders, editable or locked, belongs to a page the viewer
 *  opened on purpose, so embeds play. Hover previews and other `static` surfaces never
 *  mount this component. */
export const BlockEditorSurface: React.FC<BlockEditorSurfaceProps> = (props) => (
	<EditorSurfaceIdContext.Provider value={useId()}>
		<RenderModeProvider mode="live">
			<ReadOnlyEmbedModeContext.Provider value="live">
				<AppWidgetPageContext.Provider value={props.pageId}>
					<VisibilityScopeProvider pageId={props.pageId}>
						<BlockEditorSurfaceBody {...props} />
					</VisibilityScopeProvider>
				</AppWidgetPageContext.Provider>
			</ReadOnlyEmbedModeContext.Provider>
		</RenderModeProvider>
	</EditorSurfaceIdContext.Provider>
);
