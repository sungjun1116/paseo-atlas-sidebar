import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import {
  useActionHandler,
  useAgents,
  useHosts,
  usePaseo,
  useProjects,
  useSettings,
  useTerminals,
  useTranslation,
  useWorkspaces,
  type AgentRef,
  type PluginSidebarViewProps,
  type ProjectRef,
  type TerminalRef,
  type WorkspaceRef,
} from "@getpaseo/plugin/client";
import { copyText, Icon, ProviderIcon, useToast } from "@getpaseo/plugin/client/ui";
import { sidebarState, type SidebarState } from "../shared/settings";
import { ContextMenuHost, type ContextMenuItem, type ContextMenuState } from "./context-menu";
import {
  ArchiveDialog,
  RemoveProjectDialog,
  RenameDialog,
  RenameProjectDialog,
  UndoArchiveBar,
  type ArchivedBanner,
  type ArchiveRequest,
  type RemoveProjectRequest,
  type RenameProjectRequest,
  type RenameRequest,
} from "./dialogs";
import { SortableRow } from "./sortable-row";
import { resolveHostLucideIcon } from "./host-icons";
import {
  buildTree,
  capGroupRows,
  projectsUnderCollapsedHost,
  effectiveSort,
  formatProviderName,
  inferSystem,
  isCrossHostGrouping,
  memberships,
  membershipsFor,
  moveInOrder,
  offlineHosts,
  workspaceFilter,
  workspaceOrder,
  type DateBucket,
  type Indicator,
  type WorkspaceAgentInfo,
  withAlpha,
} from "./model";
import { usePluginBridge } from "./plugin-context";
import { GroupMoreRow, ProjectHeader, SectionHeader, StatusGlyph, typography, WorkspaceRow } from "./rows";
import { DATE_BUCKET_LABEL_KEY, INDICATOR_LABEL_KEY, sidebarText } from "./strings";
import { TooltipProvider, useTooltip } from "./tooltip";
import { hasFilters, ViewOptions } from "./view-options";

function IconButton({
  view,
  icon,
  label,
  disabled,
  borderRadius = 6,
  onPress,
}: {
  view: PluginSidebarViewProps;
  icon: string;
  label: string;
  disabled?: boolean;
  borderRadius?: number;
  onPress: () => void;
}) {
  const [hovered, setHovered] = useState(false);
  const triggerRef = useRef<View>(null);
  const { colors } = view.theme;
  const compact = view.layout.compact;
  const size = compact ? 30 : 24;
  const tooltip = useTooltip(label, triggerRef, { disabled: disabled || compact });
  return (
    <Pressable
      ref={triggerRef}
      collapsable={false}
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPressIn={tooltip.onHide}
      onPress={() => {
        tooltip.onHide();
        onPress();
      }}
      onHoverIn={() => {
        setHovered(true);
        tooltip.onHoverIn();
      }}
      onHoverOut={() => {
        setHovered(false);
        tooltip.onHoverOut();
      }}
      style={({ pressed }) => ({
        width: size,
        height: size,
        borderRadius,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: pressed || (hovered && !compact) ? colors.surface2 : undefined,
        opacity: disabled ? 0.45 : 1,
      })}
    >
      <Icon
        name={icon}
        size={14}
        color={hovered && !compact ? colors.foreground : colors.foregroundMuted}
      />
    </Pressable>
  );
}

function FilterChip({
  view,
  label,
  onRemove,
}: {
  view: PluginSidebarViewProps;
  label: string;
  onRemove: () => void;
}) {
  const { t } = useTranslation(sidebarText);
  const [hovered, setHovered] = useState(false);
  const { colors } = view.theme;
  const { microSize } = typography(view);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t("removeFilterAria", { label })}
      onPress={onRemove}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        paddingLeft: 7,
        paddingRight: 5,
        paddingVertical: 2,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: pressed || hovered ? colors.surface2 : colors.surface1,
      })}
    >
      <Text numberOfLines={1} style={{ fontSize: microSize, color: colors.foreground, maxWidth: 120 }}>
        {label}
      </Text>
      <Icon name="X" size={10} color={colors.foregroundMuted} />
    </Pressable>
  );
}

