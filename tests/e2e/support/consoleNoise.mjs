/**
 * Every console error or warning a page logs, for specs that assert a flow logs nothing.
 * Caveat: the dev build's `[perf]` span warnings (over 4 ms, perf-probe) are skipped: they time
 * the machine, not the code, and a cache save trips them on a loaded runner (6.3 ms, osionos CI
 * run 48207817881). A real slowdown is the perf budgets' job, not these specs'.
 */
export function collectConsoleNoise(page) {
  const noise = [];
  page.on("console", (message) => {
    const isNoise = message.type() === "error" || message.type() === "warning";
    if (isNoise && !message.text().startsWith("[perf] ")) noise.push(`${message.type()}: ${message.text()}`);
  });
  return noise;
}
