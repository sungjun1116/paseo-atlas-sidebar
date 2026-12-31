import { defineSettings } from "@getpaseo/plugin";
import { z } from "zod";

export const HOST_SYSTEMS = ["macOS", "Windows", "Linux", "FreeBSD", "기타"] as const;

export const HOST_ICONS = [
  "server",
  "laptop",
  "desktop",
  "mini",
  "workstation",
  "cloud",
  "container",
  "board",
  "terminal",
] as const;

export type HostIconKind = (typeof HOST_ICONS)[number];

export const hostIconSchema = z.enum(HOST_ICONS);

export const STATUS_VALUES = [
  "needs_input",
  "failed",
  "attention",
  "running",
  "waiting",
  "done",
] as const;

export const statusValueSchema = z.enum(STATUS_VALUES);

export const DENSITY_PRESETS = ["compact", "standard", "relaxed"] as const;
export type DensityPreset = (typeof DENSITY_PRESETS)[number];

export const FONT_SCALES = ["small", "standard", "large"] as const;
export type FontScale = (typeof FONT_SCALES)[number];

export const ROW_LAYOUTS = ["quiet", "single", "two-line"] as const;
export type RowLayout = (typeof ROW_LAYOUTS)[number];

export const SELECTION_STYLES = ["accent-bar", "accent-fill", "neutral"] as const;
export type SelectionStyle = (typeof SELECTION_STYLES)[number];

export const SEARCH_BAR_SHAPES = ["rounded", "pill"] as const;
export type SearchBarShape = (typeof SEARCH_BAR_SHAPES)[number];

export const GROUPING_MODES = ["project", "provider", "date", "label", "status", "none"] as const;
export type GroupingMode = (typeof GROUPING_MODES)[number];

// Keep first selection independent of the revision used for interactive changes.
export const initialSelection = defineSettings({
  id: "initial-selection",
  scope: "device",
  version: 1,
  schema: z.object({ applied: z.boolean().default(false) }),
});

export const sidebarState = defineSettings({
  id: "sidebar-state",
  scope: "device",
  version: 1,
  schema: z.object({
    collapsed: z.array(z.string()).default([]),
    expandedWorkspaces: z.array(z.string()).default([]),
    showBackground: z.boolean().default(false),
    hostIcons: z.record(z.string(), hostIconSchema).default({}),
    grouping: z.enum(GROUPING_MODES).default("project"),
    sort: z.enum(["lastPrompt", "created", "status", "statusChange"]).default("lastPrompt"),
    titleSource: z.enum(["title", "branch"]).default("title"),
    showOperatingSystem: z.boolean().default(false),
    hostSystems: z.record(z.string(), z.enum(HOST_SYSTEMS)).default({}),
    showBranch: z.boolean().default(true),
    showProject: z.boolean().default(false),
    showLabels: z.boolean().default(true),
    showStatus: z.boolean().default(true),
    showChildren: z.boolean().default(true),
    showHoverActions: z.boolean().default(true),
    keepSelectedVisible: z.boolean().default(true),
    maxRowsPerGroup: z.number().int().min(0).max(50).default(0),
    // "diff" was removed; older saved settings fall back to no trailing value.
    trailing: z
      .preprocess((value) => (value === "diff" ? "none" : value), z.enum(["timestamp", "none"]))
      .default("timestamp"),
    // Appearance & Accent (Tree Sidebar style)
    densityPreset: z.enum(DENSITY_PRESETS).default("standard"),
    fontScale: z.enum(FONT_SCALES).default("standard"),
    rowLayout: z.enum(ROW_LAYOUTS).default("two-line"),
    selectionStyle: z.enum(SELECTION_STYLES).default("neutral"),
    boldActiveTitle: z.boolean().default(true),
    showProjectIcons: z.boolean().default(true),
    searchBarShape: z.enum(SEARCH_BAR_SHAPES).default("rounded"),
    // Filters & ordering
    hostFilters: z.array(z.string()).default([]),
    projectFilters: z.array(z.string()).default([]),
    labelFilters: z.array(z.string()).default([]),
    statusFilters: z.array(statusValueSchema).default([]),
    providerFilters: z.array(z.string()).default([]),
    pinnedHosts: z.array(z.string()).default([]),
    hostOrder: z.array(z.string()).default([]),
    hostOrderUpdatedAt: z.number().optional(),
    pinnedProjects: z.array(z.string()).default([]),
    workspaceOrders: z.record(z.string(), z.array(z.string())).default({}),
    workspaceOrderUpdatedAt: z.record(z.string(), z.number()).default({}),
    projectOrder: z.record(z.string(), z.array(z.string())).default({}),
    projectOrderUpdatedAt: z.record(z.string(), z.number()).default({}),
    hiddenProjects: z.array(z.string()).default([]),
  }),
});

export type SidebarState = z.output<typeof sidebarState.schema>;
