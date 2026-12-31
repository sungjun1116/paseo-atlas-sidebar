import type { PluginClientContext, PluginSidebarViewProps } from "@getpaseo/plugin/client";
import { PluginBridgeContext } from "./client/plugin-context";
import { HostIconsSettings } from "./client/settings";
import { Sidebar } from "./client/sidebar";
import { sidebarText } from "./client/strings";

const viewId = "host-grouped";
const settingsId = "host-icons";

export default function contribute(client: PluginClientContext) {
  const bridge = {
    openSettings:
      typeof client.openSettings === "function" ? (id: string) => client.openSettings(id) : undefined,
    sidebarView: client.sidebarView,
  };
  function BridgedSidebar(props: PluginSidebarViewProps) {
    return (
      <PluginBridgeContext.Provider value={bridge}>
        <Sidebar {...props} />
      </PluginBridgeContext.Provider>
    );
  }

  const cleanups: Array<() => void> = [];
  const keep = (cleanup: (() => void | Promise<void>) | undefined) => {
    if (cleanup) cleanups.push(() => void cleanup());
  };

  keep(
    client.addSidebarView({
      id: viewId,
      title: "Atlas Sidebar",
      description: sidebarText.message("viewDescription"),
      Component: BridgedSidebar,
    }),
  );
  keep(
    client.addSettingsScreen({
      id: settingsId,
      title: "Atlas Sidebar",
      icon: "SlidersHorizontal",
      Component: HostIconsSettings,
    }),
  );

  keep(
    client.addAction({
      id: "focus-search",
      title: sidebarText.message("focusSearchAction"),
      icon: "Search",
      context: "global",
    }),
  );
  keep(
    client.addKeybinding({
      id: "focus-search",
      action: "focus-search",
      combo: "Mod+Alt+F",
    }),
  );
  keep(
    client.addCommandCenterItem({
      id: "focus-search",
      action: "focus-search",
      keywords: ["atlas", "search", "filter", "sidebar", "host", "검색", "搜索", "検索"],
    }),
  );

  if (client.sidebarView) {
    keep(
      client.addAction({
        id: "toggle-sidebar",
        title: sidebarText.message("toggleSidebarAction"),
        icon: "PanelLeft",
        context: "global",
        run: () => client.sidebarView.toggle(viewId),
      }),
    );
    keep(
      client.addCommandCenterItem({
        id: "toggle-sidebar",
        action: "toggle-sidebar",
        keywords: [
          "atlas",
          "host",
          "sidebar",
          "toggle",
          "사이드바",
          "侧边栏",
          "サイドバー",
        ],
      }),
    );
  }

  if (bridge.openSettings) {
    keep(
      client.addAction({
        id: "open-settings",
        title: sidebarText.message("openSettingsAction"),
        icon: "SlidersHorizontal",
        context: "global",
        run: () => bridge.openSettings?.(settingsId),
      }),
    );
    keep(
      client.addCommandCenterItem({
        id: "open-settings",
        action: "open-settings",
        keywords: ["atlas", "host", "sidebar", "settings", "설정", "设置", "設定"],
      }),
    );
  }

  return () => {
    for (const cleanup of cleanups.reverse()) cleanup();
  };
}