export function Sidebar(view: PluginSidebarViewProps) {
  const { t } = useTranslation(sidebarText);
  const { openSettings } = usePluginBridge();
  const paseo = usePaseo();
  const toast = useToast();
  const searchInputRef = useRef<TextInput>(null);
  const [search, setSearch] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [clearHovered, setClearHovered] = useState(false);
  const [temporary, setTemporary] = useState<string[]>([]);
  const [peekExpanded, setPeekExpanded] = useState<ReadonlySet<string>>(() => new Set());
  const [groupExtras, setGroupExtras] = useState<Record<string, number>>({});
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [renameRequest, setRenameRequest] = useState<RenameRequest | null>(null);
  const [renameProjectRequest, setRenameProjectRequest] = useState<RenameProjectRequest | null>(
    null,
  );
  const [archiveRequest, setArchiveRequest] = useState<ArchiveRequest | null>(null);
  const [removeProjectRequest, setRemoveProjectRequest] = useState<RemoveProjectRequest | null>(
    null,
  );
  const [undoBanner, setUndoBanner] = useState<ArchivedBanner | null>(null);
  const query = search.trim().toLowerCase();
  const settings = useSettings(sidebarState);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const hosts = useHosts();
  const [previousOffline, setPreviousOffline] = useState<ReadonlySet<string>>(() => new Set());
  const offline = offlineHosts(hosts, previousOffline);
  useEffect(() => setPreviousOffline(offline), [offline]);

  useActionHandler("focus-search", () => {
    searchInputRef.current?.focus();
  });

  const labels = useMemo(
    () => new Map(hosts.map((host) => [host.serverId, host.label || host.serverId])),
    [hosts],
  );
  const projects = useProjects({
    orderBy: "displayName",
    groupBy: (p) => [
      { key: p.ref.key, title: p.displayName },
      { key: "root:" + p.ref.key, title: p.rootPath },
    ],
  });
  const projectEntries = useMemo(
    () => projects.filter((g) => !g.key.startsWith("root:")),
    [projects],
  );
  const projectRootPaths = useMemo(() => {
    const map = new Map<string, string>();
    for (const g of projects) {
      if (g.key.startsWith("root:") && g.title) map.set(g.key.slice(5), g.title);
    }
    return map;
  }, [projects]);
  const names = useMemo(
    () => new Map(projectEntries.map((p) => [p.key, p.title])),
    [projectEntries],
  );

  // Gather non-background agents and open terminals per workspace for tree children,
  // provider filtering, provider grouping, and chat-title search.
  const agentGroups = useAgents({
    where: (a) => !a.background,
    orderBy: "createdAt",
    groupBy: (a) => {
      const prov = a.provider.toLowerCase();
      const active =
        a.status === "running" ||
        a.status === "initializing" ||
        (a.pendingPermissions?.length ?? 0) > 0;
      return [
        { key: "ws:" + a.workspace.key, title: a.workspace.key },
        { key: "prov:" + a.workspace.key + ":" + prov, title: a.provider },
        ...(active ? [{ key: "aprov:" + a.workspace.key, title: prov }] : []),
        ...(a.title ? [{ key: "title:" + a.workspace.key + ":" + a.id, title: a.title }] : []),
      ];
    },
  });
  const { agentsByWorkspace, workspaceAgentInfo, availableProviders } = useMemo(() => {
    const byWs = new Map<string, AgentRef[]>();
    const providersByWs = new Map<string, Set<string>>();
    const activeProvByWs = new Map<string, string>();
    const titlesByWs = new Map<string, string[]>();
    const allProviders = new Set<string>();
    for (const g of agentGroups) {
      if (g.key.startsWith("ws:")) {
        byWs.set(g.key.slice(3), [...g.items]);
      } else if (g.key.startsWith("aprov:") && g.title) {
        activeProvByWs.set(g.key.slice(6), g.title.toLowerCase());
      } else if (g.key.startsWith("prov:")) {
        const rest = g.key.slice(5);
        const sep = rest.lastIndexOf(":");
        if (sep > 0) {
          const wsKey = rest.slice(0, sep);
          const prov = g.title || rest.slice(sep + 1);
          if (prov) {
            allProviders.add(prov.toLowerCase());
            let set = providersByWs.get(wsKey);
            if (!set) {
              set = new Set();
              providersByWs.set(wsKey, set);
            }
            set.add(prov.toLowerCase());
          }
        }
      } else if (g.key.startsWith("title:") && g.title) {
        const rest = g.key.slice(6);
        const sep = rest.lastIndexOf(":");
        if (sep > 0) {
          const wsKey = rest.slice(0, sep);
          let arr = titlesByWs.get(wsKey);
          if (!arr) {
            arr = [];
            titlesByWs.set(wsKey, arr);
          }
          arr.push(g.title);
        }
      }
    }
    const info = new Map<string, WorkspaceAgentInfo>();
    const keys = new Set([...providersByWs.keys(), ...titlesByWs.keys()]);
    for (const wsKey of keys) {
      const providers = [...(providersByWs.get(wsKey) ?? [])];
      const primaryProvider = activeProvByWs.get(wsKey) ?? providers[providers.length - 1];
      info.set(wsKey, {
        providers,
        primaryProvider,
        titles: titlesByWs.get(wsKey) ?? [],
      });
    }
    return {
      agentsByWorkspace: byWs,
      workspaceAgentInfo: info,
      availableProviders: [...allProviders].sort(),
    };
  }, [agentGroups]);

  const allProjectWorkspaces = useWorkspaces({
    groupBy: (w) => (w.project ? w.project.key : []),
  });
  const totalWorkspacesByProject = useMemo(
    () => new Map(allProjectWorkspaces.map((g) => [g.key, g.items.length])),
    [allProjectWorkspaces],
  );

  const terminalGroups = useTerminals({
    groupBy: (t) => ({ key: t.workspace.key, title: t.workspace.key }),
  });
  const terminalsByWorkspace = useMemo(
    () => new Map<string, readonly TerminalRef[]>(terminalGroups.map((g) => [g.key, g.items])),
    [terminalGroups],
  );

  const groups = useWorkspaces({
    where:
      settings.status === "ready"
        ? workspaceFilter(settings.values, query, labels, names, workspaceAgentInfo, t("noProject"))
        : () => false,
    orderBy:
      settings.status === "ready" ? workspaceOrder(effectiveSort(settings.values)) : undefined,
    groupBy:
      settings.status === "ready"
        ? membershipsFor(effectiveSort(settings.values))
        : memberships,
  });
  const { sm, microSize, metaLine } = typography(view);
  const { colors } = view.theme;
  const compact = view.layout.compact;

  const dismissUndo = useCallback(() => setUndoBanner(null), []);

  if (settings.status === "loading") {
    return (
      <View style={{ flex: 1, paddingHorizontal: 16, paddingTop: 12 }}>
        <Text style={{ fontSize: sm, lineHeight: metaLine, color: colors.foregroundMuted }}>
          {t("loadingSettings")}
        </Text>
      </View>
    );
  }
  if (settings.status !== "ready") {
    return (
      <View style={{ flex: 1, padding: 16, gap: 8 }}>
        <Text style={{ fontSize: sm, lineHeight: metaLine, color: colors.statusDanger }}>
          {settings.error}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("reloadSettingsAria")}
          onPress={() => void settings.reload()}
          style={({ pressed }) => ({
            alignSelf: "flex-start",
            paddingHorizontal: 10,
            paddingVertical: 6,
            borderRadius: 6,
            backgroundColor: pressed ? colors.surface2 : colors.surface1,
          })}
        >
          <Text style={{ fontSize: sm, color: colors.foreground }}>{t("retry")}</Text>
        </Pressable>
      </View>
    );
  }

  const options = settings.values;
  const appearance = typography(view, options);
  const { tree, pinned, statuses, lensSections } = buildTree(
    hosts,
    projectEntries,
    groups,
    query,
    options,
    {
      noProject: t("noProject"),
      noProvider: t("noProvider"),
      noLabel: t("noLabel"),
      statusLabel: (indicator) => t(INDICATOR_LABEL_KEY[indicator]),
      dateLabel: (bucket) => t(DATE_BUCKET_LABEL_KEY[bucket]),
    },
    workspaceAgentInfo,
  );
  const crossHostLens = isCrossHostGrouping(options.grouping);
  const statusCounts = new Map<Indicator, number>();
  for (const status of statuses.values()) {
    statusCounts.set(status, (statusCounts.get(status) ?? 0) + 1);
  }
  const { hostIcons } = options;
  const filtered = hasFilters(options);
  const hostIconMap = new Map(
    hosts.map((host) => [host.serverId, resolveHostLucideIcon(host, hostIcons)]),
  );
  const collapsed = new Set(query ? temporary : options.collapsed);
  const expandedWorkspaces = new Set(options.expandedWorkspaces);
  const pinnedHostSet = new Set(options.pinnedHosts);
  const pinnedProjectSet = new Set(options.pinnedProjects);
  const busy = !query && settings.saving;

  function updateSettings(build: (current: SidebarState) => Partial<SidebarState>) {
    const latest = settingsRef.current;
    if (latest.status !== "ready" || latest.saving) return;
    const patch = build(latest.values);
    void latest.save({ ...latest.values, ...patch }, latest.revision);
  }
  function change(patch: Partial<SidebarState>) {
    updateSettings(() => patch);
  }
  function changeCollapsed(next: string[]) {
    if (query) setTemporary(next);
    else change({ collapsed: next });
  }
  function toggle(key: string) {
    const next = new Set(collapsed);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    changeCollapsed([...next]);
  }
  function togglePeek(key: string) {
    setPeekExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }
  function toggleHost(node: (typeof tree)[number]) {
    setPeekExpanded((prev) => {
      if (!prev.size) return prev;
      const next = new Set(prev);
      for (const child of node.children) next.delete(child.key);
      return next.size === prev.size ? prev : next;
    });
    toggle(node.key);
  }
  function toggleWorkspaceExpand(wsKey: string) {
    const next = new Set(expandedWorkspaces);
    if (next.has(wsKey)) next.delete(wsKey);
    else next.add(wsKey);
    change({ expandedWorkspaces: [...next] });
  }
  function collapseAll() {
    const keys = new Set(collapsed);
    if (pinned.length) keys.add("pinned");
    for (const node of tree) {
      keys.add(node.key);
      for (const child of node.children) keys.add(child.key);
    }
    for (const section of lensSections) {
      keys.add(section.key);
      for (const child of section.children) keys.add(child.key);
    }
    setPeekExpanded(new Set());
    if (query) setTemporary([...keys]);
    else change({ collapsed: [...keys], expandedWorkspaces: [] });
  }
  function expandAll() {
    setPeekExpanded(new Set());
    changeCollapsed([]);
  }
  function updateSearch(value: string) {
    setSearch(value);
    setTemporary([]);
  }
  function clearFilters() {
    change({
      statusFilters: [],
      providerFilters: [],
      hostFilters: [],
      projectFilters: [],
      labelFilters: [],
    });
  }

  const hostIds = tree.map((node) => node.host.serverId);
  const pinnedIds = hostIds.filter((id) => pinnedHostSet.has(id));
  const regularIds = hostIds.filter((id) => !pinnedHostSet.has(id));
  const sortTimestamps = new Map<string, number>();
  for (const group of groups) {
    if (group.key.startsWith("ts:") && group.title) {
      const ts = Number(group.title);
      if (Number.isFinite(ts)) sortTimestamps.set(group.key.slice(3), ts);
    }
  }
  function anchorFor(refs: readonly WorkspaceRef[]): number {
    let max = Date.now();
    for (const ref of refs) {
      const ts = sortTimestamps.get(ref.key);
      if (ts !== undefined && ts > max) max = ts;
    }
    return max;
  }

  function hostOrdering(serverId: string) {
    const isPinnedHost = pinnedHostSet.has(serverId);
    const band = isPinnedHost ? pinnedIds : regularIds;
    const field = isPinnedHost ? "pinnedHosts" : "hostOrder";
    function move(source: string, delta: number) {
      const next = moveInOrder(options[field], band, source, delta);
      if (isPinnedHost) {
        change({ pinnedHosts: next });
      } else {
        change({
          hostOrder: next,
          hostOrderUpdatedAt: anchorFor(tree.flatMap((n) => n.items)),
        });
      }
    }
    return { isPinnedHost, band, move };
  }

  function openHostMenu(
    node: (typeof tree)[number],
    x: number,
    y: number,
  ) {
    const serverId = node.host.serverId;
    const { isPinnedHost, band, move } = hostOrdering(serverId);
    const bandIndex = band.indexOf(serverId);
    const items: ContextMenuItem[] = [
      {
        id: "pin-host",
        label: isPinnedHost ? t("unpinHost") : t("pinHost"),
        icon: isPinnedHost ? "PinOff" : "Pin",
        onPress: () => {
          const next = isPinnedHost
            ? options.pinnedHosts.filter((id) => id !== serverId)
            : [...options.pinnedHosts, serverId];
          change({ pinnedHosts: next });
        },
      },
    ];
    if (band.length > 1) {
      const moveHost = (delta: number) => move(serverId, delta);
      items.push(
        {
          id: "move-host-up",
          label: t("moveUp"),
          icon: "ArrowUp",
          disabled: bandIndex <= 0,
          onPress: () => moveHost(-1),
        },
        {
          id: "move-host-down",
          label: t("moveDown"),
          icon: "ArrowDown",
          disabled: bandIndex < 0 || bandIndex >= band.length - 1,
          onPress: () => moveHost(1),
        },
      );
    }
    const childKeys = node.children.map((c) => c.key);
    const hostWsKeySet = new Set(node.items.map((ref) => ref.key));
    const anyChildExpanded =
      childKeys.some((k) => !collapsed.has(k)) ||
      [...expandedWorkspaces].some((k) => hostWsKeySet.has(k));
    const anyChildCollapsed = collapsed.has(node.key) || childKeys.some((k) => collapsed.has(k));

    if (childKeys.length > 0 || anyChildExpanded) {
      let addedSep = false;
      if (anyChildExpanded) {
        items.push({
          id: "collapse-host-children",
          label: t("collapseHostChildren"),
          icon: "ChevronsDownUp",
          separatorBefore: true,
          onPress: () => {
            if (query) {
              const next = new Set(collapsed);
              for (const k of childKeys) next.add(k);
              setTemporary([...next]);
              return;
            }
            updateSettings((cur) => {
              const nextCollapsed = new Set(cur.collapsed);
              // Keep the host header open so the user sees its sub-groups collapsed cleanly.
              nextCollapsed.delete(node.key);
              for (const k of childKeys) nextCollapsed.add(k);
              const nextExpandedWs = cur.expandedWorkspaces.filter((k) => !hostWsKeySet.has(k));
              return { collapsed: [...nextCollapsed], expandedWorkspaces: nextExpandedWs };
            });
          },
        });
        addedSep = true;
      }
      if (anyChildCollapsed) {
        items.push({
          id: "expand-host-children",
          label: t("expandHostChildren"),
          icon: "ChevronsUpDown",
          separatorBefore: !addedSep,
          onPress: () => {
            if (query) {
              const next = new Set(collapsed);
              next.delete(node.key);
              for (const k of childKeys) next.delete(k);
              setTemporary([...next]);
              return;
            }
            updateSettings((cur) => {
              const nextCollapsed = new Set(cur.collapsed);
              nextCollapsed.delete(node.key);
              for (const k of childKeys) nextCollapsed.delete(k);
              return { collapsed: [...nextCollapsed] };
            });
          },
        });
      }
    }
    if (openSettings) {
      items.push({
        id: "host-icon-settings",
        label: t("hostIconSettings"),
        icon: "SlidersHorizontal",
        separatorBefore: true,
        onPress: () => openSettings("host-icons"),
      });
    }
    setContextMenu({ title: node.title, x, y, items });
  }

  function projectOrdering(
    hostId: string,
    siblings: readonly (typeof tree)[number]["children"][number][],
    key: string,
  ) {
    const isPinnedProj = pinnedProjectSet.has(key);
    const band = siblings
      .filter(s => s.project && pinnedProjectSet.has(s.project.key) === isPinnedProj)
      .map(s => s.project!.key);
    function move(source: string, delta: number) {
      if (isPinnedProj) {
        change({ pinnedProjects: moveInOrder(options.pinnedProjects, band, source, delta) });
      } else {
        const next = moveInOrder(options.projectOrder[hostId] ?? [], band, source, delta);
        change({
          projectOrder: { ...options.projectOrder, [hostId]: next },
          projectOrderUpdatedAt: {
            ...options.projectOrderUpdatedAt,
            [hostId]: anchorFor(siblings.flatMap((s) => s.items)),
          },
        });
      }
    }
    return { isPinnedProj, band, move };
  }

  function togglePinProject(projKey: string) {
    const isPinnedProj = pinnedProjectSet.has(projKey);
    const next = isPinnedProj
      ? options.pinnedProjects.filter((k) => k !== projKey)
      : [...options.pinnedProjects, projKey];
    change({ pinnedProjects: next });
  }

  function hideProject(projKey: string, title: string) {
    if (!options.hiddenProjects.includes(projKey)) {
      change({ hiddenProjects: [...options.hiddenProjects, projKey] });
      toast.show(t("hiddenProjectToast", { title }));
    }
  }

  function requestRenameProject(project: ProjectRef, title: string) {
    setRenameProjectRequest({
      ref: project,
      currentTitle: title,
      rootPath: projectRootPaths.get(project.key),
    });
  }

  function openProjectMenu(
    hostId: string,
    siblings: readonly (typeof tree)[number]["children"][number][],
    section: (typeof tree)[number]["children"][number],
    x: number,
    y: number,
  ) {
    const project: ProjectRef | undefined = section.project;
    if (!project) return;
    const projKey = project.key;
    const { isPinnedProj, band, move } = projectOrdering(hostId, siblings, projKey);
    const bandIndex = band.indexOf(projKey);
    const unreadItems = section.items.filter((ref) => {
      const st = statuses.get(ref.key);
      return st === "attention" || st === "needs_input";
    });
    const rootPath = projectRootPaths.get(projKey);

    const items: ContextMenuItem[] = [
      {
        id: "new-ws",
        label: t("newWorkspace"),
        icon: "Plus",
        onPress: () => view.navigation.openProject(project),
      },
      {
        id: "pin-project",
        label: isPinnedProj ? t("unpinProject") : t("pinProject"),
        icon: isPinnedProj ? "PinOff" : "Pin",
        onPress: () => togglePinProject(projKey),
      },
      {
        id: "rename-project",
        label: t("rename"),
        icon: "Pencil",
        onPress: () => requestRenameProject(project, section.title),
      },
    ];
    if (band.length > 1) {
      const moveProject = (delta: number) => move(projKey, delta);
      items.push(
        {
          id: "move-proj-up",
          label: t("moveUp"),
          icon: "ArrowUp",
          disabled: bandIndex <= 0,
          onPress: () => moveProject(-1),
        },
        {
          id: "move-proj-down",
          label: t("moveDown"),
          icon: "ArrowDown",
          disabled: bandIndex < 0 || bandIndex >= band.length - 1,
          onPress: () => moveProject(1),
        },
      );
    }
    if (unreadItems.length > 0) {
      items.push({
        id: "mark-proj-read",
        label: t("markAllRead", { count: unreadItems.length }),
        icon: "CheckCheck",
        separatorBefore: true,
        onPress: () => {
          void Promise.allSettled(
            unreadItems.map((ref) => paseo.workspaces.ref(ref).clearAttention()),
          ).then((results) => {
            const failed = results.filter((r) => r.status === "rejected").length;
            const done = results.length - failed;
            if (failed === 0) toast.show(t("markedAsRead"));
            else if (done === 0) toast.error(t("markAllReadFailed"));
            else toast.error(t("markAllReadPartialFail", { done, failed }));
          });
        },
      });
    }
    if (rootPath) {
      items.push({
        id: "copy-proj-path",
        label: t("copyPath"),
        icon: "Copy",
        separatorBefore: unreadItems.length === 0,
        onPress: () => {
          void copyText(rootPath)
            .then(() => toast.show(t("copiedProjectPath")))
            .catch(() => toast.error(t("copyPathFailed")));
        },
      });
    }
    items.push(
      {
        id: "hide-project",
        label: t("hideFromSidebar"),
        icon: "EyeOff",
        separatorBefore: true,
        onPress: () => hideProject(projKey, section.title),
      },
      {
        id: "remove-project",
        label: t("removeProject"),
        icon: "Trash2",
        danger: true,
        onPress: () =>
          setRemoveProjectRequest({
            ref: project,
            title: section.title,
            workspaceCount: totalWorkspacesByProject.get(projKey) ?? section.items.length,
          }),
      },
    );
    setContextMenu({ title: section.title, x, y, items });
  }

  // Depth cues: projects sit one step in from the host, and workspaces hang off a guide line
  // dropped from the project icon's center.
  const projectIndent = 10;
  const railX = projectIndent + 16;
  function railed(children: ReactNode) {
    return (
      <View style={{ paddingLeft: railX + 6 }}>
        <View
          pointerEvents="none"
          style={{ position: "absolute", left: railX, top: 0, bottom: 2, width: 1, backgroundColor: colors.border }}
        />
        {children}
      </View>
    );
  }

  function workspaceRows(
    scope: string | null,
    refs: readonly WorkspaceRef[],
    rowContext?: { showHost?: boolean; showProject?: boolean },
  ) {
    const band = refs.map(ref => ref.key);
    function move(source: string, delta: number) {
      if (!scope) return;
      const saved = options.workspaceOrders[scope] ?? [];
      const next = moveInOrder(saved, band, source, delta);
      if (scope === "pinned") {
        change({
          workspaceOrders: { ...options.workspaceOrders, [scope]: next },
        });
      } else {
        change({
          workspaceOrders: { ...options.workspaceOrders, [scope]: next },
          workspaceOrderUpdatedAt: { ...options.workspaceOrderUpdatedAt, [scope]: anchorFor(refs) },
        });
      }
    }
    const order = scope && !settings.saving && band.length > 1 ? { band, move } : undefined;
    return refs.map((reference, index) => (
      <SortableRow key={scope ? `${scope}:${reference.key}` : reference.key} id={reference.key} order={order}>
        <WorkspaceRow
          view={view}
          reference={reference}
          options={options}
          pinned={scope === "pinned"}
          showHostContext={rowContext?.showHost}
          showProjectContext={rowContext?.showProject}
          hostLabel={labels.get(reference.hostId) || reference.hostId}
          hostIcon={hostIconMap.get(reference.hostId)}
          agents={agentsByWorkspace.get(reference.key)}
          terminals={terminalsByWorkspace.get(reference.key)}
          expanded={expandedWorkspaces.has(reference.key)}
          onToggleExpand={() => toggleWorkspaceExpand(reference.key)}
          onContextMenu={(menu) => {
            if (!order) return setContextMenu(menu);
            const actions = ([-1, 1] as const).map(delta => ({
              id: delta < 0 ? "move-ws-up" : "move-ws-down",
              label: delta < 0 ? t("moveUp") : t("moveDown"),
              icon: delta < 0 ? "ArrowUp" : "ArrowDown",
              disabled: !band[index + delta],
              onPress: () => move(reference.key, delta),
            }));
            setContextMenu({ ...menu, items: [...menu.items.slice(0, 1), ...actions, ...menu.items.slice(1)] });
          }}
          onRename={setRenameRequest}
          onArchive={setArchiveRequest}
        />
      </SortableRow>
    ));
  }

  const systems = new Map<string, string>();
  if (options.showOperatingSystem) {
    for (const project of projectEntries) {
      const system = inferSystem(projectRootPaths.get(project.key) ?? "");
      if (!system) continue;
      const id = project.items[0].hostId;
      systems.set(id, systems.has(id) && systems.get(id) !== system ? "unknown" : system);
    }
    for (const [id, system] of Object.entries(options.hostSystems)) systems.set(id, system);
  }
  const hasPinned = pinned.length > 0;
  const activeWsKey = view.active.workspace?.key ?? null;
  const visiblePins = collapsed.has("pinned") ? [] : pinned;

  // Build active filter chips for quick inspection and one-click removal.
  const filterChips: { key: string; label: string; remove: () => void }[] = [];
  for (const s of options.statusFilters) {
    filterChips.push({
      key: "st:" + s,
      label: t(INDICATOR_LABEL_KEY[s]),
      remove: () => change({ statusFilters: options.statusFilters.filter((v) => v !== s) }),
    });
  }
  for (const p of options.providerFilters) {
    filterChips.push({
      key: "pr:" + p,
      label: formatProviderName(p),
      remove: () => change({ providerFilters: options.providerFilters.filter((v) => v !== p) }),
    });
  }
  for (const h of options.hostFilters) {
    filterChips.push({
      key: "ho:" + h,
      label: labels.get(h) || h,
      remove: () => change({ hostFilters: options.hostFilters.filter((v) => v !== h) }),
    });
  }
  for (const pr of options.projectFilters) {
    filterChips.push({
      key: "pj:" + pr,
      label: pr === "" ? t("noProject") : names.get(pr) || pr,
      remove: () => change({ projectFilters: options.projectFilters.filter((v) => v !== pr) }),
    });
  }
  for (const lb of options.labelFilters) {
    filterChips.push({
      key: "lb:" + lb,
      label: lb === "" ? t("noLabel") : `#${lb}`,
      remove: () => change({ labelFilters: options.labelFilters.filter((v) => v !== lb) }),
    });
  }

  const pillSearch = options.searchBarShape === "pill";
  const searchButtonRadius = pillSearch ? 999 : 6;

  return (
    <TooltipProvider view={view}>
      <View
        style={{
          paddingHorizontal: 8,
          paddingTop: 6,
          paddingBottom: 4,
          gap: 4,
        }}
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 6,
            minHeight: compact ? 38 : 34,
            paddingLeft: pillSearch ? 12 : 9,
            paddingRight: pillSearch ? 5 : 4,
            borderRadius: pillSearch ? 999 : 8,
            backgroundColor: searchFocused ? colors.surface0 : colors.surface1,
            borderWidth: 1,
            borderColor: searchFocused ? withAlpha(colors.accent, 0.55) : colors.border,
          }}
        >
          <Icon
            name="Search"
            size={14}
            color={searchFocused ? colors.foreground : colors.foregroundMuted}
          />
          <TextInput
            ref={searchInputRef}
            value={search}
            onChangeText={updateSearch}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setSearchFocused(false)}
            onKeyPress={({ nativeEvent }) => {
              if (nativeEvent.key !== "Escape") return;
              if (search) updateSearch("");
              else searchInputRef.current?.blur();
            }}
            accessibilityLabel={t("searchAria")}
            placeholder={t("searchPlaceholder")}
            placeholderTextColor={colors.foregroundMuted}
            autoCorrect={false}
            autoCapitalize="none"
            selectionColor={colors.accent}
            style={{
              flex: 1,
              minWidth: 0,
              fontSize: appearance.searchSize,
              lineHeight: appearance.searchLine,
              color: colors.foreground,
              paddingVertical: compact ? 6 : 4,
              // Chrome's focus ring uses outline-style: auto, which ignores width.
              ...(Platform.OS === "web" ? ({ outlineStyle: "none" } as object) : null),
            }}
          />
          {!!search && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("searchClearAria")}
              onPress={() => updateSearch("")}
              onHoverIn={() => setClearHovered(true)}
              onHoverOut={() => setClearHovered(false)}
              style={({ pressed }) => ({
                width: 20,
                height: 20,
                borderRadius: searchButtonRadius,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: pressed || clearHovered ? colors.surface2 : undefined,
              })}
            >
              <Icon
                name="X"
                size={12}
                color={clearHovered ? colors.foreground : colors.foregroundMuted}
              />
            </Pressable>
          )}
          <View
            style={{
              width: 1,
              height: 15,
              backgroundColor: colors.border,
              marginHorizontal: 1,
            }}
          />
          <View style={{ flexDirection: "row", alignItems: "center", gap: 2 }}>
            <IconButton
              view={view}
              icon="ChevronsDownUp"
              label={t("collapseAll")}
              disabled={busy}
              borderRadius={searchButtonRadius}
              onPress={collapseAll}
            />
            <IconButton
              view={view}
              icon="ChevronsUpDown"
              label={t("expandAll")}
              disabled={busy}
              borderRadius={searchButtonRadius}
              onPress={expandAll}
            />
            <ViewOptions
              view={view}
              options={options}
              hosts={labels}
              icons={hostIconMap}
              projects={projectEntries}
              providers={availableProviders}
              statusCounts={statusCounts}
              saving={settings.saving}
              buttonRadius={searchButtonRadius}
              change={change}
            />
          </View>
        </View>

        {filterChips.length > 0 && (
          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              alignItems: "center",
              gap: 4,
              paddingHorizontal: 2,
              paddingTop: 2,
            }}
          >
            {filterChips.map((chip) => (
              <FilterChip key={chip.key} view={view} label={chip.label} onRemove={chip.remove} />
            ))}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("clearAllFiltersAria")}
              onPress={clearFilters}
              style={{ paddingHorizontal: 4, paddingVertical: 2 }}
            >
              <Text style={{ fontSize: microSize, color: colors.accent }}>{t("reset")}</Text>
            </Pressable>
          </View>
        )}

        {settings.saveError && (
          <Text
            style={{
              fontSize: microSize,
              lineHeight: 14,
              color: colors.statusDanger,
              paddingHorizontal: 6,
            }}
          >
            {settings.saveError}
          </Text>
        )}
      </View>

      <ScrollView
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: 16 }}
      >
        {hasPinned && (
          <View style={{ paddingBottom: visiblePins.length ? appearance.sectionGap : 0 }}>
            <SectionHeader
              view={view}
              options={options}
              section={{ key: "pinned", title: t("pinned"), items: pinned }}
              iconName="Pin"
              ruled
              expanded={!collapsed.has("pinned")}
              disabled={busy}
              toggle={() => toggle("pinned")}
              statuses={statuses}
            />
            {visiblePins.length > 0 && (
              <View style={{ paddingHorizontal: 8, paddingTop: 2 }}>
                {workspaceRows("pinned", visiblePins)}
              </View>
            )}
          </View>
        )}

        {crossHostLens &&
          lensSections.map((section) => {
            const expanded = !collapsed.has(section.key);
            const dateIcon = (bucket?: DateBucket) =>
              bucket === "today" ? "Clock" : bucket === "older" ? "Archive" : "Calendar";
            const iconName =
              options.grouping === "provider"
                ? "Bot"
                : options.grouping === "date"
                  ? dateIcon(section.dateBucket)
                  : options.grouping === "status"
                    ? "CircleDashed"
                    : "Tag";
            const leading =
              options.grouping === "provider" && section.provider ? (
                <ProviderIcon provider={section.provider} size={16} />
              ) : options.grouping === "status" && section.indicator ? (
                <StatusGlyph status={section.indicator} view={view} />
              ) : undefined;
            return (
              <View
                key={section.key}
                style={{ paddingBottom: expanded ? appearance.sectionGap : 0 }}
              >
                <SectionHeader
                  view={view}
                  options={options}
                  section={section}
                  iconName={iconName}
                  leading={leading}
                  ruled={false}
                  expanded={expanded}
                  disabled={busy}
                  toggle={() => toggle(section.key)}
                  statuses={statuses}
                />
                {expanded && section.children.length > 0 && (
                  <View style={{ paddingHorizontal: 8, paddingTop: 2 }}>
                    {section.children.map((child) => {
                      const projectExpanded = !collapsed.has(child.key);
                      const extra = groupExtras[child.key] ?? 0;
                      const capped =
                        projectExpanded && !query && options.maxRowsPerGroup > 0
                          ? capGroupRows(
                              child.items,
                              options.maxRowsPerGroup,
                              extra,
                              statuses,
                              activeWsKey,
                            )
                          : { visible: child.items, hiddenCount: 0 };
                      const project = child.project;
                      return (
                        <View
                          key={child.key}
                          style={{
                            paddingBottom:
                              projectExpanded && child.items.length > 0
                                ? appearance.projectGap
                                : 2,
                          }}
                        >
                          <View style={{ marginLeft: projectIndent }}>
                            <ProjectHeader
                              view={view}
                              options={options}
                              section={child}
                              pinned={Boolean(project && pinnedProjectSet.has(project.key))}
                              expanded={projectExpanded}
                              disabled={busy}
                              toggle={() => toggle(child.key)}
                              statuses={statuses}
                              onTogglePin={project ? () => togglePinProject(project.key) : undefined}
                              onRename={
                                project ? () => requestRenameProject(project, child.title) : undefined
                              }
                              onHide={project ? () => hideProject(project.key, child.title) : undefined}
                              onContextMenu={
                                project
                                  ? (x, y) =>
                                      openProjectMenu(
                                        project.hostId,
                                        section.children.filter(
                                          (c) => c.project?.hostId === project.hostId,
                                        ),
                                        child,
                                        x,
                                        y,
                                      )
                                  : undefined
                              }
                            />
                          </View>
                          {projectExpanded &&
                            child.items.length > 0 &&
                            railed(
                              <>
                                {workspaceRows(child.key, capped.visible, {
                                  showHost: hosts.length > 1,
                                  showProject: false,
                                })}
                                <GroupMoreRow
                                  view={view}
                                  options={options}
                                  hiddenCount={capped.hiddenCount}
                                  expandedExtra={extra > 0}
                                  onMore={() =>
                                    setGroupExtras((prev) => ({
                                      ...prev,
                                      [child.key]:
                                        (prev[child.key] ?? 0) +
                                        Math.max(5, options.maxRowsPerGroup),
                                    }))
                                  }
                                  onLess={() =>
                                    setGroupExtras((prev) => {
                                      const next = { ...prev };
                                      delete next[child.key];
                                      return next;
                                    })
                                  }
                                />
                              </>,
                            )}
                        </View>
                      );
                    })}
                  </View>
                )}
              </View>
            );
          })}

        {!crossHostLens &&
          tree.map((node) => {
          const order = hostOrdering(node.host.serverId);
          const hostExpanded = !collapsed.has(node.key);
          const hostPeek =
            hostExpanded || !options.keepSelectedVisible ? [] : projectsUnderCollapsedHost(node.children, statuses);
          return (
            <SortableRow key={node.key} id={node.host.serverId} order={settings.saving ? undefined : order}>
              <View
                style={{
                  paddingBottom: hostExpanded || hostPeek.length ? appearance.sectionGap : 0,
                }}
              >
                <SectionHeader
                  view={view}
                  options={options}
                  section={node}
                  system={options.showOperatingSystem ? systems.get(node.host.serverId) ?? "unknown" : undefined}
                  connectionStatus={offline.has(node.host.serverId) ? "offline" : node.host.status}
                  iconName={hostIconMap.get(node.host.serverId) ?? "Server"}
                  pinned={pinnedHostSet.has(node.host.serverId)}
                  ruled={false}
                  expanded={hostExpanded}
                  disabled={busy}
                  toggle={() => toggleHost(node)}
                  statuses={statuses}
                  onContextMenu={(x, y) => openHostMenu(node, x, y)}
                />
                {hostPeek.length > 0 && (
                  <View style={{ paddingHorizontal: 8, paddingTop: 2 }}>
                    {hostPeek.map((child) => {
                      const projectExpanded = peekExpanded.has(child.key);
                      const extra = groupExtras[child.key] ?? 0;
                      const capped =
                        projectExpanded && !query && options.maxRowsPerGroup > 0
                          ? capGroupRows(
                              child.items,
                              options.maxRowsPerGroup,
                              extra,
                              statuses,
                              activeWsKey,
                            )
                          : { visible: child.items, hiddenCount: 0 };
                      return (
                        <View
                          key={child.key}
                          style={{
                            paddingBottom:
                              projectExpanded && child.items.length > 0
                                ? appearance.projectGap
                                : 2,
                          }}
                        >
                          <View style={{ marginLeft: projectIndent }}>
                            <ProjectHeader
                              view={view}
                              options={options}
                              section={child}
                              pinned={Boolean(child.project && pinnedProjectSet.has(child.project.key))}
                              expanded={projectExpanded}
                              disabled={busy}
                              toggle={() => togglePeek(child.key)}
                              statuses={statuses}
                              onTogglePin={
                                child.project ? () => togglePinProject(child.project!.key) : undefined
                              }
                              onRename={
                                child.project
                                  ? () => requestRenameProject(child.project!, child.title)
                                  : undefined
                              }
                              onHide={
                                child.project
                                  ? () => hideProject(child.project!.key, child.title)
                                  : undefined
                              }
                              onContextMenu={(x, y) => openProjectMenu(node.host.serverId, node.children, child, x, y)}
                            />
                          </View>
                          {projectExpanded && child.items.length > 0 && railed(
                            <>
                              {workspaceRows(child.key, capped.visible)}
                              <GroupMoreRow
                                view={view}
                                options={options}
                                hiddenCount={capped.hiddenCount}
                                expandedExtra={extra > 0}
                                onMore={() =>
                                  setGroupExtras((prev) => ({
                                    ...prev,
                                    [child.key]: (prev[child.key] ?? 0) + Math.max(5, options.maxRowsPerGroup),
                                  }))
                                }
                                onLess={() =>
                                  setGroupExtras((prev) => {
                                    const next = { ...prev };
                                    delete next[child.key];
                                    return next;
                                  })
                                }
                              />
                            </>
                          )}
                        </View>
                      );
                    })}
                  </View>
                )}
                {hostExpanded && (
                  <View style={{ paddingHorizontal: 8, paddingTop: 2 }}>
                    {options.grouping === "none" && (
                      <View style={{ marginLeft: projectIndent }}>{workspaceRows(node.key, node.items)}</View>
                    )}
                    {node.children.map((child) => {
                      const projectExpanded = !collapsed.has(child.key);
                      const extra = groupExtras[child.key] ?? 0;
                      const capped =
                        projectExpanded && !query && options.maxRowsPerGroup > 0
                          ? capGroupRows(
                              child.items,
                              options.maxRowsPerGroup,
                              extra,
                              statuses,
                              activeWsKey,
                            )
                          : { visible: child.items, hiddenCount: 0 };
                      const project = child.project;
                      return (
                        <SortableRow
                          key={child.key}
                          id={project?.key ?? child.key}
                          order={project && !settings.saving
                            ? projectOrdering(node.host.serverId, node.children, project.key)
                            : undefined}
                        >
                          <View
                            style={{
                              paddingBottom:
                                projectExpanded && child.items.length > 0
                                  ? appearance.projectGap
                                  : 2,
                            }}
                          >
                            <View style={{ marginLeft: projectIndent }}>
                              <ProjectHeader
                                view={view}
                                options={options}
                                section={child}
                                pinned={Boolean(child.project && pinnedProjectSet.has(child.project.key))}
                                expanded={projectExpanded}
                                disabled={busy}
                                toggle={() => toggle(child.key)}
                                statuses={statuses}
                                onTogglePin={
                                  child.project
                                    ? () => togglePinProject(child.project!.key)
                                    : undefined
                                }
                                onRename={
                                  child.project
                                    ? () => requestRenameProject(child.project!, child.title)
                                    : undefined
                                }
                                onHide={
                                  child.project
                                    ? () => hideProject(child.project!.key, child.title)
                                    : undefined
                                }
                                onContextMenu={
                                  child.project
                                    ? (x, y) => openProjectMenu(node.host.serverId, node.children, child, x, y)
                                    : undefined
                                }
                              />
                            </View>
                            {projectExpanded && child.items.length > 0 && railed(
                              <>
                                {workspaceRows(child.key, capped.visible)}
                                <GroupMoreRow
                                  view={view}
                                  options={options}
                                  hiddenCount={capped.hiddenCount}
                                  expandedExtra={extra > 0}
                                  onMore={() =>
                                    setGroupExtras((prev) => ({
                                      ...prev,
                                      [child.key]: (prev[child.key] ?? 0) + Math.max(5, options.maxRowsPerGroup),
                                    }))
                                  }
                                  onLess={() =>
                                    setGroupExtras((prev) => {
                                      const next = { ...prev };
                                      delete next[child.key];
                                      return next;
                                    })
                                  }
                                />
                              </>
                            )}
                          </View>
                        </SortableRow>
                      );
                    })}
                  </View>
                )}
              </View>
            </SortableRow>
          );
        })}

        {!tree.length && !lensSections.length && !hasPinned && (
          <Text
            style={{
              fontSize: sm,
              lineHeight: metaLine,
              color: colors.foregroundMuted,
              paddingHorizontal: 16,
              paddingTop: 12,
            }}
          >
            {query
              ? t("emptySearch")
              : filtered
                ? t("emptyFiltered")
                : t("emptyNoHosts")}
          </Text>
        )}
        {!tree.length && !lensSections.length && !hasPinned && filtered && (
          <Pressable
            accessibilityRole="button"
            disabled={settings.saving}
            onPress={clearFilters}
            style={{ alignSelf: "flex-start", paddingHorizontal: 16, paddingVertical: 8 }}
          >
            <Text style={{ fontSize: sm, color: colors.accent }}>{t("clearFilters")}</Text>
          </Pressable>
        )}
      </ScrollView>

      <UndoArchiveBar view={view} banner={undoBanner} onDismiss={dismissUndo} />

      <ContextMenuHost view={view} menu={contextMenu} onClose={() => setContextMenu(null)} />
      <RenameDialog view={view} request={renameRequest} onClose={() => setRenameRequest(null)} />
      <RenameProjectDialog
        view={view}
        request={renameProjectRequest}
        onClose={() => setRenameProjectRequest(null)}
      />
      <ArchiveDialog
        view={view}
        request={archiveRequest}
        onClose={() => setArchiveRequest(null)}
        onWorkspaceArchived={(ref, title) => setUndoBanner({ ref, title })}
      />
      <RemoveProjectDialog
        view={view}
        request={removeProjectRequest}
        onClose={() => setRemoveProjectRequest(null)}
        onRemoved={(ref) =>
          updateSettings((cur) => ({
            pinnedProjects: cur.pinnedProjects.filter((k) => k !== ref.key),
            hiddenProjects: cur.hiddenProjects.filter((k) => k !== ref.key),
          }))
        }
      />
    </TooltipProvider>
  );
}
