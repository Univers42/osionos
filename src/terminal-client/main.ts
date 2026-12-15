// The terminal page (groot ADR 0038, ADR 0039, ADR 0041): VS Code's own terminal panel (tabs,
// toolbar, find, splits, several terminals), drawn in the app's dock, on this computer's shells.
// In the desktop app it runs on app://terminal, in its own renderer process, and reaches the shell
// only through the control port the panel hands to the iframe it rendered (devil amendment A1);
// each terminal talks to its pty host over that pty's own port. On the web it is served by this
// computer's osionos-node and each terminal is a WebSocket to that node (web.ts). In the files
// edition (groot ADR 0097) it is a view the desktop lays over the app's dock, on app://terminal,
// whose preload alone holds the shell API (`window.osionosTerminal`). Framed anywhere else, or
// never handed a port or a token, it draws nothing and takes no focus.
import { updateUserConfiguration } from "@codingame/monaco-vscode-configuration-service-override";
import { initUserKeybindings } from "@codingame/monaco-vscode-keybindings-service-override";
import { readCodeTheme, type CodeTheme } from "../features/ide/model/codeTheme";
import { codeThemeSettings, legacyTerminalSettings } from "../features/ide/model/codeThemeSettings";
import { EDITOR_CHANNEL, TERMINAL_REQUEST } from "../features/machines/model/editorFrameProtocol";
import { cdCommand } from "./cdCommand";
import { DESKTOP_TERMINAL_KEYBINDINGS } from "./desktopKeys";
import { ITerminalGroupService, ITerminalService, IWorkbenchLayoutService, getService, initialize } from "@codingame/monaco-vscode-api";
import "@codingame/monaco-vscode-theme-defaults-default-extension";
import { SimpleTerminalBackend, SimpleTerminalProcess } from "@codingame/monaco-vscode-terminal-service-override";
import { Parts, attachPart, onPartVisibilityChange } from "@codingame/monaco-vscode-views-service-override";
import { Emitter } from "@codingame/monaco-vscode-api/vscode/vs/base/common/event";
import { ProcessPropertyType } from "@codingame/monaco-vscode-api/vscode/vs/platform/terminal/common/terminal";
import { createLocalPtyProcess } from "../features/ide/model/localPtyProcess";
import { ticketedPtyApi, type LocalPtyApi } from "../features/ide/model/localPty";
import { PTY_PORT_WAIT_MS, servePtyToFrame } from "../features/ide/model/ptyPortRouter";
import { APP_ORIGIN, TERMINAL_ORIGIN, acceptTerminalPort, ptyApiOverPort, terminalColorsFrom, type TerminalColors, type TerminalPtyApi } from "../features/ide/model/terminalPort";
import { terminalModeServices, terminalWorkbenchOptions } from "./services";
import type { ClipboardRead } from "./mainClipboard";
import { offerCreateInPanelMenu } from "./panelMenu";
import { themeHolder } from "./themeHolder";
import { THEME_MESSAGE, startOnTheWeb } from "./web";
import "./terminal.css";

const terminalEl = document.getElementById("terminal") as HTMLElement;
const PLACEHOLDER_PID = 1;
let nextProcessId = 0;

// Caveat: the line goes to the newest shell whatever it is running; with vim or a build in the
// foreground it lands there as keystrokes instead of moving the shell.
let newestShell: { input(data: string): void } | null = null;
let waitingLine: string | null = null;

function typeInNewestShell(line: string): void {
  if (newestShell) newestShell.input(line);
  else waitingLine = line;
}

new BroadcastChannel(EDITOR_CHANNEL).addEventListener("message", (event) => {
  if (event.data?.type !== "open-terminal" || typeof event.data.path !== "string") return;
  try { localStorage.removeItem(TERMINAL_REQUEST); } catch { /* nothing was stored */ }
  const line = cdCommand(event.data.path);
  if (line) typeInNewestShell(line);
});

// Caveat: a request older than 30 s is dropped, so a dock that was slow to load opens at home.
const REQUEST_LIFETIME_MS = 30_000;

