// TS/JS Problems ship off on every platform (workbench amendment 4, WB73): a tab opened with the
// "Check TypeScript and JavaScript" setting on says so in EDITOR_OPEN, and only then does its frame
// load the TS service. It loads before the file's model exists, since Monaco asks a language's
// services once, when a model first takes that language. Once loaded it stays for the frame's life.

let loading: Promise<boolean> | null = null;

export const tsProblems = {
  on: (): boolean => loading !== null,
  /** Resolves false when the service failed to load: the file still shows, with no TS problems. */
  load: (): Promise<boolean> =>
    (loading ??= import("./fileTsService").then(
      () => true,
      (error: unknown) => {
        console.warn("[editor] the TS service did not load", error);
        return false;
      },
    )),
};
