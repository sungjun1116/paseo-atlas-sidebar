import { createContext, useContext } from "react";
import type { PluginSidebarViewController } from "@getpaseo/plugin/client";

export interface PluginHostBridge {
  readonly openSettings?: (id: string) => void;
  readonly sidebarView?: PluginSidebarViewController;
}

export const PluginBridgeContext = createContext<PluginHostBridge>({});

export function usePluginBridge() {
  return useContext(PluginBridgeContext);
}
