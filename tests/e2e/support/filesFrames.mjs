// Stand-in files frames (a data: page, so another origin) placed where DesktopFileTab and
// DesktopFoldersSection place theirs; each reports IntersectionObserver v2 `isVisible`, the test
// the desktop app's frames pass before they take edits (groot ADR 0099 LF31).
//
// Caveat: Chromium on the web build, not the packaged desktop app.

const FRAME_SCRIPT = `new IntersectionObserver((entries) => parent.postMessage({ lgFrame: location.hash.slice(1), visible: entries.at(-1).isVisible, ratio: entries.at(-1).intersectionRatio }, "*"), { trackVisibility: true, delay: 100, threshold: [1] }).observe(document.documentElement);`;
const FRAME_PAGE = `data:text/html,${encodeURIComponent(`<script>${FRAME_SCRIPT}</script>`)}`;

/**
 * Marks the page as the files edition does and places a stand-in frame in every pane ("pane",
 * then "pane-2"…) and one in the sidebar card when the card shows; their reports land in
 * window.__lgFrames. Returns what an unobscured result looks like for the frames placed.
 */
export const placeFrames = (page) =>
  page.evaluate((src) => {
    window.__lgFrames = {};
    window.addEventListener("message", (event) => {
      if (event.data?.lgFrame) window.__lgFrames[event.data.lgFrame] = { visible: event.data.visible, ratio: event.data.ratio };
    });
    document.documentElement.dataset.osioFilesFrames = "";
    const place = (host, slotStyle, frameStyle, name) => {
      const slot = Object.assign(document.createElement("div"), { style: `position:absolute;${slotStyle}` });
      slot.dataset.lgSlot = name;
      slot.append(Object.assign(document.createElement("iframe"), { src: `${src}#${name}`, style: `position:absolute;border:0;${frameStyle}` }));
      host.append(slot);
    };
    const names = [];
    // DesktopFileTab: the frame fills the pane's body, flush with the tab strip and both sides.
    for (const [index, pane] of [...document.querySelectorAll("[data-osio-pane]")].entries()) {
      names.push(index === 0 ? "pane" : `pane-${index + 1}`);
      place(pane.querySelector(":scope > div:last-child"), "inset:0 0 35% 0", "inset:0;width:100%;height:100%", names.at(-1));
    }
    // DesktopFoldersSection: the frame stays 1px inside its slot, which spans the card's width.
    const card = document.querySelector("[data-osio-sidebar-card]");
    if (card?.checkVisibility()) {
      if (getComputedStyle(card).position === "static") card.style.position = "relative";
      place(card, "left:0;right:0;top:45%;height:30%", "left:1px;top:1px;width:calc(100% - 2px);height:calc(100% - 2px)", "card");
      names.push("card");
    }
    return Object.fromEntries(names.map((name) => [name, { visible: true, ratio: 1 }]));
  }, FRAME_PAGE);

export const reports = (page) => page.evaluate(() => window.__lgFrames);
