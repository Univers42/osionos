// Where the launcher's app rows come from: the owner's own apps as last listed, and the public
// apps this account installed. Its own chunk, loaded when the launcher first opens.

import { customAppLink } from "@/features/marketplace/model/customApp";
import { railInstalledApps } from "@/features/marketplace/model/installedAppLauncher";
import { isListableApp } from "@/features/marketplace/model/launchPolicy";
import { launchEntry } from "@/features/marketplace/model/marketplaceActions";
import { useInstalledApps } from "@/features/marketplace/model/useInstalledApps";
import { ownedApps } from "@/features/marketplace/model/useMarketplaceApps";
import { launchPrivateApp } from "@/widgets/apps-desktop/model/openPrivateApp";

import type { PaletteCommand } from "../commands";
import { appRows } from "./appRows";

export async function loadAppRows(): Promise<PaletteCommand[]> {
  const linked = (await ownedApps.read()).flatMap((app) => {
    const link = customAppLink(app);
    return link ? [{ app, link }] : [];
  });
  const installed = railInstalledApps(useInstalledApps.getState().installed).filter((entry) => isListableApp(entry.identifier, entry.launchUrl));
  return appRows({
    owned: linked.map(({ app, link }) => ({ id: app._id, title: app.title, host: link.displayHost })),
    installed,
    openOwned: (id) => {
      const found = linked.find(({ app }) => app._id === id);
      if (found) launchPrivateApp(found.app, found.link.href);
    },
    openInstalled: (identifier) => {
      const entry = installed.find((candidate) => candidate.identifier === identifier);
      if (entry) launchEntry(entry);
    },
  });
}
