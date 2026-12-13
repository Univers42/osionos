// Specs that measure the Calm shell and the surface styles assert the warm palette's
// tokens (12px pane radius, transparent splitter). Since ASAP became the default for
// anyone without a stored look, they pin the former default as an explicit choice.
export const pinWarmLook = (page) =>
  page.addInitScript(() => {
    try { localStorage.setItem("osionos:palette", "warm"); } catch { /* storage blocked: the spec fails on its own asserts */ }
  });

// A fresh browser profile is on its first visit, so index.html marks it and its default look is
// Liquid Glass (scripts/tokens/defaultLook.mjs). A spec that measures the ASAP default makes the
// browser one that was here before: something stored, no look chosen.
export const visitedBefore = (page) =>
  page.addInitScript(() => {
    try { if (localStorage.length === 0) localStorage.setItem("osionos:appearance", "{}"); } catch { /* storage blocked: the spec fails on its own asserts */ }
  });
