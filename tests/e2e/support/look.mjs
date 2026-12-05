// Specs that measure the Calm shell and the surface styles assert the warm palette's
// tokens (12px pane radius, transparent splitter). Since ASAP became the default for
// anyone without a stored look, they pin the former default as an explicit choice.
export const pinWarmLook = (page) =>
  page.addInitScript(() => {
    try { localStorage.setItem("osionos:palette", "warm"); } catch { /* storage blocked: the spec fails on its own asserts */ }
  });
