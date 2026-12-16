/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   BlockEditor.tsx                                    :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/04/05 12:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/09/28 19:25:00 by serjimen         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import React, {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Check, ChevronDown, Code, Copy, Eye, Hash, Moon, Sun } from "lucide-react";
import { EquationView } from "@/shared/ui";

import { EditableContent } from "@/components/blocks/EditableContent";
import { isAiConfigured } from "@/features/ai/api/aiClient";
import { useInlineAiStore } from "@/features/ai/model/inlineAiStore";
import { PlaceholderBlock } from "./PlaceholderBlock";
import {
  getBlockPlaceholder,
  calloutAccent,
  calloutDisplayIcon,
  calloutSurface,
  resolveCalloutType,
  WHITEBOARD_BLOCK_DEFAULT_HEIGHT,
  WHITEBOARD_MIN_HEIGHT,
  BLOCK_MIN_WIDTH,
  blockSizeUpdate,
  type Block,
} from "@/entities/block";

import { usePageStore } from "@/store/usePageStore";
import { MermaidDiagram, CodeSyntaxHighlight, IconValueView } from "@/shared/ui";
import { useBaseTheme } from "@/shared/config/useBaseTheme";
import { getBulletMarker } from "@/entities/block/model/listMarkers";
import { numberedMarker } from "@/entities/block/model/listStyle";
import { MediaBlockEditor } from "./MediaBlockEditor";
import { TodoBlockEditor } from "./TodoBlockEditor";
import { ToggleBlockEditor } from "./ToggleBlockEditor";
import { BlockCollapseToggle } from "./BlockCollapseToggle";
import { CalloutTypePicker } from "./CalloutTypePicker";
import { BlockListCollapse } from "./BlockListCollapse";
import { isSqlRunEnabled } from "@/shared/config/featureFlags";
import { SqlRunButton } from "@/features/sql-runner/ui/SqlRunButton";
import { CodeGutter } from "@/entities/block/ui/CodeGutter";
import { getToggleHeadingClass } from "@/entities/block/model/toggleHeading";
import { getBlockSurfaceStyle, getBlockTextStyle } from "../model/blockColors";
import { GraphViewBlock } from "@/widgets/graph-studio-view/GraphViewBlock";
import type { SurfaceBlockEditorProps } from "./BlockEditorSurface";
import { BoundFieldEditor } from "@/features/profile-binding/ui/BoundFieldEditor";
import { isReadmePage } from "@/features/profile-binding/model/readmePage";
import { useAccountProfileStore } from "@/store/settings/useAccountProfileStore";
import { ButtonBlockEditor } from "@/features/button-program/ui/ButtonSettingsPopover";
import { LegacyDrawNotice } from "@/features/whiteboard/ui/LegacyDrawNotice";
import { LayoutBlockEditor } from "./canvas";
import { TableBlockEditor } from "./table/TableBlockEditor";
import { ResizableWideBlock } from "./ResizableWideBlock";
import { VisibleWhenGate } from "@/entities/block/ui/VisibleWhenGate";
import { DeferredMount } from "@/entities/block/ui/DeferredMount";
import { BlockResizeFrame } from "@/shared/ui/molecules/BlockResizeFrame";

// The same build-time switch the slash menu and the chat port read. Hoisted so
// a paragraph render never re-reads the env / rebuilds the base URL.
const AI_CONFIGURED = isAiConfigured();

// embed/bookmark are void blocks (their content is a URL, not text), so they never reach
// EditableContent. Lazy, like the whiteboard: the frame and card code stays off the warm chunk.
const LinkBlockEditor = lazy(() =>
  import("./LinkBlockEditor").then((m) => ({ default: m.LinkBlockEditor })),
);

// The inline whiteboard (iframe of the hydrawn board) — lazy, same boundary.
const WhiteboardBlock = lazy(() =>
  import("@/features/whiteboard/ui/WhiteboardBlock").then((m) => ({ default: m.WhiteboardBlock })),
);

// The Home "view launcher" (home_views block) — lazy, same boundary discipline.
const HomeViewsBlock = lazy(() =>
  import("@/widgets/database-view/ui/HomeViewsBlock").then((m) => ({ default: m.HomeViewsBlock })),
);

// The diagram block: a stored SPEC drawn live through the locked renderer —
// lazy, same boundary (the mermaid renderer is a heavy chunk of its own).
const DiagramBlock = lazy(() =>
  import("@/features/diagram/ui/DiagramBlock").then((m) => ({ default: m.DiagramBlock })),
);

// Database blocks are rare in an edited document. Lazy-boundary them (same
// discipline as ReadOnlyBlock) so the editor chunk does NOT statically pull the
// database stack + its ~458KB seed JSON onto the warm path.
const DatabaseBlock = lazy(() =>
  import("@/widgets/database-view/ui/DatabaseBlock").then((m) => ({ default: m.DatabaseBlock })),
);

const LANGUAGES = [
  "plaintext", "mermaid",
  "javascript", "typescript", "python", "java", "c", "cpp", "csharp", "go",
  "rust", "ruby", "php", "swift", "kotlin", "scala", "dart", "lua", "perl",
  "r", "julia", "haskell", "elixir", "erlang", "clojure", "scheme", "lisp",
  "ocaml", "fsharp", "bash", "powershell", "dos", "sql", "graphql", "yaml",
  "json", "html", "xml", "css", "scss", "less", "markdown", "dockerfile",
  "makefile", "toml", "nginx", "apache", "diff", "http", "protobuf", "groovy",
  "objectivec", "matlab", "vbnet",
];

