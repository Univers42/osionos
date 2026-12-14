// Whether the content's tab is the shown one in its pane. A pane keeps hidden tabs mounted
// (PaneView, KEPT_TABS_PER_PANE), so document visibility cannot say it; content outside a pane
// counts as shown.
import React from "react";

export const TabShownContext = React.createContext(true);

export const useTabShown = (): boolean => React.useContext(TabShownContext);