function takeTerminalRequest(): void {
  try {
    const request = JSON.parse(localStorage.getItem(TERMINAL_REQUEST) ?? "null") as { path?: unknown; at?: unknown } | null;
    localStorage.removeItem(TERMINAL_REQUEST);
    if (typeof request?.path !== "string" || typeof request.at !== "number" || Date.now() - request.at > REQUEST_LIFETIME_MS) return;
    const line = cdCommand(request.path);
    if (line) typeInNewestShell(line);
  } catch { /* no storage in this frame: the shell stays at home */ }
}

class LocalShellProcess extends SimpleTerminalProcess {
  private readonly exited = new Emitter<number>();
  private readonly typing = { input: (data: string) => this.input(data) };
  private readonly core;
  override onProcessExit = this.exited.event;

  constructor(api: TerminalPtyApi, private readonly size: { cols: number; rows: number }) {
    const output = new Emitter<string>();
    // VS Code queues every keystroke until the process reports a non-zero pid
    // (terminalProcessManager write()); the desktop keeps the real one, so this stands in for it.
    super(++nextProcessId, PLACEHOLDER_PID, "", output.event);
    this.core = createLocalPtyProcess(api, { data: (data) => output.fire(data), exit: (code) => this.exited.fire(code) });
  }

  async start() {
    const started = await this.core.start(this.size.cols, this.size.rows);
    if (started === "refused") return { message: "8 terminals are already open in this window. Close one to open another." };
    if (started === "failed") return { message: "The shell on this computer could not start." };
    newestShell = this.typing;
    if (waitingLine) this.input(waitingLine);
    waitingLine = null;
    takeTerminalRequest();
    return undefined;
  }
  input(data: string) { this.core.input(data); }
  resize(cols: number, rows: number) { this.core.resize(cols, rows); }
  shutdown() {
    if (newestShell === this.typing) newestShell = null;
    this.core.shutdown();
  }
  // VS Code passes the characters it rendered; the base class declares no parameter.
  override acknowledgeDataEvent(charCount?: number) { this.core.ack(charCount ?? 0); }
  // The desktop picks the cwd ($HOME) and does not report it; VS Code wants a string, not undefined.
  // (The base class declares it without the property it is asked for.)
  override refreshProperty = (async (property: ProcessPropertyType) =>
    property === ProcessPropertyType.Cwd || property === ProcessPropertyType.InitialCwd ? "" : undefined) as unknown as SimpleTerminalProcess["refreshProperty"];
  sendSignal() { /* the shell gets Ctrl+C as input, as in a real terminal */ }
  clearBuffer() { /* VS Code clears its own view; the shell keeps no buffer */ }
}

class LocalShellBackend extends SimpleTerminalBackend {
  constructor(private readonly api: TerminalPtyApi) { super(); }
  getDefaultSystemShell = async () => "";
  createProcess = async (_launch: unknown, _cwd: unknown, cols: number, rows: number) => new LocalShellProcess(this.api, { cols, rows });
}

const theme = themeHolder((next) => { void updateUserConfiguration(JSON.stringify(codeThemeSettings(next))); });

/** The app's theme whenever it comes; a running workbench repaints without touching its shells. */
function takeTheme(next: CodeTheme): void {
  document.body.style.background = next.colors.bg;
  theme.take(next);
}

function terminalSettings(colors: TerminalColors) {
  const current = theme.current();
  return {
    ...(current ? codeThemeSettings(current) : legacyTerminalSettings(colors)),
    // The dock owns closing; the last terminal closed leaves VS Code's panel with its "+" in place.
    "terminal.integrated.hideOnLastClosed": false,
    // #305: "auto" tries xterm's WebGL renderer on every load, and where WebGL is missing (Firefox
    // without a GPU) Firefox logs "Failed to create WebGL context" each time. A probe logs the same
    // line, so the page draws with the DOM renderer.
    // Caveat: the DOM renderer is slower on a flood of output (a large `cat`); not measured here.
    "terminal.integrated.gpuAcceleration": "off",
    // VS Code's right-click menu (Copy, Paste, Select All, Clear, Kill; New and Split from panelMenu.ts) on
    // every OS; VS Code's own default selects a word on macOS and pastes on Windows instead.
    "terminal.integrated.rightClickBehavior": "default",
  };
}