const RENDERABLE_LANGUAGES = new Set(["mermaid"]);


const CODE_LINE_HEIGHT = 24;
// Three lines and the padding: the smallest code body that still reads as one.
const CODE_MIN_HEIGHT = 3 * CODE_LINE_HEIGHT + CODE_LINE_HEIGHT;


interface BlockEditorProps {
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

const BlockEditorImpl: React.FC<BlockEditorProps> = ({
  pageId,
  block,
  numberedIndex,
  numberedDepth,
  bulletDepth,
  isSelected = false,
  wideBlock = false,
  onChange,
  onKeyDown,
  onPaste,
  onDeleteCodeBlock,
  onUpdateBlock,
  onBeforeStructuralEdit,
  focusBlock,
  onRequestSlashMenu,
  renderChildren,
}) => {
  const updateBlock = usePageStore((s) => s.updateBlock);
  const [showLangPicker, setShowLangPicker] = useState(false);
  const baseTheme = useBaseTheme();
  const [langQuery, setLangQuery] = useState("");
  const [showCalloutIconPicker, setShowCalloutIconPicker] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [isEquationEditing, setIsEquationEditing] = useState(false);
  const equationTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const langPickerRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const codeHighlightRef = useRef<HTMLDivElement | null>(null);
  const codeGutterRef = useRef<HTMLDivElement | null>(null);
  const editableStyle = useMemo(
    () => getBlockTextStyle(block),
    [block],
  );
  const surfaceStyle = useMemo(
    () => getBlockSurfaceStyle(block),
    [block],
  );
  const codeView = (block.codeView ?? "preview") as "preview" | "source";
  const isRenderable = RENDERABLE_LANGUAGES.has(block.language ?? "");
  const codeCaretColor = "var(--osio-code-caret)";
  const codeShowLineNumbers = Boolean(block.lineNumbers);
  const codeLineCount = Math.max(1, (block.content || "").split("\n").length);
  const codeLnDigits = String(codeLineCount).length;
  // Gutter column width and the matching left offset for the code + textarea so
  // their text starts just past the gutter (ch units keep both perfectly aligned).
  const codeGutterWidth = `calc(${codeLnDigits}ch + 2.5rem)`;
  const codeTextLeft = codeShowLineNumbers ? `calc(${codeLnDigits}ch + 3.25rem)` : "1rem";
  // A px height from the resize frame wins; a page saved before it keeps its height in lines.
  const codeHeightPx = block.blockHeight
    ?? (block.heightLines ? block.heightLines * CODE_LINE_HEIGHT + CODE_LINE_HEIGHT : undefined);
  const renderSurfaceBlockEditor = useCallback((props: SurfaceBlockEditorProps) => <BlockEditor {...props} />, []);

  const commitBlockUpdate = useCallback(
    (blockId: string, updates: Partial<Block>) => {
      if (onUpdateBlock) {
        onUpdateBlock(blockId, updates);
        return;
      }

      updateBlock(pageId, blockId, updates);
    },
    [onUpdateBlock, pageId, updateBlock],
  );

  const handleLangSelect = useCallback(
    (language: string) => {
      commitBlockUpdate(block.id, { language });
      setShowLangPicker(false);
      setLangQuery("");
    },
    [commitBlockUpdate, block.id],
  );

  // "Turn into" from the selection toolbar — content is markdown, so a type swap
  // is enough (the block re-renders in the new shape). Menu options are validated.
  const handleTurnInto = useCallback(
    (type: string) => {
      commitBlockUpdate(block.id, { type: type as Block["type"] });
    },
    [commitBlockUpdate, block.id],
  );

  // "Ask AI" from the selection toolbar: the panel opens under the block with
  // the SELECTION as its input. A skill runs immediately, exactly like the
  // matching slash command; "Edit with AI" only opens the panel.
  const handleAskAI = useCallback(
    (selectionText: string, command?: string, instruction?: string) => {
      const store = useInlineAiStore.getState();
      store.open({ pageId, blockId: block.id, selectionText }, command);
      if (!command) return;
      if (command === "ask" && !instruction) return;
      void store.run(command, instruction);
    },
    [block.id, pageId],
  );

  useEffect(() => {
    const ta = textareaRef.current;
    const hl = codeHighlightRef.current;
    if (!ta || !hl) return;
    const sync = () => {
      // hl (codeHighlightRef) carries `overflow-auto` and is the real scroll
      // container in both axes — the inner <code> has no overflow of its own
      // (no hljs theme CSS is loaded, only the language grammars), so setting
      // scrollLeft there was a no-op. Target hl on both axes, like scrollTop.
      hl.scrollLeft = ta.scrollLeft;
      hl.scrollTop = ta.scrollTop;
      // Keep the (pinned) line-number gutter aligned with vertical scroll.
      const gutter = codeGutterRef.current;
      if (gutter) gutter.style.transform = `translateY(${-ta.scrollTop}px)`;
    };
    ta.addEventListener("scroll", sync, { passive: true });
    return () => ta.removeEventListener("scroll", sync);
  // The height: re-register after a committed resize so the listener is
  // guaranteed present when hl first becomes scrollable, regardless of what
  // mount/unmount sequences occurred before the drag completed.
  }, [codeView, codeHeightPx, block.lineNumbers]);

  const handleCodeTextareaKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === "Tab") {
        e.preventDefault();
        const ta = e.currentTarget;
        const { selectionStart, selectionEnd, value } = ta;
        const indent = "    ";
        const next =
          value.slice(0, selectionStart) + indent + value.slice(selectionEnd);
        onChange(next);
        requestAnimationFrame(() => {
          ta.selectionStart = ta.selectionEnd = selectionStart + indent.length;
        });
        return;
      }

