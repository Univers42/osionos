// Which desktop the app runs on, read from the user agent, and the name that desktop gives to
// showing a file in its file manager (VS Code's wording on each).
// Caveat: a spoofed or unusual user agent reads as Linux; the label is then "Open Containing Folder".

export type HostOs = "mac" | "windows" | "linux";

const REVEAL_LABEL: Record<HostOs, string> = {
  mac: "Reveal in Finder",
  windows: "Reveal in File Explorer",
  linux: "Open Containing Folder",
};

export function osOfAgent(agent: string): HostOs {
  if (/Macintosh|Mac OS X/.test(agent)) return "mac";
  return /Windows/.test(agent) ? "windows" : "linux";
}

export function agentOs(): HostOs {
  return typeof navigator === "undefined" ? "linux" : osOfAgent(navigator.userAgent);
}

export const revealLabel = (os: HostOs): string => REVEAL_LABEL[os];