async function start(api: TerminalPtyApi, colors: TerminalColors, takeFocus = true, readClipboard?: ClipboardRead) {
  if (colors.background && !theme.current()) document.body.style.background = colors.background;
  offerCreateInPanelMenu();
  if (location.protocol === "app:") await initUserKeybindings(DESKTOP_TERMINAL_KEYBINDINGS);
  await initialize(terminalModeServices(new LocalShellBackend(api) as never, readClipboard), undefined, terminalWorkbenchOptions(terminalSettings(colors)) as never);
  theme.started();
  const layout = await getService(IWorkbenchLayoutService);
  // VS Code's panel is the whole page: hiding it would leave the dock blank.
  onPartVisibilityChange(Parts.PANEL_PART, (visible) => {
    if (!visible) layout.setPartHidden(false, Parts.PANEL_PART);
  });
  attachPart(Parts.PANEL_PART, terminalEl);
  layout.setPartHidden(false, Parts.PANEL_PART);
  // Showing the terminal view with no terminal starts one, as in VS Code.
  await (await getService(ITerminalGroupService)).showPanel(takeFocus);
}

/** A theme from outside the page counts only once readCodeTheme has taken it field by field. */
function takeThemeFrom(value: unknown): void {
  const theme = readCodeTheme(value);
  if (theme) takeTheme(theme);
}

const showFailure = (error: Error) => { terminalEl.textContent = `The terminal did not start: ${error.message}`; };

// Only a frame of the app's own top page, and only the first port it hands over (A1, A2).
const framedByTheApp = window.parent !== window && window.parent === window.top;
// The desktop dock's frame: the app's top page sends its theme before the handoff and on each change.
function onAppTheme(event: MessageEvent) {
  if (event.origin !== APP_ORIGIN || event.source !== window.parent) return;
  const message = event.data as { type?: unknown; theme?: unknown } | null;
  if (message?.type === THEME_MESSAGE) takeThemeFrom(message.theme);
}
function onHandoff(event: MessageEvent) {
  if (event.origin !== APP_ORIGIN) return;
  const port = acceptTerminalPort(event, { parent: window.parent, top: window.top, self: window });
  if (!port) return;
  window.removeEventListener("message", onHandoff);
  const colors = terminalColorsFrom((event.data as { colors?: unknown }).colors);
  void start(ptyApiOverPort(port), colors).catch(showFailure);
}
// The files edition's terminal view: the page serves itself the same control port the panel
// would hand a frame, so the shell path past this point is the framed one, unchanged.
// WHY no focus: the keyboard enters the view only by the owner's click, key chord or a show the
// desktop allows (ADR 0097 TP6); the page taking it at start would be a fourth way.
// Open in Integrated Terminal (groot ADR 0109 WB14): main sends an opaque ticket, the next shell
// carries it and starts in the folder main resolved. Before the panel is up, the shell it starts
// first takes the ticket; after, the ticket opens a new terminal. Neither takes focus (TP6).
function startInView(api: LocalPtyApi) {
  const view = ticketedPtyApi(api);
  let panelUp = false;
  api.onTheme?.(takeThemeFrom);
  api.onOpen?.((ticket) => {
    view.hold(ticket);
    if (panelUp) void openHeldTerminal().catch(showFailure);
  });
  const channel = new MessageChannel();
  const router = servePtyToFrame(channel.port1, view.api, window, PTY_PORT_WAIT_MS, TERMINAL_ORIGIN);
  window.addEventListener("message", (event) => router.offer(event));
  void start(ptyApiOverPort(channel.port2), {}, false, api.readClipboard).then(() => { panelUp = true; }, showFailure);
}
async function openHeldTerminal() {
  const terminals = await getService(ITerminalService);
  terminals.setActiveInstance(await terminals.createTerminal());
}
const viewApi = (window as { osionosTerminal?: LocalPtyApi }).osionosTerminal;
if (location.protocol === "app:") {
  if (framedByTheApp) {
    window.addEventListener("message", onAppTheme);
    window.addEventListener("message", onHandoff);
  } else if (window.top === window && location.origin === TERMINAL_ORIGIN && viewApi) startInView(viewApi);
} else {
  void startOnTheWeb(start, takeTheme).catch(showFailure);
}
