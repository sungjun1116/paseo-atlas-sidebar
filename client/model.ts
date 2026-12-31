import type {
  PluginAgentSnapshot as Agent,
  PluginWorkspaceSnapshot as Workspace,
} from "@getpaseo/plugin";
import type { Group, PluginHostSummary, ProjectRef, WorkspaceRef } from "@getpaseo/plugin/client";
import type {
  DensityPreset,
  FontScale,
  SidebarState,
} from "../shared/settings";

export const noProject = "미분류 (No project)";
export const hostKey = (id: string) => "host:" + id;
export const projectKey = (ref: ProjectRef) => "project:" + ref.key;
const looseKey = (id: string) => "loose:" + id;

export interface AppearanceMetrics {
  readonly base: number;
  readonly sm: number;
  readonly searchSize: number;
  readonly searchLine: number;
  readonly headerSize: number;
  readonly headerLine: number;
  readonly projectSize: number;
  readonly projectLine: number;
  readonly groupSize: number;
  readonly metaSize: number;
  readonly microSize: number;
  readonly titleLine: number;
  readonly metaLine: number;
  readonly rowPaddingY: number;
  readonly rowGap: number;
  readonly rowMinHeightSingle: number;
  readonly rowMinHeightTwoLine: number;
  readonly headerMinHeight: number;
  readonly projectMinHeight: number;
  readonly childIndent: number;
  readonly sectionGap: number;
  readonly projectGap: number;
}

const DENSITY_CONFIG: Record<
  DensityPreset,
  {
    baseDelta: number;
    rowPaddingY: number;
    rowGap: number;
    rowMinHeightSingle: number;
    rowMinHeightTwoLine: number;
    headerMinHeight: number;
    projectMinHeight: number;
    childIndent: number;
    sectionGap: number;
    projectGap: number;
  }
> = {
  compact: {
    baseDelta: 0,
    rowPaddingY: 4,
    rowGap: 1,
    rowMinHeightSingle: 28,
    rowMinHeightTwoLine: 40,
    headerMinHeight: 32,
    projectMinHeight: 26,
    childIndent: 12,
    sectionGap: 5,
    projectGap: 5,
  },
  standard: {
    baseDelta: 1,
    rowPaddingY: 6,
    rowGap: 2,
    rowMinHeightSingle: 34,
    rowMinHeightTwoLine: 46,
    headerMinHeight: 36,
    projectMinHeight: 31,
    childIndent: 15,
    sectionGap: 8,
    projectGap: 8,
  },
  relaxed: {
    baseDelta: 2,
    rowPaddingY: 8,
    rowGap: 4,
    rowMinHeightSingle: 38,
    rowMinHeightTwoLine: 52,
    headerMinHeight: 40,
    projectMinHeight: 35,
    childIndent: 18,
    sectionGap: 11,
    projectGap: 10,
  },
};

const FONT_SCALE_FACTORS: Record<FontScale, number> = {
  small: 0.9,
  standard: 1,
  large: 1.13,
};

export function resolveAppearance(
  density: DensityPreset,
  fontScale: FontScale,
  hostBase = 14,
  hostSm = 12,
): AppearanceMetrics {
  const d = DENSITY_CONFIG[density];
  const factor = FONT_SCALE_FACTORS[fontScale];
  // Standard density: 15px host headers, 14px muted project headers, 14px workspace titles.
  const base = Math.max(12, Math.round((hostBase + d.baseDelta - 1) * factor));
  const sm = Math.max(11, Math.round((hostSm + d.baseDelta) * factor));
  // Search stays aligned with Paseo's 14px header/footer; host names step +1px above it.
  const searchSize = Math.max(12, Math.round(hostBase * factor));
  const searchLine = Math.max(18, Math.round(searchSize * 1.35));
  const headerSize = Math.max(13, Math.round((hostBase + 1) * factor));
  const headerLine = Math.max(19, Math.round(headerSize * 1.35));
  const projectSize = Math.max(13, Math.round((13 + d.baseDelta) * factor));
  const projectLine = Math.max(17, Math.round(projectSize * 1.36));
  const groupSize = Math.max(12, Math.round((12 + d.baseDelta) * factor));
  const microSize = Math.max(11, sm - 1);
  const titleLine = Math.max(16, Math.round(base * 1.42));
  const metaLine = Math.max(14, Math.round(sm * 1.34));
  return {
    base,
    sm,
    searchSize,
    searchLine,
    headerSize,
    headerLine,
    projectSize,
    projectLine,
    groupSize,
    metaSize: sm,
    microSize,
    titleLine,
    metaLine,
    rowPaddingY: d.rowPaddingY,
    rowGap: d.rowGap,
    rowMinHeightSingle: Math.max(d.rowMinHeightSingle, titleLine + d.rowPaddingY * 2),
    rowMinHeightTwoLine: Math.max(d.rowMinHeightTwoLine, titleLine + metaLine + d.rowPaddingY * 2 + 2),
    headerMinHeight: Math.max(d.headerMinHeight, headerLine + 12),
    projectMinHeight: Math.max(d.projectMinHeight, projectLine + 10),
    childIndent: d.childIndent,
    sectionGap: d.sectionGap,
    projectGap: d.projectGap,
  };
}

