// Whether a kept tab is its pane's front tab. PaneView says so around each tab it keeps mounted, so
// what lives in a tab can act on its owner coming back to it without measuring the DOM.
import { createContext, useContext } from "react";

/** True outside a pane: a view that no pane hides is shown. */
export const TabShownContext = createContext(true);

export const useTabShown = (): boolean => useContext(TabShownContext);