      if (e.key === "Enter") {
        e.preventDefault();
        const ta = e.currentTarget;
        const { selectionStart, selectionEnd, value } = ta;
        const next =
          value.slice(0, selectionStart) + "\n" + value.slice(selectionEnd);
        onChange(next);
        requestAnimationFrame(() => {
          ta.selectionStart = ta.selectionEnd = selectionStart + 1;
        });
        return;
      }

      onKeyDown(e);
    },
    [onChange, onKeyDown],
  );

  const openEquationEditor = useCallback(() => {
    setIsEquationEditing(true);
    requestAnimationFrame(() => equationTextareaRef.current?.focus());
  }, []);

  const handleCopyCode = useCallback(() => {
    navigator.clipboard.writeText(block.content).then(() => {
      setCopiedCode(true);
      globalThis.setTimeout(() => setCopiedCode(false), 1200);
    }).catch(() => undefined);
  }, [block.content]);

  useEffect(() => {
    if (!showLangPicker) return;

    const handleOutside = (e: MouseEvent) => {
      if (
        langPickerRef.current &&
        e.target instanceof Node &&
        !langPickerRef.current.contains(e.target)
      ) {
        setShowLangPicker(false);
      }
    };

    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [showLangPicker]);

  const codeBlockHeader = useMemo(
    () => (
      <div className="osio-code-header flex flex-wrap items-center gap-x-1 gap-y-1 rounded-t-[var(--osio-radius-lg)] pt-1.5">
        <div className="flex min-w-0 items-center gap-2">
          <div ref={langPickerRef} className="relative min-w-0">
            <button
              type="button"
              onClick={() => setShowLangPicker((v) => !v)}
              aria-haspopup="listbox"
              aria-expanded={showLangPicker}
              title="Change language"
              className="inline-flex h-7 max-w-full items-center gap-1 rounded-md px-1 font-mono text-xs text-[var(--osio-code-fg-muted)] transition-[background-color,color,transform] hover:text-[var(--osio-code-fg)] duration-(--osio-dur-fast) hover:bg-[var(--osio-code-btn-hover)] active:scale-95"
            >
              <span className="min-w-0 truncate">{block.language || "plaintext"}</span>
              <ChevronDown size={11} aria-hidden className="osio-code-tiny-hide shrink-0 text-[var(--osio-code-fg-muted)]" />
            </button>
            {showLangPicker && (
              <div className="absolute top-full left-0 mt-1.5 w-48 overflow-hidden rounded-lg border border-[var(--osio-code-border)] bg-[var(--osio-code-bg)] shadow-osio-e4 z-[var(--osio-z-popover)] osio-code-card">
                <input
                  autoFocus
                  value={langQuery}
                  onChange={(e) => setLangQuery(e.target.value)}
                  placeholder="Search language…"
                  aria-label="Search code language"
                  name="code-language-search"
                  autoComplete="off"
                  className="w-full border-b border-[var(--osio-code-border)] bg-transparent px-3 py-2 font-mono text-xs text-[var(--osio-code-fg)] outline-none placeholder:text-[var(--osio-code-fg-muted)]"
                />
                <div className="max-h-48 overflow-y-auto py-1">
                  {LANGUAGES.filter((language) => language.includes(langQuery.trim().toLowerCase())).map((language) => (
                    <button
                      key={language}
                      type="button"
                      onClick={() => handleLangSelect(language)}
                      className={[
                        "flex w-full items-center justify-between px-3 py-1.5 text-left font-mono text-xs transition-colors hover:bg-[var(--osio-code-btn-hover)]",
                        language === (block.language || "plaintext")
                          ? "text-[var(--osio-code-fg)]"
                          : "text-[var(--osio-code-fg-muted)]",
                      ].join(" ")}
                    >
                      {language}
                      {language === (block.language || "plaintext") && <Check size={12} className="text-[var(--osio-success)]" />}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
        <input
          value={block.fileName ?? ""}
          onChange={(event) => commitBlockUpdate(block.id, { fileName: event.target.value })}
          placeholder="Untitled"
          aria-label="Code file name"
          name="code-file-name"
          autoComplete="off"
          spellCheck={false}
          className={`min-w-0 basis-16 flex-1 bg-transparent font-mono text-2xs text-[var(--osio-code-fg-muted)] outline-none placeholder:text-[var(--osio-code-fg-muted)] ${block.fileName ? "" : "osio-code-quiet"}`}
        />
        <div className="osio-code-quiet flex min-w-0 items-center gap-0.5">
          <button
            type="button"
            title="Toggle line numbers"
            aria-pressed={codeShowLineNumbers}
            className={[
              "osio-code-secondary inline-flex h-7 w-7 items-center justify-center rounded-md transition-colors hover:bg-[var(--osio-code-btn-hover)]",
              codeShowLineNumbers
                ? "bg-[var(--osio-code-btn-active)] text-[var(--osio-code-fg)]"
                : "text-[var(--osio-code-fg-muted)] hover:text-[var(--osio-code-fg)]",
            ].join(" ")}
            onClick={() => commitBlockUpdate(block.id, { lineNumbers: !codeShowLineNumbers })}
          >
            <Hash size={12} />
          </button>
          <button
            type="button"
            title={block.codeTheme === "light" ? "Switch to dark" : "Switch to light"}
            className="osio-code-secondary inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--osio-code-fg-muted)] transition-colors hover:bg-[var(--osio-code-btn-hover)] hover:text-[var(--osio-code-fg)]"
            onClick={() => commitBlockUpdate(block.id, { codeTheme: block.codeTheme === "light" ? "dark" : "light" })}
          >
            {block.codeTheme === "light" ? <Moon size={12} /> : <Sun size={12} />}
          </button>
          {isRenderable && (
            <button
              type="button"
              title={codeView === "preview" ? "Show source" : "Show preview"}
              className="inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-2xs font-medium text-[var(--osio-code-fg-muted)] transition-colors hover:bg-[var(--osio-code-btn-hover)] hover:text-[var(--osio-code-fg)]"
              onClick={() =>
                commitBlockUpdate(block.id, {
                  codeView: codeView === "preview" ? "source" : "preview",
                })
              }
            >
              {codeView === "preview" ? <><Code size={12} /> Source</> : <><Eye size={12} /> Preview</>}
            </button>
          )}
          <button
            type="button"
            title="Copy code"
            className={[
              "inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-2xs font-medium transition-[color,background-color,transform] duration-(--osio-dur-fast) hover:bg-[var(--osio-code-btn-hover)] active:scale-95",
              copiedCode ? "text-[var(--osio-success)]" : "text-[var(--osio-code-fg-muted)] hover:text-[var(--osio-code-fg)]",
            ].join(" ")}
            onClick={handleCopyCode}
          >
            {copiedCode ? <><Check size={12} /><span className="osio-code-secondary">Copied</span></> : <><Copy size={12} /><span className="osio-code-secondary">Copy</span></>}
          </button>
        </div>
      </div>
    ),
    [block.language, block.id, block.fileName, block.codeTheme, codeShowLineNumbers, showLangPicker, langQuery, isRenderable, codeView, copiedCode, handleLangSelect, commitBlockUpdate, handleCopyCode, langPickerRef],
  );

  // Only the owner's README binds to the profile; marketplace and profession templates bind
  // `$record` to other records (app title, `custom:*`) and keep their plain editor.
  const isProfileBound = useAccountProfileStore((s) => Boolean(block.recordRef && block.fieldBind) && isReadmePage(pageId, s.profile));
  if (isProfileBound) return <BoundFieldEditor block={block} onUpdateBlock={(updates) => commitBlockUpdate(block.id, updates)} onKeyDown={onKeyDown} />;

  const listMarker = (marker: React.ReactNode) =>
    block.children?.length ? (
      <BlockListCollapse
        collapsed={block.collapsed}
        onToggle={() => commitBlockUpdate(block.id, { collapsed: !block.collapsed })}
        marker={marker}
      />
    ) : (
      marker
    );

  switch (block.type) {
    case "heading_1":
      return (
        <EditableContent
          content={block.content}
          className="osio-h1 text-[var(--osio-fg-default)]"
          style={editableStyle}
          placeholder={getBlockPlaceholder(block, "Heading 1")}
          onChange={onChange}
          onKeyDown={onKeyDown}
          onPaste={onPaste}
          onRequestSlashMenu={onRequestSlashMenu}
          pageId={pageId}
          blockType={block.type}
          onTurnInto={handleTurnInto}
          onAskAI={handleAskAI}
          blockId={block.id}
        />
      );
    case "heading_2":
      return (
        <EditableContent
          content={block.content}
          className="osio-h2 text-[var(--osio-fg-default)]"
          style={editableStyle}
          placeholder={getBlockPlaceholder(block, "Heading 2")}
          onChange={onChange}
          onKeyDown={onKeyDown}
          onPaste={onPaste}
          onRequestSlashMenu={onRequestSlashMenu}
          pageId={pageId}
          blockType={block.type}
          onTurnInto={handleTurnInto}
          onAskAI={handleAskAI}
          blockId={block.id}
        />
      );
    case "heading_3":
      return (
        <EditableContent
          content={block.content}
          className="osio-h3 text-[var(--osio-fg-default)]"
          style={editableStyle}
          placeholder={getBlockPlaceholder(block, "Heading 3")}
          onChange={onChange}
          onKeyDown={onKeyDown}
          onPaste={onPaste}
          onRequestSlashMenu={onRequestSlashMenu}
          pageId={pageId}
          blockType={block.type}
          onTurnInto={handleTurnInto}
          onAskAI={handleAskAI}
          blockId={block.id}
        />
      );

    case "heading_4":
      return (
        <EditableContent
          content={block.content}
          className="osio-h4 text-[var(--osio-fg-default)]"
          style={editableStyle}
          placeholder={getBlockPlaceholder(block, "Heading 4")}
          onChange={onChange}
          onKeyDown={onKeyDown}
          onPaste={onPaste}
          onRequestSlashMenu={onRequestSlashMenu}
          pageId={pageId}
          blockType={block.type}
          onTurnInto={handleTurnInto}
          onAskAI={handleAskAI}
          blockId={block.id}
        />
      );

    case "heading_5":
      return (
        <EditableContent
          content={block.content}
          className="text-sm font-semibold text-[var(--osio-fg-default)] leading-snug"
          style={editableStyle}
          placeholder={getBlockPlaceholder(block, "Heading 5")}
          onChange={onChange}
          onKeyDown={onKeyDown}
          onPaste={onPaste}
          onRequestSlashMenu={onRequestSlashMenu}
          pageId={pageId}
          blockType={block.type}
          onTurnInto={handleTurnInto}
          onAskAI={handleAskAI}
          blockId={block.id}
        />
      );

    case "heading_6":
      return (
        <EditableContent
          content={block.content}
          className="text-xs font-semibold text-[var(--osio-fg-muted)] leading-snug tracking-wide"
          style={editableStyle}
          placeholder={getBlockPlaceholder(block, "Heading 6")}
          onChange={onChange}
          onKeyDown={onKeyDown}
          onPaste={onPaste}
          onRequestSlashMenu={onRequestSlashMenu}
          pageId={pageId}
          blockType={block.type}
          onTurnInto={handleTurnInto}
          onAskAI={handleAskAI}
          blockId={block.id}
        />
      );

    case "paragraph":
      return (
        <EditableContent
          content={block.content}
          className="text-sm text-[var(--osio-fg-default)] leading-relaxed py-0.5 min-h-[1.5em]"
          style={editableStyle}
          placeholder={getBlockPlaceholder(
            block,
            AI_CONFIGURED
              ? "Press 'space' for AI or '/' for commands…"
              : "Type '/' for commands…",
          )}
          onChange={onChange}
          onKeyDown={onKeyDown}
          onPaste={onPaste}
          onRequestSlashMenu={onRequestSlashMenu}
          pageId={pageId}
          blockType={block.type}
          onTurnInto={handleTurnInto}
          onAskAI={handleAskAI}
          blockId={block.id}
        />
      );

    case "placeholder":
      return (
        <PlaceholderBlock
          block={block}
          pageId={pageId}
          style={editableStyle}
          onChange={onChange}
          onKeyDown={onKeyDown}
          onPaste={onPaste}
          onRequestSlashMenu={onRequestSlashMenu}
          onUpdatePlaceholderText={(text) => commitBlockUpdate(block.id, { placeholderText: text })}
        />
      );

    case "bulleted_list": {
      const bulletStyle = getBulletMarker(bulletDepth);
      return (
        <div className="group relative flex items-start gap-2">
          {listMarker(
            <span data-list-marker="" className="text-sm leading-relaxed py-0.5 select-none shrink-0 w-6 text-center">
              {bulletStyle === "disc" && (
                <span className="inline-block w-1.5 h-1.5 rounded-full bg-[var(--osio-fg-subtle)] mt-[7px]" />
              )}
              {bulletStyle === "circle" && (
                <span className="inline-block w-1.5 h-1.5 rounded-full border border-[var(--osio-fg-subtle)] mt-[7px]" />
              )}
              {bulletStyle === "square" && (
                <span className="inline-block w-1.5 h-1.5 bg-[var(--osio-fg-subtle)] mt-[7px]" />
              )}
            </span>,
          )}
          <div className="flex-1">
            <EditableContent
              content={block.content}
              className="text-sm text-[var(--osio-fg-default)] leading-relaxed py-0.5 whitespace-pre-wrap"
              style={editableStyle}
              placeholder={getBlockPlaceholder(block, "List item")}
              onChange={onChange}
              onKeyDown={onKeyDown}
              onPaste={onPaste}
              onRequestSlashMenu={onRequestSlashMenu}
              pageId={pageId}
              blockType={block.type}
              onTurnInto={handleTurnInto}
              onAskAI={handleAskAI}
              blockId={block.id}
            />
          </div>
        </div>
      );
    }

    case "numbered_list":
      return (
        <div className="group relative flex items-start gap-2">
          {listMarker(
            <span data-list-marker="" className="text-sm leading-relaxed py-0.5 text-[var(--osio-fg-muted)] select-none shrink-0 w-6 text-center font-medium">
              {numberedMarker(block, numberedIndex, numberedDepth)}
            </span>,
          )}
          <div className="flex-1">
            <EditableContent
              content={block.content}
              className="text-sm text-[var(--osio-fg-default)] leading-relaxed py-0.5 whitespace-pre-wrap"
              style={editableStyle}
              placeholder={getBlockPlaceholder(block, "List item")}
              onChange={onChange}
              onKeyDown={onKeyDown}
              onPaste={onPaste}
              onRequestSlashMenu={onRequestSlashMenu}
              pageId={pageId}
              blockType={block.type}
              onTurnInto={handleTurnInto}
              onAskAI={handleAskAI}
              blockId={block.id}
            />
          </div>
        </div>
      );

    case "to_do":
      return (
        <TodoBlockEditor
          block={block}
          pageId={pageId}
          style={editableStyle}
          onUpdateBlock={commitBlockUpdate}
          onChange={onChange}
          onKeyDown={onKeyDown}
          onRequestSlashMenu={onRequestSlashMenu}
          onAskAI={handleAskAI}
        />
      );

    case "toggle":
      return (
        <ToggleBlockEditor
          block={block}
          pageId={pageId}
          style={editableStyle}
          onUpdateBlock={commitBlockUpdate}
          onChange={onChange}
          onKeyDown={onKeyDown}
          focusBlock={focusBlock}
          onRequestSlashMenu={onRequestSlashMenu}
          onAskAI={handleAskAI}
        />
      );

    case "column_list":
      // Borderless like Notion: the flex row + resize handles (in renderChildren)
      // carry the structure. No outer box, so columns don't nest borders/offset.
      return (
        <div className="my-0">
          {renderChildren?.() ?? (
            <span className="text-xs text-[var(--osio-fg-subtle)]">Columns</span>
          )}
        </div>
      );

    case "column":
      return (
        <div className="min-h-10">
          {renderChildren?.() ?? (
            <span className="text-xs text-[var(--osio-fg-subtle)] italic">Empty column</span>
          )}
        </div>
      );

    case "image":
    case "video":
    case "audio":
    case "file":
      return (
        <MediaBlockEditor
          pageId={pageId}
          block={block}
          onChange={onChange}
          onKeyDown={onKeyDown}
          onPaste={onPaste}
        />
      );

    case "code":
      return (
        <BlockResizeFrame
          label="code block"
          widthPercent={block.mediaWidth}
          minWidth={BLOCK_MIN_WIDTH}
          resizesHeight={!(isRenderable && codeView === "preview")}
          minHeight={CODE_MIN_HEIGHT}
          heightTarget="[data-code-height]"
          onCommit={(commit) => commitBlockUpdate(block.id, blockSizeUpdate(commit, "blockHeight"))}
          data-code-theme={block.codeTheme ?? "app"}
          className="osio-code-card osio-code-block group/code my-0 rounded-[var(--osio-radius-lg)] bg-[var(--osio-code-bg)]"
        >
          {codeBlockHeader}
          <div className="overflow-hidden rounded-b-[var(--osio-radius-lg)]">
            {isRenderable && codeView === "preview" ? (
              <div data-osio-fixed-scale>
                <MermaidDiagram
                  chart={block.content}
                  codeTheme={block.codeTheme ?? baseTheme}
                />
              </div>
            ) : (
              <div
                data-code-height
                className="relative overflow-hidden"
                style={codeHeightPx ? { height: codeHeightPx } : undefined}
              >
                <div
                  ref={codeHighlightRef}
                  className="h-full overflow-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                >
                  <CodeSyntaxHighlight
                    code={block.content || " "}
                    language={block.language}
                    className="pointer-events-none pt-2 pb-5 pr-4"
                    style={{ paddingLeft: codeTextLeft }}
                    codeClassName="block whitespace-pre font-mono text-sm leading-6 [tab-size:2]"
                  />
                </div>
                <textarea
                  ref={textareaRef}
                  value={block.content}
                  onChange={(e) => onChange(e.target.value)}
                  onKeyDown={handleCodeTextareaKeyDown}
                  placeholder={getBlockPlaceholder(block, "Code…")}
                  aria-label="Code editor"
                  name="code-editor"
                  autoComplete="off"
                  spellCheck={false}
                  className="absolute inset-0 h-full w-full overflow-auto bg-transparent pt-2 pb-5 pr-4 font-mono text-sm leading-6 text-transparent outline-none selection:bg-[var(--osio-code-selection)] placeholder:text-[var(--osio-code-fg-muted)]"
                  style={{
                    tabSize: 2,
                    color: "transparent",
                    caretColor: codeCaretColor,
                    WebkitTextFillColor: "transparent",
                    whiteSpace: "pre",
                    paddingLeft: codeTextLeft,
                  }}
                />
                {codeShowLineNumbers && (
                  <div
                    className="pointer-events-none absolute inset-y-0 left-0 overflow-hidden bg-[var(--osio-code-bg)]"
                    style={{ width: codeGutterWidth }}
                  >
                    <CodeGutter ref={codeGutterRef} lineCount={codeLineCount} className="will-change-transform" />
                  </div>
                )}
              </div>
            )}
          </div>
          {isSqlRunEnabled() && block.language === "sql" && (
            <SqlRunButton block={block} onUpdateBlock={commitBlockUpdate} />
          )}
        </BlockResizeFrame>
      );

    case "quote":
      return (
        <div className="flex my-0 rounded-md">
          {block.children?.length ? (
            <BlockCollapseToggle collapsed={block.collapsed} onToggle={() => commitBlockUpdate(block.id, { collapsed: !block.collapsed })} />
          ) : null}
          <div className="w-[3px] bg-[var(--osio-fg-default)] shrink-0 mr-3.5" style={editableStyle} />
          <div className="flex-1 min-w-0">
            <EditableContent
              content={block.content}
              className={`${getToggleHeadingClass(block.headingLevel)} text-[var(--osio-fg-default)] py-0.5`}
              style={editableStyle}
              placeholder="Quote… end a line with “— Source” to add a citation"
              onChange={onChange}
              onKeyDown={onKeyDown}
              onPaste={onPaste}
              onRequestSlashMenu={onRequestSlashMenu}
              onAskAI={handleAskAI}
              pageId={pageId}
              blockId={block.id}
            />
            {!block.collapsed && renderChildren?.()}
          </div>
        </div>
      );

    case "callout": {
      // WYSIWYG: flat tinted surface (Notion pattern) — tint colors SURFACE + icon only, no
      // border, no rail, never collapsible (that's the `toggle` block's job; a nested quote/
      // citation child draws its own vertical bar). `collapsed` is ignored on purpose so
      // legacy-collapsed callouts never hide content without an affordance.
      const calloutType = resolveCalloutType(block.color);
      const accent = calloutAccent(calloutType);
      const hasChildren = Boolean(block.children?.length);
      return (
        <div
          role="note"
          aria-label={`${calloutType.label} callout`}
          className="group/callout relative my-0 flex items-start gap-3 rounded-lg px-4 py-3"
          style={{ ...calloutSurface(calloutType), ...surfaceStyle }}
        >
          <span
            className="pointer-events-none absolute right-2 top-1.5 max-w-[45%] truncate select-none rounded-xs px-1 text-3xs font-semibold uppercase tracking-wide opacity-0 transition-opacity group-hover/callout:opacity-60"
            style={{ color: accent }}
            aria-hidden="true"
          >
            {calloutType.label}
          </span>
          <div className="relative mt-1 shrink-0">
            <button
              type="button"
              className="inline-flex cursor-pointer items-center justify-center rounded-xs"
              style={{ color: accent }}
              aria-label="Change callout type"
              title="Change callout type"
              onClick={() => setShowCalloutIconPicker((prev) => !prev)}
            >
              <IconValueView value={calloutDisplayIcon(block.color)} size={20} />
            </button>
            {showCalloutIconPicker && (
              <CalloutTypePicker
                current={block.color}
                onSelect={(value) => commitBlockUpdate(block.id, { color: value })}
                onClose={() => setShowCalloutIconPicker(false)}
              />
            )}
          </div>
          <div className="min-w-0 max-w-full flex-1">
            <EditableContent
              content={block.content}
              className={`py-0.5 break-words text-[var(--osio-fg-default)] ${getToggleHeadingClass(block.headingLevel)} ${hasChildren && !block.content ? "osionos-callout-line--empty" : ""}`}
              style={editableStyle}
              placeholder={getBlockPlaceholder(block, "Type… '/' for commands · Enter to add blocks inside")}
              onChange={onChange}
              onKeyDown={onKeyDown}
              onPaste={onPaste}
              onRequestSlashMenu={onRequestSlashMenu}
              onAskAI={handleAskAI}
              pageId={pageId}
              blockId={block.id}
            />
            {hasChildren ? (
              <div className="min-w-0 max-w-full">{renderChildren?.()}</div>
            ) : null}
          </div>
        </div>
      );
    }
    case "equation": {
      const shouldEditEquation = isSelected || isEquationEditing;

      return (
        <div
          className="relative my-0 rounded-md border border-transparent px-3 py-2 transition-colors duration-[var(--osio-dur-fast)] hover:bg-[var(--osio-bg-hover)] focus-within:bg-[var(--osio-bg-hover)]"
          style={surfaceStyle}
        >
          {shouldEditEquation ? null : (
            <button
              type="button"
              aria-label="Edit equation"
              className="absolute inset-0 z-[var(--osio-z-raised)] cursor-text rounded-md bg-transparent"
              onClick={openEquationEditor}
            />
          )}
          <EquationView
            source={block.content.trim()}
            className="overflow-x-auto text-[var(--osio-fg-default)]"
            style={editableStyle}
          />
          {shouldEditEquation ? (
            <textarea name="equation-latex"
              ref={equationTextareaRef}
              value={block.content}
              onChange={(e) => onChange(e.target.value)}
              onKeyDown={onKeyDown}
              onPaste={onPaste}
              onFocus={() => setIsEquationEditing(true)}
              onBlur={() => setIsEquationEditing(false)}
              placeholder="Write LaTeX, e.g. E = mc^2"
              className="mt-2 min-h-[56px] w-full resize-y rounded-md border border-[var(--osio-border-default)] bg-[var(--osio-bg-surface)] px-3 py-2 font-mono text-xs text-[var(--osio-fg-default)] outline-none focus:border-[var(--osio-accent)]"
              style={editableStyle}
            />
          ) : null}
        </div>
      );
    }

    case "layout":
      return (
        <LayoutBlockEditor
          block={block}
          pageId={pageId}
          onUpdateBlock={commitBlockUpdate}
          renderBlockEditor={renderSurfaceBlockEditor}
        />
      );

    case "divider":
      // A void block, so it must be grabbable/selectable like any other. The old 1px
      // <button> gave a ~1px hit area (the drag handle never revealed on hover) and
      // trapped focus. This is a comfortable hover target — the shell's drag handle
      // then selects/moves/deletes it — with a dashed outline on block-hover so it
      // reads as a discrete, selectable component.
      return (
        <div
          role="separator"
          aria-label="Divider block"
          className="group/divider relative flex w-full select-none items-center rounded-xs py-1.5 outline-offset-2 transition-[outline-color] group-hover/block:outline-dashed group-hover/block:outline-1 group-hover/block:outline-[var(--osio-border-default)]"
        >
          <hr className="pointer-events-none w-full border-0 border-t border-[var(--osio-border-default)] transition-colors group-hover/block:border-[var(--osio-accent)]" />
        </div>
      );

    case "table_block":
      return (
        <div // NOSONAR - keyboard navigation wrapper for non-editable block
          onKeyDown={(e) => {
            if (
              e.key === "ArrowUp" ||
              e.key === "ArrowDown" ||
              e.key === "Backspace" ||
              e.key === "Delete" ||
              e.key === "Enter" ||
              e.key === "Escape"
            ) {
              onKeyDown(e);
            }
          }}
          tabIndex={-1}
          data-table-block-shell
          aria-label="Table block"
        >
          <ResizableWideBlock
            block={block}
            label="table"
            wideBlock={wideBlock ?? false}
            onUpdateBlock={(updates) => commitBlockUpdate(block.id, updates)}
          >
            {(wide) => (
              <TableBlockEditor
                block={block}
                pageId={pageId}
                style={editableStyle}
                textStyle={editableStyle}
                wide={wide}
                onDeleteTable={onDeleteCodeBlock}
                onBeforeStructuralEdit={onBeforeStructuralEdit}
              />
            )}
          </ResizableWideBlock>
        </div>
      );

    case "database_inline":
      return (
        <div // NOSONAR - keyboard navigation wrapper for non-editable block
          onKeyDown={(e) => {
            if (
              e.key === "ArrowUp" ||
              e.key === "ArrowDown" ||
              e.key === "Backspace" ||
              e.key === "Delete" ||
              e.key === "Enter" ||
              e.key === "Escape"
            ) {
              onKeyDown(e);
            }
          }}
          tabIndex={-1}
          aria-label="Database block"
          className="relative group/dbblock"
        >
          <ResizableWideBlock
            block={block}
            label="database"
            wideBlock={wideBlock ?? false}
            onUpdateBlock={(updates) => commitBlockUpdate(block.id, updates)}
          >
            {(wide) => (
              <div data-wide-block-content={wide ? "" : undefined} className={wide ? undefined : "contents"}>
                <DeferredMount phoneOnly>
                  <Suspense fallback={null}>
                    <DatabaseBlock
                      databaseId={block.databaseId}
                      initialViewId={block.viewId}
                      mode="inline"
                      recordLimit={block.recordLimit}
                    />
                  </Suspense>
                </DeferredMount>
              </div>
            )}
          </ResizableWideBlock>
        </div>
      );

    case "database_full_page":
      return (
        <div // NOSONAR - keyboard navigation wrapper for non-editable block
          onKeyDown={(e) => {
            if (
              e.key === "ArrowUp" ||
              e.key === "ArrowDown" ||
              e.key === "Backspace" ||
              e.key === "Delete" ||
              e.key === "Enter" ||
              e.key === "Escape"
            ) {
              onKeyDown(e);
            }
          }}
          tabIndex={-1}
          aria-label="Full-page database block"
          className="relative group/dbblock my-0 min-h-[520px] overflow-hidden rounded-lg border border-[var(--osio-border-default)] bg-[var(--osio-bg-surface)]"
        >
          <div className="osio-block-scroll-x h-full">
            <DeferredMount minHeight={520} phoneOnly>
              <Suspense fallback={null}>
                <DatabaseBlock
                  databaseId={block.databaseId}
                  initialViewId={block.viewId}
                  mode="full"
                />
              </Suspense>
            </DeferredMount>
          </div>
        </div>
      );

    case "graph_view":
      return (
        <div
          tabIndex={-1}
          aria-label="Graph block"
          className="relative my-0 h-full min-h-[336px] overflow-hidden rounded-lg border border-[var(--osio-border-default)] bg-[var(--osio-bg-surface)]"
        >
          <GraphViewBlock fallback={null} />
        </div>
      );

    case "draw":
      return <LegacyDrawNotice block={block} />;

    case "whiteboard":
      return (
        <BlockResizeFrame // NOSONAR - keyboard navigation wrapper for non-editable block
          onKeyDown={(e) => {
            // Only the wrapper's own keys: the board owns its hotkeys.
            if (e.target !== e.currentTarget) return;
            onKeyDown(e);
          }}
          tabIndex={-1}
          aria-label="Whiteboard block"
          label="whiteboard"
          widthPercent={block.mediaWidth}
          minWidth={BLOCK_MIN_WIDTH}
          resizesHeight
          minHeight={WHITEBOARD_MIN_HEIGHT}
          onCommit={(commit) => commitBlockUpdate(block.id, blockSizeUpdate(commit, "whiteboardHeight"))}
          className="my-0"
          style={{ height: Math.max(WHITEBOARD_MIN_HEIGHT, block.whiteboardHeight ?? WHITEBOARD_BLOCK_DEFAULT_HEIGHT) }}
        >
          <Suspense fallback={null}>
            <WhiteboardBlock block={block} pageId={pageId} onUpdateBlock={(updates) => commitBlockUpdate(block.id, updates)} />
          </Suspense>
        </BlockResizeFrame>
      );

    case "diagram":
      return (
        <div tabIndex={-1} aria-label="Diagram block" className="relative my-0">
          <Suspense fallback={null}>
            <DiagramBlock
              block={block}
              pageId={pageId}
              editable
              onUpdateBlock={(updates) => commitBlockUpdate(block.id, updates)}
            />
          </Suspense>
        </div>
      );

    case "embed":
    case "bookmark":
      return (
        <Suspense fallback={null}>
          <LinkBlockEditor
            block={block}
            onKeyDown={onKeyDown}
            onUpdateBlock={(updates) => commitBlockUpdate(block.id, updates)}
          />
        </Suspense>
      );

    case "button":
      return (
        <ButtonBlockEditor
          block={block}
          hostPageId={pageId}
          onUpdateBlock={(updates) => commitBlockUpdate(block.id, updates)}
        />
      );

    case "home_views":
      return (
        <div tabIndex={-1} aria-label="Home views launcher" className="relative">
          <Suspense fallback={null}>
            <HomeViewsBlock />
          </Suspense>
        </div>
      );

    default:
      return (
        <EditableContent
          content={block.content}
          className="text-sm text-[var(--osio-fg-default)] leading-relaxed py-0.5"
          style={editableStyle}
          placeholder={getBlockPlaceholder(block, "Type something…")}
          onChange={onChange}
          onKeyDown={onKeyDown}
          onPaste={onPaste}
          onRequestSlashMenu={onRequestSlashMenu}
          pageId={pageId}
          blockType={block.type}
          onTurnInto={handleTurnInto}
          onAskAI={handleAskAI}
          blockId={block.id}
        />
      );
  }
};


const BlockEditor: React.FC<BlockEditorProps> = (props) => {
  const visibleWhen = typeof props.block?.visibleWhen === "string" ? props.block.visibleWhen.trim() : "";
  if (visibleWhen) {
    return (
      <VisibleWhenGate block={props.block} mode="edit">
        <BlockEditorImpl {...props} />
      </VisibleWhenGate>
    );
  }
  return <BlockEditorImpl {...props} />;
};

export { BlockEditor };