export function withAlpha(color: string, alpha: number): string {
  const hex = color.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(hex) || /^#[0-9a-fA-F]{8}$/.test(hex)) {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
  if (/^#[0-9a-fA-F]{3}$/.test(hex)) {
    const r = parseInt(hex[1] + hex[1], 16);
    const g = parseInt(hex[2] + hex[2], 16);
    const b = parseInt(hex[3] + hex[3], 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
  const rgb = hex.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
  if (rgb) return `rgba(${rgb[1]}, ${rgb[2]}, ${rgb[3]}, ${alpha})`;
  return color;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function tooltipPosition(
  anchor: Rect,
  bubble: { width: number; height: number },
  containerWidth: number,
  offset = 8,
  inset = 8,
) {
  const centered = anchor.x + (anchor.width - bubble.width) / 2;
  const maxLeft = Math.max(inset, containerWidth - bubble.width - inset);
  return {
    left: Math.max(inset, Math.min(maxLeft, centered)),
    top: anchor.y + anchor.height + offset,
  };
}

// The Hosts screen treats a failed connection as offline. Keep that result
// during automatic retries, until this particular host connects or disappears.
export function offlineHosts(hosts: readonly PluginHostSummary[], previous: ReadonlySet<string>) {
  const next = new Set<string>();
  for (const { serverId, status } of hosts) {
    if (
      status === "offline" ||
      status === "error" ||
      (status !== "online" && previous.has(serverId))
    ) {
      next.add(serverId);
    }
  }
  return next.size === previous.size && [...next].every((id) => previous.has(id)) ? previous : next;
}

export function activityTimestamp(
  item: Pick<Workspace, "lastPromptAt" | "createdAt">,
): number | null {
  for (const date of [item.lastPromptAt, item.createdAt]) {
    if (!date) continue;
    const value = Date.parse(date);
    if (Number.isFinite(value)) return value;
  }
  return null;
}

export type DateBucket = "today" | "yesterday" | "thisWeek" | "thisMonth" | "older";
export const dateBucketOrder: readonly DateBucket[] = [
  "today",
  "yesterday",
  "thisWeek",
  "thisMonth",
  "older",
];

export function dateBucket(timestamp: number | null, now = Date.now()): DateBucket {
  if (timestamp == null || !Number.isFinite(timestamp)) return "older";
  const current = new Date(now);
  const startOfToday = new Date(
    current.getFullYear(),
    current.getMonth(),
    current.getDate(),
  ).getTime();
  const DAY = 86_400_000;
  if (timestamp >= startOfToday) return "today";
  if (timestamp >= startOfToday - DAY) return "yesterday";
  if (timestamp >= startOfToday - 6 * DAY) return "thisWeek";
  if (timestamp >= startOfToday - 29 * DAY) return "thisMonth";
  return "older";
}

export function isCrossHostGrouping(grouping: SidebarState["grouping"]): boolean {
  return (
    grouping === "provider" ||
    grouping === "date" ||
    grouping === "label" ||
    grouping === "status"
  );
}

export function effectiveSort({ grouping, sort }: SidebarState): SidebarState["sort"] {
  if (grouping === "status") return "status";
  if (grouping === "project" && (sort === "status" || sort === "statusChange")) return "created";
  return sort;
}

function sortTime(item: Workspace, sort: SidebarState["sort"]) {
  if (sort === "lastPrompt") return activityTimestamp(item) ?? -Infinity;
  const date = sort === "created" ? item.createdAt : item.statusEnteredAt;
  const ms = date ? Date.parse(date) : NaN;
  return Number.isFinite(ms) ? ms : -Infinity;
}

export function formatCompactTimeAgo(
  timestamp: number | null,
  now = Date.now(),
  justNowLabel = "방금",
): string {
  if (timestamp == null) return "";
  const diffMs = Math.max(0, now - timestamp);
  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 1) return justNowLabel;
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d`;
  const weeks = Math.floor(days / 7);
  if (weeks < 5) return `${weeks}w`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo`;
  return `${Math.floor(days / 365)}y`;
}

export function workspaceOrder(sort: SidebarState["sort"]) {
  return (a: Workspace, b: Workspace) =>
    (sort === "status" &&
      indicatorOrder.indexOf(a.indicator) - indicatorOrder.indexOf(b.indicator)) ||
    sortTime(b, sort) - sortTime(a, sort) ||
    (a.title || a.name).localeCompare(b.title || b.name) ||
    a.ref.key.localeCompare(b.ref.key);
}

export type Indicator = Workspace["indicator"];
export const indicatorOrder: readonly Indicator[] = [
  "needs_input",
  "failed",
  "attention",
  "running",
  "waiting",
  "done",
];

export const indicators = {
  running: { label: "실행 중", color: "statusSuccess" },
  needs_input: { label: "입력·권한 대기", color: "statusWarning" },
  failed: { label: "오류", color: "statusDanger" },
  waiting: { label: "작업 대기", color: "accent" },
  attention: { label: "확인 필요", color: "statusWarning" },
  done: { label: "완료", color: "foregroundMuted" },
} as const;

export function agentIndicator(
  agent: Pick<
    Agent,
    "status" | "requiresAttention" | "attentionReason" | "pendingPermissions" | "backgroundWork"
  >,
): Indicator {
  if (
    (agent.pendingPermissions && agent.pendingPermissions.length > 0) ||
    (agent.requiresAttention && agent.attentionReason === "permission")
  ) {
    return "needs_input";
  }
  if (agent.status === "error" || (agent.requiresAttention && agent.attentionReason === "error")) {
    return "failed";
  }
  if (agent.status === "running" || agent.status === "initializing") {
    return "running";
  }
  if (agent.backgroundWork && agent.backgroundWork.count > 0) {
    return "waiting";
  }
  if (agent.requiresAttention) {
    return "attention";
  }
  return "done";
}

export function formatProviderName(provider: string): string {
  const trimmed = provider.trim();
  if (!trimmed) return provider;
  const known: Record<string, string> = {
    claude: "Claude",
    codex: "Codex",
    antigravity: "Antigravity",
    copilot: "Copilot",
    cursor: "Cursor",
    opencode: "OpenCode",
    gemini: "Gemini",
    hermes: "Hermes",
    goose: "Goose",
    pi: "Pi",
    muse: "Muse",
  };
  const lower = trimmed.toLowerCase();
  return known[lower] ?? trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

export function renameFallback(branch: string | null, directory: string) {
  if (branch) return { kind: "branch" as const, name: branch };
  const parts = directory.split(/[\\/]/).filter(Boolean);
  return { kind: "folder" as const, name: parts[parts.length - 1] ?? directory };
}

// Keep membership and status in the same subscription, even for collapsed rows.
export function memberships(item: Workspace) {
  const status = "status:" + (item.indicator ?? item.status);
  if (item.pinnedAt != null) return ["pinned", status];
  return [
    hostKey(item.hostId),
    item.project ? projectKey(item.project) : looseKey(item.hostId),
    status,
  ];
}

export function membershipsFor(sort: SidebarState["sort"]) {
  return (item: Workspace) => {
    const base = memberships(item);
    const extra: Array<{ key: string; title: string }> = [];
    if (item.pinnedAt != null) {
      extra.push({ key: "pin:" + item.ref.key, title: item.pinnedAt });
    } else {
      extra.push({ key: "all", title: "all" });
      const labels = item.labels
        .map((l) => ({ key: labelKey(l), title: l.trim() }))
        .filter((l) => l.key);
      if (labels.length) {
        const seen = new Set<string>();
        for (const l of labels) {
          if (seen.has(l.key)) continue;
          seen.add(l.key);
          extra.push({ key: "lbl:" + l.key, title: l.title });
        }
      } else {
        extra.push({ key: "lbl:", title: "" });
      }
    }
    const act = activityTimestamp(item);
    if (act != null && Number.isFinite(act)) {
      extra.push({ key: "act:" + item.ref.key, title: String(act) });
    }
    const ts = sortTime(item, sort);
    if (Number.isFinite(ts)) {
      extra.push({ key: "ts:" + item.ref.key, title: String(ts) });
    }
    return extra.length ? [...base, ...extra] : base;
  };
}

function matches(query: string, ...fields: (string | null | undefined)[]) {
  return fields.some((field) => field?.toLowerCase().includes(query));
}

export function labelKey(name: string) {
  return name.trim().replace(/\s+/g, " ").toLowerCase();
}

export interface WorkspaceAgentInfo {
  readonly providers: readonly string[];
  readonly primaryProvider?: string;
  readonly titles: readonly string[];
}

export function workspaceFilter(
  options: SidebarState,
  query: string,
  hosts: ReadonlyMap<string, string>,
  projects: ReadonlyMap<string, string | null>,
  workspaceAgents?: ReadonlyMap<string, WorkspaceAgentInfo>,
  noProjectLabel = noProject,
) {
  const {
    showBackground,
    hostFilters,
    projectFilters,
    labelFilters,
    statusFilters,
    providerFilters,
    hiddenProjects,
  } = options;
  const hiddenSet =
    !query && !projectFilters.length && hiddenProjects.length ? new Set(hiddenProjects) : null;
  const providerSet = providerFilters.length
    ? new Set(providerFilters.map((p) => p.toLowerCase()))
    : null;
  return (item: Workspace) => {
    if (!showBackground && item.background) return false;
    if (hostFilters.length && !hostFilters.includes(item.hostId)) return false;
    if (projectFilters.length && !projectFilters.includes(item.project?.key ?? "")) return false;
    if (hiddenSet && item.project && hiddenSet.has(item.project.key) && item.pinnedAt == null) {
      return false;
    }
    if (statusFilters.length) {
      const status = item.indicator ?? item.status;
      if (!statusFilters.includes(status)) return false;
    }
    if (providerSet) {
      const info = workspaceAgents?.get(item.ref.key);
      if (!info || !info.providers.some((p) => providerSet.has(p.toLowerCase()))) return false;
    }
    if (labelFilters.length) {
      const keys = item.labels.map(labelKey).filter(Boolean);
      // The empty key represents a workspace with no labels.
      if (!keys.length) keys.push("");
      if (!keys.some((key) => labelFilters.includes(key))) return false;
    }
    if (!query) return true;
    const agentInfo = workspaceAgents?.get(item.ref.key);
    return matches(
      query,
      item.name,
      item.title,
      item.branch,
      hosts.get(item.hostId),
      item.projectDisplayName,
      item.project ? projects.get(item.project.key) : noProjectLabel,
      ...item.labels,
      ...(agentInfo?.titles ?? []),
      ...(agentInfo?.providers ?? []),
    );
  };
}

export function workspaceTitle(item: Workspace, source: SidebarState["titleSource"]) {
  return (source === "branch" && item.branch) || item.title || item.name;
}

export interface Section {
  key: string;
  title: string;
  project?: ProjectRef;
  indicator?: Indicator;
  provider?: string;
  dateBucket?: DateBucket;
  labelName?: string;
  items: readonly WorkspaceRef[];
}

export interface LensSection extends Section {
  children: Section[];
}

export function moveInOrder(
  savedOrder: readonly string[],
  visibleKeys: readonly string[],
  key: string,
  delta: number,
): string[] {
  const index = visibleKeys.indexOf(key);
  const target = index + delta;
  if (index < 0 || !delta || target < 0 || target >= visibleKeys.length) return [...savedOrder];
  const nextVisible = [...visibleKeys];
  nextVisible.splice(index, 1);
  nextVisible.splice(target, 0, key);
  // Refill visible slots without disturbing filtered siblings or pins on other hosts.
  const visibleSet = new Set(nextVisible);
  let slot = 0;
  const result = savedOrder.map(item => visibleSet.has(item) ? nextVisible[slot++] : item);
  return [...result, ...nextVisible.slice(slot)];
}

// Paseo prioritizes ongoing work above unread results on collapsed projects.
const projectPriority: readonly Indicator[] = [
  "needs_input", "failed", "running", "waiting", "attention",
];

export function collapsedProjectStatus(counts: ReadonlyMap<Indicator, number>) {
  return projectPriority.find(status => (counts.get(status) ?? 0) > 0);
}

// A collapsed host can keep the headers of projects with ongoing work.
export function projectsUnderCollapsedHost<T extends { project?: unknown; items: readonly WorkspaceRef[] }>(
  children: readonly T[],
  statuses: ReadonlyMap<string, Indicator>,
): T[] {
  return children.filter(child =>
    child.project &&
    child.items.some(ref => projectPriority.includes(statuses.get(ref.key) as Indicator)),
  );
}

export function capGroupRows(
  items: readonly WorkspaceRef[],
  limit: number,
  extraCount: number,
  statuses: ReadonlyMap<string, Indicator>,
  selectedKey?: string | null,
): { visible: readonly WorkspaceRef[]; hiddenCount: number } {
  if (limit <= 0 || items.length <= limit + extraCount) {
    return { visible: items, hiddenCount: 0 };
  }
  const budget = limit + extraCount;
  const isProtected = (ref: WorkspaceRef) => {
    if (selectedKey && ref.key === selectedKey) return true;
    const status = statuses.get(ref.key);
    return (
      status === "needs_input" ||
      status === "failed" ||
      status === "running" ||
      status === "attention"
    );
  };
  const visible: WorkspaceRef[] = [];
  let hidden = 0;
  for (let i = 0; i < items.length; i++) {
    const ref = items[i];
    if (i < budget || isProtected(ref)) visible.push(ref);
    else hidden += 1;
  }
  // A single extra row appears directly instead of a "1개 더 보기" button.
  if (hidden <= 1) return { visible: items, hiddenCount: 0 };
  return { visible, hiddenCount: hidden };
}

export interface TreeLabels {
  readonly noProject?: string;
  readonly noProvider?: string;
  readonly noLabel?: string;
  readonly statusLabel?: (indicator: Indicator) => string;
  readonly dateLabel?: (bucket: DateBucket) => string;
}

function statusSections(
  hostId: string,
  items: readonly WorkspaceRef[],
  statuses: ReadonlyMap<string, Indicator>,
  statusLabel?: (indicator: Indicator) => string,
) {
  const sections: Section[] = [];
  for (const indicator of indicatorOrder) {
    const rows = items.filter((item) => statuses.get(item.key) === indicator);
    if (rows.length)
      sections.push({
        key: `status:${hostId}:${indicator}`,
        title: statusLabel ? statusLabel(indicator) : indicators[indicator].label,
        indicator,
        items: rows,
      });
  }
  return sections;
}

function orderIndex(list: readonly string[], key: string): number {
  const i = list.indexOf(key);
  return i >= 0 ? i : Infinity;
}

export function buildTree(
  hosts: readonly PluginHostSummary[],
  projects: readonly Group<ProjectRef>[],
  groups: readonly Group<WorkspaceRef>[],
  query: string,
  options: SidebarState,
  treeLabels?: TreeLabels,
  workspaceAgents?: ReadonlyMap<string, WorkspaceAgentInfo>,
  now = Date.now(),
) {
  const {
    grouping,
    hostFilters,
    projectFilters,
    labelFilters,
    statusFilters,
    providerFilters,
    pinnedHosts,
    hostOrder,
    pinnedProjects,
    projectOrder,
    hiddenProjects,
  } = options;
  const byKey = new Map(groups.map((group) => [group.key, group.items]));
  const sortTimestamps = new Map<string, number>();
  const activityTimestamps = new Map<string, number>();
  const pinnedAtByKey = new Map<string, string>();
  for (const group of groups) {
    if (group.key.startsWith("ts:") && group.title) {
      const value = Number(group.title);
      if (Number.isFinite(value)) sortTimestamps.set(group.key.slice(3), value);
    } else if (group.key.startsWith("act:") && group.title) {
      const value = Number(group.title);
      if (Number.isFinite(value)) activityTimestamps.set(group.key.slice(4), value);
    } else if (group.key.startsWith("pin:") && group.title) {
      pinnedAtByKey.set(group.key.slice(4), group.title);
    }
  }
  const hasSortTimes = sortTimestamps.size > 0;
  function maxSortTime(items: readonly WorkspaceRef[]): number {
    let max = -Infinity;
    for (const ref of items) {
      const ts = sortTimestamps.get(ref.key);
      if (ts !== undefined && ts > max) max = ts;
    }
    return max;
  }
  const statuses = new Map<string, Indicator>();
  for (const status of indicatorOrder) {
    for (const ref of byKey.get("status:" + status) ?? []) statuses.set(ref.key, status);
  }
  function ordered(key: string, items: readonly WorkspaceRef[]) {
    const saved = options.workspaceOrders[key];
    if (!saved?.length) return items;
    const anchor = options.workspaceOrderUpdatedAt[key] ?? (hasSortTimes ? 0 : undefined);
    const position = new Map(saved.map((id, i) => [id, i]));
    if (typeof anchor === "number" && Number.isFinite(anchor)) {
      const fresh: WorkspaceRef[] = [];
      const manual: WorkspaceRef[] = [];
      for (const ref of items) {
        const ts = sortTimestamps.get(ref.key);
        if (ts !== undefined && ts > anchor) fresh.push(ref);
        else manual.push(ref);
      }
      manual.sort((a, b) => (position.get(a.key) ?? Infinity) - (position.get(b.key) ?? Infinity));
      return [...fresh, ...manual];
    }
    return [...items].sort((a, b) =>
      (position.get(a.key) ?? Infinity) - (position.get(b.key) ?? Infinity));
  }
  function orderedPinned(items: readonly WorkspaceRef[]) {
    const base =
      pinnedAtByKey.size > 0
        ? [...items].sort((a, b) =>
            (pinnedAtByKey.get(b.key) ?? "").localeCompare(pinnedAtByKey.get(a.key) ?? ""),
          )
        : items;
    const saved = options.workspaceOrders.pinned;
    if (base.length <= 1 || !saved?.length) return base;
    const byId = new Map(base.map((ref) => [ref.key, ref]));
    const pruned: string[] = [];
    const seen = new Set<string>();
    for (const id of saved) {
      if (!byId.has(id) || seen.has(id)) continue;
      seen.add(id);
      pruned.push(id);
    }
    if (!pruned.length) return base;
    const orderedSet = new Set(pruned);
    const result: WorkspaceRef[] = [];
    let index = 0;
    for (const ref of base) {
      if (!orderedSet.has(ref.key)) {
        result.push(ref);
      } else {
        const target = pruned[index++];
        result.push(byId.get(target) ?? ref);
      }
    }
    return result;
  }
  const pinned = orderedPinned(byKey.get("pinned") ?? []);
  const hiddenSet =
    !query && !projectFilters.length && hiddenProjects.length ? new Set(hiddenProjects) : null;
  const strictFilter = Boolean(
    projectFilters.length || labelFilters.length || statusFilters.length || providerFilters.length,
  );
  const sections = new Map<string, Section[]>();
  for (const host of hosts) sections.set(host.serverId, []);
  for (const group of grouping === "project" ? projects : []) {
    const project = group.items[0];
    if (projectFilters.length && !projectFilters.includes(project.key)) continue;
    if (hiddenSet?.has(project.key)) continue;
    const key = projectKey(project);
    sections
      .get(project.hostId)
      ?.push({ key, title: group.title ?? project.id, project, items: ordered(key, byKey.get(key) ?? []) });
  }

  // Groups follow pinned band, items with activity newer than the last manual drag in sort order,
  // then manual order, then the first matching workspace in sort order.
  const rank = new Map(groups.map((group, i) => [group.key, i]));
  const compareSection = (hostId: string) => {
    const manualProjects = projectOrder[hostId] ?? [];
    const anchor = options.projectOrderUpdatedAt[hostId] ?? (hasSortTimes ? 0 : undefined);
    return (a: Section, b: Section) => {
      const aId = a.project?.key ?? a.key;
      const bId = b.project?.key ?? b.key;
      const pinDiff = orderIndex(pinnedProjects, aId) - orderIndex(pinnedProjects, bId);
      if (pinDiff) return pinDiff;
      const rankDiff = (rank.get(a.key) ?? Infinity) - (rank.get(b.key) ?? Infinity);
      if (manualProjects.length && typeof anchor === "number" && Number.isFinite(anchor)) {
        const aTime = maxSortTime(a.items);
        const bTime = maxSortTime(b.items);
        const aFresh = aTime > anchor;
        const bFresh = bTime > anchor;
        if (aFresh !== bFresh) return aFresh ? -1 : 1;
        if (aFresh && bFresh) {
          return (bTime - aTime) || rankDiff || a.title.localeCompare(b.title);
        }
      }
      const manualDiff = orderIndex(manualProjects, aId) - orderIndex(manualProjects, bId);
      if (manualDiff) return manualDiff;
      return rankDiff || a.title.localeCompare(b.title);
    };
  };
  const hostAnchor = options.hostOrderUpdatedAt ?? (hasSortTimes ? 0 : undefined);
  const compareHost = (
    a: { key: string; title: string; host: PluginHostSummary; items: readonly WorkspaceRef[] },
    b: { key: string; title: string; host: PluginHostSummary; items: readonly WorkspaceRef[] },
  ) => {
    const pinDiff = orderIndex(pinnedHosts, a.host.serverId) - orderIndex(pinnedHosts, b.host.serverId);
    if (pinDiff) return pinDiff;
    const rankDiff = (rank.get(a.key) ?? Infinity) - (rank.get(b.key) ?? Infinity);
    if (hostOrder.length && typeof hostAnchor === "number" && Number.isFinite(hostAnchor)) {
      const aTime = maxSortTime(a.items);
      const bTime = maxSortTime(b.items);
      const aFresh = aTime > hostAnchor;
      const bFresh = bTime > hostAnchor;
      if (aFresh !== bFresh) return aFresh ? -1 : 1;
      if (aFresh && bFresh) {
        return (bTime - aTime) || rankDiff || a.title.localeCompare(b.title);
      }
    }
    const manualDiff = orderIndex(hostOrder, a.host.serverId) - orderIndex(hostOrder, b.host.serverId);
    if (manualDiff) return manualDiff;
    return rankDiff || a.title.localeCompare(b.title);
  };

  const visibleHostIds = new Set(
    hosts
      .filter((host) => !hostFilters.length || hostFilters.includes(host.serverId))
      .map((host) => host.serverId),
  );

  if (isCrossHostGrouping(grouping)) {
    const rawAll =
      byKey.get("all") ??
      hosts
        .filter((h) => visibleHostIds.has(h.serverId))
        .flatMap((h) => byKey.get(hostKey(h.serverId)) ?? []);
    const allItems = rawAll.filter((ref) => visibleHostIds.has(ref.hostId));

    const workspaceProject = new Map<string, { project: ProjectRef; title: string }>();
    for (const group of projects) {
      const project = group.items[0];
      if (!project) continue;
      if (projectFilters.length && !projectFilters.includes(project.key)) continue;
      if (hiddenSet?.has(project.key)) continue;
      const pKey = projectKey(project);
      const title = group.title ?? project.id;
      for (const wsRef of byKey.get(pKey) ?? []) {
        workspaceProject.set(wsRef.key, { project, title });
      }
    }

    function projectChildrenFor(lensKey: string, items: readonly WorkspaceRef[]): Section[] {
      const buckets = new Map<string, { title: string; project: ProjectRef; items: WorkspaceRef[] }>();
      const order: string[] = [];
      const looseItems: WorkspaceRef[] = [];
      for (const ref of items) {
        const info = workspaceProject.get(ref.key);
        if (!info) {
          looseItems.push(ref);
          continue;
        }
        const pk = info.project.key;
        let bucket = buckets.get(pk);
        if (!bucket) {
          bucket = { title: info.title, project: info.project, items: [] };
          buckets.set(pk, bucket);
          order.push(pk);
        }
        bucket.items.push(ref);
      }
      const children: Section[] = order.map((pk) => {
        const b = buckets.get(pk)!;
        const childKey = `${lensKey}::${projectKey(b.project)}`;
        return {
          key: childKey,
          title: b.title,
          project: b.project,
          items: ordered(childKey, b.items),
        };
      });
      if (looseItems.length) {
        const looseChildKey = `${lensKey}::loose`;
        children.push({
          key: looseChildKey,
          title: treeLabels?.noProject ?? noProject,
          items: ordered(looseChildKey, looseItems),
        });
      }
      children.sort((a, b) => {
        const aId = a.project?.key ?? a.key;
        const bId = b.project?.key ?? b.key;
        return orderIndex(pinnedProjects, aId) - orderIndex(pinnedProjects, bId);
      });
      return children;
    }

    const lensSections: LensSection[] = [];

    if (grouping === "provider") {
      const buckets = new Map<string, WorkspaceRef[]>();
      const order: string[] = [];
      for (const ref of allItems) {
        const info = workspaceAgents?.get(ref.key);
        const id = (info?.primaryProvider ?? info?.providers[0] ?? "").toLowerCase();
        let list = buckets.get(id);
        if (!list) {
          list = [];
          buckets.set(id, list);
          if (id) order.push(id);
        }
        list.push(ref);
      }
      if (buckets.has("")) order.push("");
      for (const id of order) {
        const key = "prov:" + id;
        const list = buckets.get(id) ?? [];
        lensSections.push({
          key,
          title: id ? formatProviderName(id) : (treeLabels?.noProvider ?? "No agent"),
          provider: id || undefined,
          items: list,
          children: projectChildrenFor(key, list),
        });
      }
    } else if (grouping === "date") {
      const buckets = new Map<DateBucket, WorkspaceRef[]>();
      for (const ref of allItems) {
        const ts = activityTimestamps.get(ref.key) ?? sortTimestamps.get(ref.key) ?? null;
        const bucket = dateBucket(ts, now);
        let list = buckets.get(bucket);
        if (!list) {
          list = [];
          buckets.set(bucket, list);
        }
        list.push(ref);
      }
      for (const bucket of dateBucketOrder) {
        const list = buckets.get(bucket);
        if (!list?.length) continue;
        const key = "date:" + bucket;
        lensSections.push({
          key,
          title: treeLabels?.dateLabel ? treeLabels.dateLabel(bucket) : bucket,
          dateBucket: bucket,
          items: list,
          children: projectChildrenFor(key, list),
        });
      }
    } else if (grouping === "label") {
      const allowedSet = new Set(allItems.map((ref) => ref.key));
      const labeled: LensSection[] = [];
      let unlabeled: LensSection | null = null;
      for (const group of groups) {
        if (!group.key.startsWith("lbl:")) continue;
        const items = group.items.filter((ref) => allowedSet.has(ref.key));
        if (!items.length) continue;
        const rawKey = group.key.slice(4);
        const section: LensSection = {
          key: group.key,
          title: rawKey ? (group.title || rawKey) : (treeLabels?.noLabel ?? "No label"),
          labelName: rawKey || undefined,
          items,
          children: projectChildrenFor(group.key, items),
        };
        if (rawKey) labeled.push(section);
        else unlabeled = section;
      }
      lensSections.push(...labeled);
      if (unlabeled) lensSections.push(unlabeled);
    } else if (grouping === "status") {
      for (const indicator of indicatorOrder) {
        const list = allItems.filter((ref) => statuses.get(ref.key) === indicator);
        if (!list.length) continue;
        const key = "status:" + indicator;
        lensSections.push({
          key,
          title: treeLabels?.statusLabel ? treeLabels.statusLabel(indicator) : indicators[indicator].label,
          indicator,
          items: list,
          children: projectChildrenFor(key, list),
        });
      }
    }

    return { tree: [], pinned, statuses, lensSections };
  }

  const tree = hosts
    .filter((host) => visibleHostIds.has(host.serverId))
    .map((host) => {
      const key = hostKey(host.serverId);
      const title = host.label || host.serverId;
      const rawItems = byKey.get(key) ?? [];
      const items = grouping === "none" ? ordered(key, rawItems) : rawItems;
      if (grouping !== "project") {
        const children =
          grouping === "status"
            ? statusSections(host.serverId, items, statuses, treeLabels?.statusLabel)
                .map(child => ({ ...child, items: ordered(child.key, child.items) }))
            : [];
        return { key, title, host, items, children };
      }
      const loose = looseKey(host.serverId);
      const children = sections.get(host.serverId) ?? [];
      const looseItems = byKey.get(loose);
      if (looseItems)
        children.push({
          key: loose,
          title: treeLabels?.noProject ?? noProject,
          items: ordered(loose, looseItems),
        });
      const childrenShown = children.filter(
        (child) =>
          child.items.length ||
          (!labelFilters.length &&
            !statusFilters.length &&
            !providerFilters.length &&
            matches(query, title, child.title)),
      );
      return {
        key,
        title,
        host,
        items,
        children: childrenShown.sort(compareSection(host.serverId)),
      };
    })
    .filter(
      (node) =>
        node.items.length ||
        node.children.length ||
        (!strictFilter && matches(query, node.title)),
    )
    .sort(compareHost);
  return { tree, pinned, statuses, lensSections: [] as LensSection[] };
}

export function inferSystem(path: string): string | undefined {
  if (/^[A-Za-z]:[\\/]/.test(path)) return "Windows";
  if (path.startsWith("/Users/")) return "macOS";
  if (/^\/(home|root)\//.test(path)) return "Linux";
  return undefined;
}
