import { type ReactNode, useRef, useState } from "react";
import {
  Platform,
  Pressable,
  Text,
  View,
  type GestureResponderEvent,
  type PointerEvent,
  type ViewStyle,
} from "react-native";
import {
  useAgent,
  usePaseo,
  useTerminal,
  useTranslation,
  useWorkspace,
  type AgentRef,
  type PluginHostSummary,
  type PluginSidebarViewProps as ViewProps,
  type TerminalRef,
  type WorkspaceRef,
} from "@getpaseo/plugin/client";
import { copyText, Icon, ProjectIcon, ProviderIcon, useToast } from "@getpaseo/plugin/client/ui";
import type { SelectionStyle, SidebarState } from "../shared/settings";
import { systemIcon } from "./system-icons";
import { ContextMenuArea, type ContextMenuItem, type ContextMenuState } from "./context-menu";
import type { ArchiveRequest, RenameRequest } from "./dialogs";
import {
  activityTimestamp,
  collapsedProjectStatus,
  agentIndicator,
  formatCompactTimeAgo,
  formatProviderName,
  indicatorOrder,
  indicators,
  resolveAppearance,
  withAlpha,
  workspaceTitle,
  type AppearanceMetrics,
  type Indicator,
  type Section,
} from "./model";
import { INDICATOR_LABEL_KEY, sidebarText, type SidebarMessageKey } from "./strings";
import { useRowDetailCard, useTooltip, type RowDetailLine } from "./tooltip";

export function typography(
  { theme }: ViewProps,
  options?: Pick<SidebarState, "densityPreset" | "fontScale">,
): AppearanceMetrics {
  return resolveAppearance(
    options?.densityPreset ?? "standard",
    options?.fontScale ?? "standard",
    theme.fontSize?.base ?? 14,
    theme.fontSize?.sm ?? 12,
  );
}

export function selectionVisual(
  colors: ViewProps["theme"]["colors"],
  style: SelectionStyle,
): { backgroundColor: string; borderColor: string; barColor?: string } {
  if (style === "accent-bar") {
    return {
      backgroundColor: withAlpha(colors.accent, 0.16),
      borderColor: "transparent",
      barColor: colors.accent,
    };
  }
  if (style === "accent-fill") {
    return {
      backgroundColor: withAlpha(colors.accent, 0.26),
      borderColor: withAlpha(colors.accent, 0.55),
    };
  }
  return {
    backgroundColor: colors.surface2,
    borderColor: withAlpha(colors.foreground, 0.12),
  };
}

const connectionLabelKeys: Record<PluginHostSummary["status"], SidebarMessageKey> = {
  online: "connectionOnline",
  connecting: "connectionConnecting",
  idle: "connectionIdle",
  offline: "connectionOffline",
  error: "connectionOffline",
};

function activeStatusCounts(
  items: readonly WorkspaceRef[],
  statuses: ReadonlyMap<string, Indicator>,
) {
  const counts = new Map<Indicator, number>();
  for (const ref of items) {
    const status = statuses.get(ref.key);
    if (status && status !== "done") counts.set(status, (counts.get(status) ?? 0) + 1);
  }
  const active = indicatorOrder.filter((key) => key !== "done" && counts.has(key));
  return { counts, active };
}

export function StatusGlyph({
  status,
  view,
  size = "row",
}: {
  status: Indicator;
  view: ViewProps;
  size?: "row" | "badge";
}) {
  const { colors } = view.theme;
  const color = colors[indicators[status].color];
  if (status === "needs_input") {
    return <Icon name="CircleAlert" size={size === "row" ? 13 : 11} color={color} />;
  }
  if (status === "failed") {
    return <Icon name="CircleX" size={size === "row" ? 13 : 11} color={color} />;
  }
  if (status === "waiting") {
    return <Icon name="Clock" size={size === "row" ? 12 : 10} color={color} />;
  }
  if (status === "running") {
    const dim = size === "row" ? 8 : 6.5;
    return (
      <View
        style={{
          width: dim,
          height: dim,
          borderRadius: dim / 2,
          borderWidth: 1.5,
          borderColor: color,
        }}
      />
    );
  }
  if (status === "attention") {
    const dim = size === "row" ? 6 : 5;
    return (
      <View
        style={{
          width: dim,
          height: dim,
          borderRadius: dim / 2,
          backgroundColor: color,
        }}
      />
    );
  }
  return (
    <View
      style={{
        width: 5,
        height: 5,
        borderRadius: 2.5,
        backgroundColor: colors.foregroundMuted,
        opacity: 0.34,
      }}
    />
  );
}

function StatusSummary({
  view,
  active,
  counts,
  microSize,
}: {
  view: ViewProps;
  active: readonly Indicator[];
  counts: ReadonlyMap<Indicator, number>;
  microSize: number;
}) {
  const { colors } = view.theme;
  if (active.length === 0) return null;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexShrink: 0 }}>
      {active.map((key) => (
        <View key={key} style={{ flexDirection: "row", alignItems: "center", gap: 3 }}>
          <StatusGlyph status={key} view={view} size="badge" />
          <Text
            style={{
              fontSize: microSize,
              lineHeight: 14,
              color: colors[indicators[key].color],
              fontWeight: "500",
              fontVariant: ["tabular-nums"],
            }}
          >
            {counts.get(key)}
          </Text>
        </View>
      ))}
    </View>
  );
}

function MiniActionButton({
  view,
  icon,
  label,
  danger,
  active,
  onPress,
}: {
  view: ViewProps;
  icon: string;
  label: string;
  danger?: boolean;
  active?: boolean;
  onPress: () => void;
}) {
  const [hovered, setHovered] = useState(false);
  const triggerRef = useRef<View>(null);
  const { colors } = view.theme;
  const compact = view.layout.compact;
  const tooltip = useTooltip(label, triggerRef, { disabled: compact });
  const color = danger
    ? hovered
      ? colors.statusDanger
      : colors.foregroundMuted
    : active
      ? colors.accent
      : hovered
        ? colors.foreground
        : colors.foregroundMuted;
  return (
    <Pressable
      ref={triggerRef}
      collapsable={false}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={2}
      onHoverIn={() => {
        setHovered(true);
        tooltip.onHoverIn();
      }}
      onHoverOut={() => {
        setHovered(false);
        tooltip.onHoverOut();
      }}
      onPressIn={tooltip.onHide}
      onPress={() => {
        tooltip.onHide();
        onPress();
      }}
      style={({ pressed }) => ({
        width: 22,
        height: 22,
        borderRadius: 5,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: pressed || hovered ? colors.surface2 : undefined,
      })}
    >
      <Icon name={icon} size={13} color={color} />
    </Pressable>
  );
}

/**
 * Section-level header for Pinned and each Host, matching Paseo's SidebarSectionHeader:
 * hairline top rule, muted 12pt label on the rows' leading rail, hover brightening.
 */
export function SectionHeader({
  view,
  options,
  section,
  system,
  connectionStatus,
  iconName,
  leading,
  pinned,
  ruled,
  expanded,
  disabled,
  toggle,
  statuses,
  onContextMenu,
}: {
  view: ViewProps;
  options: SidebarState;
  section: Section;
  system?: string;
  connectionStatus?: PluginHostSummary["status"];
  iconName: string;
  leading?: ReactNode;
  pinned?: boolean;
  ruled: boolean;
  expanded: boolean;
  disabled: boolean;
  toggle: () => void;
  statuses: ReadonlyMap<string, Indicator>;
  onContextMenu?: (x: number, y: number) => void;
}) {
  const { t } = useTranslation(sidebarText);
  const [hovered, setHovered] = useState(false);
  const { colors } = view.theme;
  const { headerSize, sm, headerLine, microSize, headerMinHeight } = typography(view, options);
  const { items, title } = section;
  const connectionLabel = connectionStatus && t(connectionLabelKeys[connectionStatus]);
  const systemLabel =
    system === "기타" ? t("systemOther") : system === "unknown" ? t("systemUnknown") : system;
  const offline = connectionStatus === "offline" || connectionStatus === "error";
  const { counts, active } = activeStatusCounts(items, statuses);
  const summary = active.map((key) => `${t(INDICATOR_LABEL_KEY[key])} ${counts.get(key)}`);
  const compact = view.layout.compact;
  const lit = hovered && !compact;
  const tone = lit ? colors.foreground : colors.foregroundMuted;
  const titleTone = offline ? colors.foregroundMuted : colors.foreground;
  const chevron = (
    <View style={{ width: 16, flexShrink: 0, alignItems: "center", justifyContent: "center" }}>
      <Icon name={expanded ? "ChevronDown" : "ChevronRight"} size={14} color={tone} />
    </View>
  );

  return (
    <ContextMenuArea onContextMenu={onContextMenu}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[
          title,
          pinned ? t("pinnedState") : null,
          connectionLabel,
          systemLabel,
          t("countItems", { count: items.length }),
          ...summary,
        ]
          .filter(Boolean)
          .join(", ")}
        accessibilityState={{ expanded, disabled }}
        disabled={disabled}
        onPress={toggle}
        onLongPress={Platform.OS !== "web" && onContextMenu ? () => onContextMenu(24, 120) : undefined}
        onHoverIn={() => setHovered(true)}
        onHoverOut={() => setHovered(false)}
        style={({ pressed }) => ({
          minHeight: compact ? 42 : headerMinHeight,
          paddingLeft: 14,
          paddingRight: 14,
          paddingTop: compact ? 10 : Math.max(6, Math.round((headerMinHeight - headerLine) / 2)),
          paddingBottom: compact ? 7 : Math.max(5, Math.round((headerMinHeight - headerLine) / 2)),
          borderTopWidth: ruled ? 1 : 0,
          borderTopColor: colors.border,
          backgroundColor: pressed ? colors.surface2 : undefined,
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
        })}
      >
        <View
          style={{
            width: 22,
            height: 22,
            opacity: offline ? 0.6 : 1,
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
          }}
        >
          {leading ?? (
            <Icon name={iconName} size={17} color={lit ? colors.foreground : colors.foregroundMuted} />
          )}
        </View>

        <View style={{ flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Text
            numberOfLines={1}
            style={{
              fontSize: headerSize,
              lineHeight: headerLine,
              fontWeight: connectionStatus ? "400" : "600",
              color: titleTone,
              opacity: lit ? 1 : 0.88,
              flexShrink: 1,
            }}
          >
            {title}
          </Text>
          {offline && <Icon name="WifiOff" size={14} color={colors.foregroundMuted} />}
          {pinned && (
            <View style={{ flexShrink: 0 }}>
              <Icon name="Pin" size={12} color={colors.accent} />
            </View>
          )}
          {connectionStatus && chevron}
        </View>

        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexShrink: 0 }}>
          <StatusSummary view={view} active={active} counts={counts} microSize={microSize} />
          {system && (
            <View
              accessible
              accessibilityLabel={systemLabel}
              style={{ width: 20, flexShrink: 0, alignItems: "center", opacity: offline ? 0.6 : 1 }}
            >
              <Icon icon={systemIcon(system)} size={15} color={colors.foregroundMuted} />
            </View>
          )}
          <Text
            style={{
              minWidth: 22,
              textAlign: "right",
              fontSize: sm,
              lineHeight: 16,
              color: colors.foregroundMuted,
              opacity: lit ? 0.9 : 0.65,
              fontVariant: ["tabular-nums"],
            }}
          >
            {items.length}
          </Text>
          {!connectionStatus && chevron}
        </View>
      </Pressable>
    </ContextMenuArea>
  );
}

/**
 * Project group header matching Paseo's SidebarGroupHeader:
 * shares the rows' left edge (no indent), 13pt muted medium title, trailing + and chevron.
 */
export function ProjectHeader({
  view,
  options,
  section,
  pinned,
  expanded,
  disabled,
  toggle,
  statuses,
  onTogglePin,
  onRename,
  onHide,
  onContextMenu,
}: {
  view: ViewProps;
  options: SidebarState;
  section: Section;
  pinned?: boolean;
  expanded: boolean;
  disabled: boolean;
  toggle: () => void;
  statuses: ReadonlyMap<string, Indicator>;
  onTogglePin?: () => void;
  onRename?: () => void;
  onHide?: () => void;
  onContextMenu?: (x: number, y: number) => void;
}) {
  const { t } = useTranslation(sidebarText);
  const [hovered, setHovered] = useState(false);
  const [plusHovered, setPlusHovered] = useState(false);
  const plusRef = useRef<View>(null);
  const { colors } = view.theme;
  const { projectSize, projectLine, microSize, projectMinHeight, rowGap } = typography(view, options);
  const { project, indicator, items, title } = section;
  const { counts, active } = activeStatusCounts(items, statuses);
  const badge = project && !expanded ? collapsedProjectStatus(counts) : undefined;
  const showCounts = !indicator && (!project || expanded);
  const hideRedundantTotal = showCounts && active.length === 1 && counts.get(active[0]) === items.length;
  const summary = active.map((key) => `${t(INDICATOR_LABEL_KEY[key])} ${counts.get(key)}`);
  const compact = view.layout.compact;
  const lit = hovered && !compact;
  const showQuickActions = Boolean(
    project && options.showHoverActions && lit && !disabled && (onTogglePin || onRename || onHide),
  );
  const plusTooltip = useTooltip(t("newWorkspace"), plusRef, { disabled: compact || !project });

  function handlePointerEnter(event: PointerEvent) {
    if (event.nativeEvent.pointerType === "touch") return;
    setHovered(true);
  }
  function handlePointerLeave(event: PointerEvent) {
    if (event.nativeEvent.pointerType === "touch") return;
    setHovered(false);
  }

  function handleCreate(event: GestureResponderEvent) {
    plusTooltip.onHide();
    event.stopPropagation();
    if (project) view.navigation.openProject(project);
  }

  return (
    <ContextMenuArea onContextMenu={onContextMenu}>
      <View
        onPointerEnter={handlePointerEnter}
        onPointerLeave={handlePointerLeave}
        style={{
          borderRadius: 8,
          marginBottom: rowGap,
          backgroundColor: lit ? colors.surface1 : undefined,
          flexDirection: "row",
          alignItems: "center",
        }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={[
            title,
            pinned ? t("pinnedState") : null,
            t("countItems", { count: items.length }),
            ...summary,
          ]
            .filter(Boolean)
            .join(", ")}
          accessibilityState={{ expanded, disabled }}
          disabled={disabled}
          onPress={toggle}
          onLongPress={Platform.OS !== "web" && onContextMenu ? () => onContextMenu(24, 160) : undefined}
          style={({ pressed }) => ({
            flex: 1,
            minWidth: 0,
            minHeight: compact ? 40 : projectMinHeight,
            paddingLeft: 8,
            paddingRight: project ? 4 : 8,
            borderRadius: 8,
            backgroundColor: pressed ? colors.surface2 : undefined,
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
          })}
        >
          {(options.showProjectIcons || !project || !!badge) && (
            <View
              style={{
                width: 16,
                height: 16,
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              {project ? options.showProjectIcons && (
                <ProjectIcon project={project} size={16} displayName={title} />
              ) : indicator ? (
                <StatusGlyph status={indicator} view={view} />
              ) : (
                <Icon name="Folder" size={15} color={colors.foregroundMuted} />
              )}
              {badge && (
                <View
                  accessibilityLabel={t(INDICATOR_LABEL_KEY[badge])}
                  style={{
                    ...(options.showProjectIcons ? { position: "absolute", right: -4, bottom: -3 } as const : {}),
                    width: 12,
                    height: 12,
                    borderRadius: 6,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: lit ? colors.surface1 : colors.surface0,
                  }}
                >
                  <StatusGlyph view={view} status={badge} size="badge" />
                </View>
              )}
            </View>
          )}

          <View style={{ flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: 4 }}>
            <Text
              numberOfLines={1}
              style={{
                flexShrink: 1,
                minWidth: 0,
                fontSize: projectSize,
                lineHeight: projectLine,
                fontWeight: "500",
                color: lit ? colors.foreground : colors.foregroundMuted,
              }}
            >
              {title}
            </Text>
            {pinned && (
              <View style={{ flexShrink: 0 }}>
                <Icon name="Pin" size={11} color={colors.accent} />
              </View>
            )}
          </View>

          {!showQuickActions && (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 5, flexShrink: 0 }}>
              {showCounts && (
                <StatusSummary view={view} active={active} counts={counts} microSize={microSize} />
              )}
              {!hideRedundantTotal && (
                <Text
                  style={{
                    fontSize: microSize,
                    lineHeight: 14,
                    color: colors.foregroundMuted,
                    opacity: lit ? 0.8 : 0.55,
                    fontVariant: ["tabular-nums"],
                  }}
                >
                  {items.length}
                </Text>
              )}
              {!project && (
                <View style={{ width: 14, alignItems: "center", justifyContent: "center" }}>
                  <Icon
                    name={expanded ? "ChevronDown" : "ChevronRight"}
                    size={13}
                    color={colors.foregroundMuted}
                  />
                </View>
              )}
            </View>
          )}
        </Pressable>

        {project && (
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 2,
              paddingRight: 8,
              flexShrink: 0,
            }}
          >
            {showQuickActions && (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 1 }}>
                {onTogglePin && (
                  <MiniActionButton
                    view={view}
                    icon={pinned ? "PinOff" : "Pin"}
                    label={pinned ? t("unpinProject") : t("pinProject")}
                    active={pinned}
                    onPress={onTogglePin}
                  />
                )}
                {onRename && (
                  <MiniActionButton
                    view={view}
                    icon="Pencil"
                    label={t("rename")}
                    onPress={onRename}
                  />
                )}
                {onHide && (
                  <MiniActionButton
                    view={view}
                    icon="EyeOff"
                    label={t("hideFromSidebar")}
                    onPress={onHide}
                  />
                )}
              </View>
            )}

            <Pressable
              ref={plusRef}
              collapsable={false}
              accessibilityRole="button"
              accessibilityLabel={t("newWorkspaceFor", { title })}
              onPressIn={plusTooltip.onHide}
              onPress={handleCreate}
              onHoverIn={() => {
                setPlusHovered(true);
                plusTooltip.onHoverIn();
              }}
              onHoverOut={() => {
                setPlusHovered(false);
                plusTooltip.onHoverOut();
              }}
              style={({ pressed }) => ({
                width: compact ? 32 : 20,
                height: compact ? 32 : 20,
                borderRadius: 6,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: pressed || plusHovered ? colors.surface2 : undefined,
                opacity: compact || lit || plusHovered ? 1 : 0.45,
              })}
            >
              <Icon
                name="Plus"
                size={14}
                color={plusHovered ? colors.foreground : colors.foregroundMuted}
              />
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("toggleExpandLabel", {
                title,
                action: expanded ? t("actionCollapse") : t("actionExpand"),
              })}
              disabled={disabled}
              onPress={toggle}
              style={{
                width: 14,
                height: compact ? 32 : 22,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Icon
                name={expanded ? "ChevronDown" : "ChevronRight"}
                size={13}
                color={lit ? colors.foreground : colors.foregroundMuted}
              />
            </Pressable>
          </View>
        )}
      </View>
    </ContextMenuArea>
  );
}

function AgentChildRow({
  view,
  options,
  reference,
  onContextMenu,
  onArchive,
}: {
  view: ViewProps;
  options: SidebarState;
  reference: AgentRef;
  onContextMenu: (menu: ContextMenuState) => void;
  onArchive: (req: ArchiveRequest) => void;
}) {
  const { t } = useTranslation(sidebarText);
  const [hovered, setHovered] = useState(false);
  const agent = useAgent(reference);
  const paseo = usePaseo();
  const toast = useToast();
  if (!agent) return null;

  const { colors } = view.theme;
  const { groupSize, metaLine } = typography(view, options);
  const compact = view.layout.compact;
  const selected = view.active.agent?.key === reference.key;
  const sel = selectionVisual(colors, options.selectionStyle);
  const indicator = agentIndicator(agent);
  const label = agent.title?.trim() || formatProviderName(agent.provider);
  const muted = agent.status === "closed" && !selected && !hovered;

  function openMenu(x: number, y: number) {
    if (!agent) return;
    const items: ContextMenuItem[] = [
      {
        id: "open-agent",
        label: t("openChat"),
        icon: "MessageSquare",
        onPress: () => view.navigation.openAgent(reference),
      },
    ];
    if (agent.requiresAttention) {
      items.push({
        id: "read-agent",
        label: t("markAsRead"),
        icon: "Check",
        onPress: () => {
          void paseo.agents
            .ref(reference)
            .clearAttention()
            .catch((e) => toast.error(e instanceof Error ? e.message : t("markReadFailed")));
        },
      });
    }
    items.push({
      id: "archive-agent",
      label: t("archiveChat"),
      icon: "Archive",
      danger: true,
      separatorBefore: true,
      onPress: () => onArchive({ kind: "agent", ref: reference, title: label }),
    });
    onContextMenu({ title: label, x, y, items });
  }

  return (
    <ContextMenuArea onContextMenu={openMenu}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ selected }}
        accessibilityLabel={`${label}, ${t(INDICATOR_LABEL_KEY[indicator])}`}
        onPress={() => view.navigation.openAgent(reference)}
        onLongPress={() => openMenu(24, 200)}
        onHoverIn={() => setHovered(true)}
        onHoverOut={() => setHovered(false)}
        style={({ pressed }) => ({
          position: "relative",
          minHeight: compact ? 36 : 26,
          paddingLeft: 8,
          paddingRight: 8,
          paddingVertical: compact ? 6 : 4,
          marginBottom: 1,
          borderRadius: 7,
          overflow: "hidden",
          borderWidth: 1,
          borderColor: selected ? sel.borderColor : "transparent",
          backgroundColor: selected
            ? sel.backgroundColor
            : pressed
              ? colors.surface2
              : hovered && !compact
                ? colors.surface1
                : undefined,
          flexDirection: "row",
          alignItems: "center",
          gap: 7,
        })}
      >
        {selected && sel.barColor && (
          <View
            pointerEvents="none"
            style={{
              position: "absolute",
              left: 0,
              top: 4,
              bottom: 4,
              width: 3,
              borderRadius: 2,
              backgroundColor: sel.barColor,
              zIndex: 2,
            }}
          />
        )}
        <View style={{ width: 14, alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
          <ProviderIcon provider={agent.provider} size={13} />
        </View>
        <Text
          numberOfLines={1}
          style={{
            flex: 1,
            minWidth: 0,
            fontSize: groupSize,
            lineHeight: metaLine,
            fontWeight: selected && options.boldActiveTitle ? "600" : "400",
            color: muted ? colors.foregroundMuted : colors.foreground,
            opacity: selected || hovered ? 1 : muted ? 0.72 : 0.86,
          }}
        >
          {label}
        </Text>
        <View style={{ flexShrink: 0 }}>
          <StatusGlyph status={indicator} view={view} size="badge" />
        </View>
      </Pressable>
    </ContextMenuArea>
  );
}

function TerminalChildRow({
  view,
  options,
  reference,
}: {
  view: ViewProps;
  options: SidebarState;
  reference: TerminalRef;
}) {
  const { t } = useTranslation(sidebarText);
  const [hovered, setHovered] = useState(false);
  const terminal = useTerminal(reference);
  if (!terminal) return null;

  const { colors } = view.theme;
  const { groupSize, metaLine } = typography(view, options);
  const compact = view.layout.compact;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${terminal.isScript ? t("scriptLabel") : t("terminalLabel")} ${terminal.title}`}
      onPress={() => view.navigation.openTerminal(reference)}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      style={({ pressed }) => ({
        minHeight: compact ? 36 : 26,
        paddingLeft: 8,
        paddingRight: 8,
        paddingVertical: compact ? 6 : 4,
        marginBottom: 1,
        borderRadius: 7,
        backgroundColor: pressed ? colors.surface2 : hovered && !compact ? colors.surface1 : undefined,
        flexDirection: "row",
        alignItems: "center",
        gap: 7,
      })}
    >
      <View style={{ width: 14, alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
        <Icon
          name={terminal.isScript ? "Play" : "SquareTerminal"}
          size={12}
          color={hovered ? colors.foreground : colors.foregroundMuted}
        />
      </View>
      <Text
        numberOfLines={1}
        style={{
          flex: 1,
          minWidth: 0,
          fontSize: groupSize,
          lineHeight: metaLine,
          color: hovered ? colors.foreground : colors.foregroundMuted,
        }}
      >
        {terminal.title}
      </Text>
    </Pressable>
  );
}

/**
 * Workspace row with non-nested sibling action buttons so hover quick actions and the
 * expand capsule never fight with the row's Pressable on web/desktop, plus full
 * density, font-scale, row-layout, and selection-style customization.
 */
export function WorkspaceRow({
  view,
  reference,
  options,
  pinned = false,
  showHostContext = false,
  showProjectContext = false,
  hostLabel,
  hostIcon,
  agents = [],
  terminals = [],
  expanded = false,
  onToggleExpand,
  onContextMenu,
  onRename,
  onArchive,
}: {
  view: ViewProps;
  reference: WorkspaceRef;
  options: SidebarState;
  pinned?: boolean;
  showHostContext?: boolean;
  showProjectContext?: boolean;
  hostLabel: string;
  hostIcon?: string;
  agents?: readonly AgentRef[];
  terminals?: readonly TerminalRef[];
  expanded?: boolean;
  onToggleExpand?: () => void;
  onContextMenu: (menu: ContextMenuState) => void;
  onRename: (req: RenameRequest) => void;
  onArchive: (req: ArchiveRequest) => void;
}) {
  const [hovered, setHovered] = useState(false);
  const [pressedBody, setPressedBody] = useState(false);
  const [capsuleHovered, setCapsuleHovered] = useState(false);
  const rowRef = useRef<View>(null);
  const item = useWorkspace(reference);
  const paseo = usePaseo();
  const toast = useToast();

  const { colors } = view.theme;
  const metrics = typography(view, options);
  const {
    base,
    metaSize,
    microSize,
    titleLine,
    metaLine,
    rowPaddingY,
    rowGap,
    rowMinHeightSingle,
    rowMinHeightTwoLine,
    childIndent,
  } = metrics;
  const compact = view.layout.compact;

  const { t } = useTranslation(sidebarText);
  const title = item ? workspaceTitle(item, options.titleSource) : "";
  const statusKey: Indicator = item ? item.indicator ?? item.status : "done";
  const status = indicators[statusKey];
  const isActiveStatus = statusKey !== "done";
  const statusText =
    item && options.showStatus && isActiveStatus
      ? item.indicatorLabel || t(INDICATOR_LABEL_KEY[statusKey])
      : null;
  const metadata = item
    ? [
        { icon: hostIcon || "Server", text: (pinned || showHostContext) && hostLabel },
        {
          icon: "Folder",
          text:
            (pinned || showProjectContext || options.showProject) &&
            (item.projectDisplayName || item.project?.id || t("noProject")),
        },
        { icon: "GitBranch", text: options.showBranch && item.branch !== title && item.branch },
        { icon: "Tag", text: options.showLabels && item.labels.join(", ") },
      ].filter((entry): entry is { icon: string; text: string } => Boolean(entry.text))
    : [];
  const relativeTime =
    item && options.trailing === "timestamp"
      ? formatCompactTimeAgo(activityTimestamp(item), Date.now(), t("timeJustNow"))
      : "";

  // Build hover detail card content for "quiet" row layout.
  const quietDetailLines: RowDetailLine[] = [];
  if (item && options.rowLayout === "quiet") {
    if (statusText) quietDetailLines.push({ icon: "CircleDot", text: statusText, color: colors[status.color] });
    for (const entry of metadata) quietDetailLines.push({ icon: entry.icon, text: entry.text });
    if (relativeTime) quietDetailLines.push({ icon: "Clock", text: relativeTime });
    if (item.background) quietDetailLines.push({ icon: "EyeOff", text: t("backgroundWorkspace") });
  }
  const detailCard = useRowDetailCard(
    item && quietDetailLines.length > 0 ? { title, lines: quietDetailLines } : null,
    rowRef,
    { disabled: compact || options.rowLayout !== "quiet" },
  );

  if (!item) return null;

  const selected = view.active.workspace?.key === reference.key;
  const highlighted = selected || (hovered && !compact);
  const isPinned = item.pinnedAt != null;
  const childCount = agents.length + terminals.length;
  const canExpand = options.showChildren && childCount > 0 && Boolean(onToggleExpand);
  const showQuickActions = options.showHoverActions && !compact && hovered;
  const hasMeta = Boolean(statusText || metadata.length || item.background);
  const showSecondLine = options.rowLayout === "two-line" && hasMeta;
  const showInlineMeta = options.rowLayout === "single" && !showQuickActions && hasMeta;
  const sel = selectionVisual(colors, options.selectionStyle);

  async function togglePin() {
    try {
      await paseo.workspaces.ref(reference).setPinned(!isPinned);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("pinFailed"));
    }
  }

  async function markRead() {
    try {
      await paseo.workspaces.ref(reference).clearAttention();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("markReadFailed"));
    }
  }

  async function markUnread() {
    try {
      await paseo.workspaces.ref(reference).markUnread();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("markUnreadFailed"));
    }
  }

  function requestRename() {
    if (!item) return;
    onRename({
      ref: reference,
      currentTitle: item.title,
      branch: item.branch,
      directory: item.directory,
    });
  }

  function requestArchive() {
    if (!item) return;
    onArchive({
      kind: "workspace",
      ref: reference,
      title,
      worktree: item.kind === "worktree",
    });
  }

  function openMenu(x: number, y: number) {
    if (!item) return;
    detailCard.onHide();
    const menuItems: ContextMenuItem[] = [
      {
        id: "pin",
        label: isPinned ? t("unpinFromTop") : t("pinToTop"),
        icon: isPinned ? "PinOff" : "Pin",
        onPress: () => void togglePin(),
      },
      {
        id: "rename",
        label: t("rename"),
        icon: "Pencil",
        onPress: requestRename,
      },
    ];
    if (canExpand && onToggleExpand) {
      menuItems.push({
        id: "expand",
        label: expanded ? t("collapseChildren") : t("expandChildren", { count: childCount }),
        icon: expanded ? "ChevronsDownUp" : "ChevronsUpDown",
        onPress: onToggleExpand,
      });
    }
    if (statusKey === "attention" || statusKey === "needs_input") {
      menuItems.push({
        id: "mark-read",
        label: t("markAsRead"),
        icon: "Check",
        onPress: () => void markRead(),
      });
    } else if (statusKey === "done") {
      menuItems.push({
        id: "mark-unread",
        label: t("markAsUnread"),
        icon: "CircleDot",
        onPress: () => void markUnread(),
      });
    }
    if (item.directory) {
      menuItems.push({
        id: "copy-path",
        label: t("copyPath"),
        icon: "Copy",
        separatorBefore: true,
        onPress: () => {
          void copyText(item.directory)
            .then(() => toast.show(t("copiedPath")))
            .catch(() => toast.error(t("copyPathFailed")));
        },
      });
    }
    if (item.branch) {
      const branch = item.branch;
      menuItems.push({
        id: "copy-branch",
        label: t("copyBranchName"),
        icon: "GitBranch",
        separatorBefore: !item.directory,
        onPress: () => {
          void copyText(branch)
            .then(() => toast.show(t("copiedBranchName")))
            .catch(() => toast.error(t("copyBranchFailed")));
        },
      });
    }
    menuItems.push({
      id: "archive",
      label: t("archive"),
      icon: "Archive",
      danger: true,
      separatorBefore: true,
      onPress: requestArchive,
    });
    onContextMenu({ title, x, y, items: menuItems });
  }

  const accessibilityParts = [
    title,
    item.background ? t("backgroundShort") : null,
    statusText,
    ...metadata.map(({ text }) => text),
    relativeTime,
    canExpand ? t("childrenCount", { count: childCount }) : null,
  ].filter(Boolean);

  function handlePointerEnter(event: PointerEvent) {
    if (compact || event.nativeEvent.pointerType === "touch") return;
    setHovered(true);
    detailCard.onHoverIn();
  }

  function handlePointerLeave(event: PointerEvent) {
    if (compact || event.nativeEvent.pointerType === "touch") return;
    setHovered(false);
    detailCard.onHoverOut();
  }

  const rowBoxStyle: ViewStyle = {
    position: "relative",
    minHeight: compact ? 42 : showSecondLine ? rowMinHeightTwoLine : rowMinHeightSingle,
    marginBottom: rowGap,
    borderRadius: 8,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: selected ? sel.borderColor : "transparent",
    backgroundColor: selected
      ? sel.backgroundColor
      : pressedBody
        ? colors.surface2
        : hovered && !compact
          ? colors.surface1
          : undefined,
    flexDirection: "row",
    alignItems: showSecondLine ? "flex-start" : "center",
  };

  return (
    <View>
      <ContextMenuArea onContextMenu={openMenu}>
        <View
          ref={rowRef}
          collapsable={false}
          onPointerEnter={handlePointerEnter}
          onPointerLeave={handlePointerLeave}
          style={rowBoxStyle}
        >
          {selected && sel.barColor && (
            <View
              pointerEvents="none"
              style={{
                position: "absolute",
                left: 0,
                top: 4,
                bottom: 4,
                width: 3,
                borderRadius: 2,
                backgroundColor: sel.barColor,
                zIndex: 2,
              }}
            />
          )}

          {/* Main clickable area (sibling of quick actions so buttons are never nested) */}
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected }}
            accessibilityLabel={accessibilityParts.join(", ")}
            onPressIn={() => {
              setPressedBody(true);
              detailCard.onHide();
            }}
            onPressOut={() => setPressedBody(false)}
            onPress={() => {
              detailCard.onHide();
              view.navigation.openWorkspace(reference);
            }}
            onLongPress={Platform.OS !== "web" ? () => openMenu(24, 200) : undefined}
            style={{
              flex: 1,
              minWidth: 0,
              paddingLeft: 8,
              paddingRight: 4,
              paddingVertical: compact ? 7 : rowPaddingY,
              flexDirection: "row",
              alignItems: "flex-start",
              gap: 8,
            }}
          >
            <View
              style={{
                width: 16,
                height: titleLine,
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
                position: "relative",
              }}
            >
              {pinned && item.project ? (
                <>
                  <ProjectIcon
                    project={item.project}
                    size={16}
                    displayName={item.projectDisplayName ?? item.project.id}
                  />
                  {isActiveStatus && (
                    <View
                      style={{
                        position: "absolute",
                        right: -2,
                        bottom: 1,
                        width: 7,
                        height: 7,
                        borderRadius: 3.5,
                        backgroundColor: colors[status.color],
                        borderWidth: 1.5,
                        borderColor: selected ? colors.surface2 : colors.surface0,
                      }}
                    />
                  )}
                </>
              ) : (
                <StatusGlyph status={statusKey} view={view} size="row" />
              )}
            </View>

            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6, minWidth: 0 }}>
                <Text
                  numberOfLines={1}
                  style={{
                    flexShrink: 1,
                    minWidth: 0,
                    fontSize: base,
                    lineHeight: titleLine,
                    fontWeight: selected && options.boldActiveTitle ? "600" : "400",
                    color: colors.foreground,
                    opacity: highlighted ? 1 : 0.82,
                  }}
                >
                  {title}
                </Text>

                {showInlineMeta && (
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 5,
                      flexShrink: 2,
                      minWidth: 0,
                      overflow: "hidden",
                    }}
                  >
                    {statusText && (
                      <Text
                        numberOfLines={1}
                        style={{
                          fontSize: microSize,
                          lineHeight: titleLine,
                          color: colors[status.color],
                          flexShrink: 0,
                        }}
                      >
                        {statusText}
                      </Text>
                    )}
                    {metadata[0] && (
                      <Text
                        numberOfLines={1}
                        style={{
                          fontSize: microSize,
                          lineHeight: titleLine,
                          color: colors.foregroundMuted,
                          flexShrink: 1,
                        }}
                      >
                        {metadata[0].text}
                      </Text>
                    )}
                  </View>
                )}
              </View>

              {showSecondLine && (
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 8,
                    minWidth: 0,
                    overflow: "hidden",
                  }}
                >
                  {statusText && (
                    <Text
                      numberOfLines={1}
                      style={{
                        fontSize: metaSize,
                        lineHeight: metaLine,
                        color: colors[status.color],
                        flexShrink: 0,
                      }}
                    >
                      {statusText}
                    </Text>
                  )}

                  {metadata.map(({ icon, text }) => (
                    <View
                      key={icon}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 3,
                        minWidth: 0,
                        flexShrink: 1,
                      }}
                    >
                      <Icon name={icon} size={11} color={colors.foregroundMuted} />
                      <Text
                        numberOfLines={1}
                        style={{
                          fontSize: metaSize,
                          lineHeight: metaLine,
                          color: colors.foregroundMuted,
                          flexShrink: 1,
                        }}
                      >
                        {text}
                      </Text>
                    </View>
                  ))}

                  {item.background && (
                    <View
                      style={{
                        paddingHorizontal: 4,
                        height: 15,
                        borderRadius: 4,
                        borderWidth: 1,
                        borderColor: colors.border,
                        alignItems: "center",
                        justifyContent: "center",
                        flexShrink: 0,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 10,
                          lineHeight: 12,
                          fontWeight: "500",
                          color: colors.foregroundMuted,
                        }}
                      >
                        BG
                      </Text>
                    </View>
                  )}
                </View>
              )}
            </View>
          </Pressable>

          {/* Trailing sibling slot: hover quick actions OR timestamp, plus expand capsule */}
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 3,
              paddingRight: 7,
              paddingTop: showSecondLine ? (compact ? 7 : rowPaddingY) : 0,
              minHeight: titleLine,
              flexShrink: 0,
            }}
          >
            {showQuickActions ? (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 1 }}>
                <MiniActionButton
                  view={view}
                  icon={isPinned ? "PinOff" : "Pin"}
                  label={isPinned ? t("unpinFromTop") : t("pinToTop")}
                  active={isPinned}
                  onPress={() => void togglePin()}
                />
                <MiniActionButton
                  view={view}
                  icon="Pencil"
                  label={t("rename")}
                  onPress={requestRename}
                />
                <MiniActionButton
                  view={view}
                  icon="Archive"
                  label={t("archive")}
                  danger
                  onPress={requestArchive}
                />
              </View>
            ) : (
              <>
                {!!relativeTime && (
                  <Text
                    numberOfLines={1}
                    style={{
                      fontSize: microSize,
                      lineHeight: titleLine,
                      color: colors.foregroundMuted,
                      opacity: highlighted ? 0.85 : 0.58,
                      fontVariant: ["tabular-nums"],
                    }}
                  >
                    {relativeTime}
                  </Text>
                )}
              </>
            )}

            {canExpand && onToggleExpand && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t("toggleChildrenAria", {
                  title,
                  action: expanded ? t("actionCollapse") : t("actionExpand"),
                  count: childCount,
                })}
                accessibilityState={{ expanded }}
                hitSlop={4}
                onHoverIn={() => setCapsuleHovered(true)}
                onHoverOut={() => setCapsuleHovered(false)}
                onPress={onToggleExpand}
                style={({ pressed }) => ({
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 2,
                  height: 20,
                  paddingHorizontal: 5,
                  borderRadius: 6,
                  backgroundColor:
                    pressed || capsuleHovered || expanded ? colors.surface2 : undefined,
                })}
              >
                <Text
                  style={{
                    fontSize: microSize,
                    lineHeight: 14,
                    color: capsuleHovered || expanded ? colors.foreground : colors.foregroundMuted,
                    fontVariant: ["tabular-nums"],
                  }}
                >
                  {childCount}
                </Text>
                <Icon
                  name={expanded ? "ChevronDown" : "ChevronRight"}
                  size={12}
                  color={capsuleHovered || expanded ? colors.foreground : colors.foregroundMuted}
                />
              </Pressable>
            )}
          </View>
        </View>
      </ContextMenuArea>

      {canExpand && expanded && (
        <View
          style={{
            marginLeft: childIndent,
            paddingLeft: 9,
            marginBottom: 4,
            borderLeftWidth: 1,
            borderLeftColor: colors.border,
          }}
        >
          {agents.map((ref) => (
            <AgentChildRow
              key={ref.key}
              view={view}
              options={options}
              reference={ref}
              onContextMenu={onContextMenu}
              onArchive={onArchive}
            />
          ))}
          {terminals.map((ref) => (
            <TerminalChildRow key={ref.key} view={view} options={options} reference={ref} />
          ))}
        </View>
      )}
    </View>
  );
}

export function GroupMoreRow({
  view,
  options,
  hiddenCount,
  expandedExtra,
  onMore,
  onLess,
}: {
  view: ViewProps;
  options: SidebarState;
  hiddenCount: number;
  expandedExtra: boolean;
  onMore: () => void;
  onLess: () => void;
}) {
  const { t } = useTranslation(sidebarText);
  const [hovered, setHovered] = useState(false);
  const { colors } = view.theme;
  const { microSize } = typography(view, options);
  if (hiddenCount <= 0 && !expandedExtra) return null;

  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingLeft: 24, paddingVertical: 2 }}>
      {hiddenCount > 0 && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("showMoreCount", { count: hiddenCount })}
          onHoverIn={() => setHovered(true)}
          onHoverOut={() => setHovered(false)}
          onPress={onMore}
          style={({ pressed }) => ({
            paddingHorizontal: 8,
            paddingVertical: 3,
            borderRadius: 6,
            backgroundColor: pressed || hovered ? colors.surface1 : undefined,
          })}
        >
          <Text style={{ fontSize: microSize, color: colors.foregroundMuted }}>
            {t("showMoreCount", { count: hiddenCount })}
          </Text>
        </Pressable>
      )}
      {expandedExtra && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("showLess")}
          onPress={onLess}
          style={({ pressed }) => ({
            paddingHorizontal: 8,
            paddingVertical: 3,
            borderRadius: 6,
            backgroundColor: pressed ? colors.surface1 : undefined,
          })}
        >
          <Text style={{ fontSize: microSize, color: colors.foregroundMuted }}>{t("showLess")}</Text>
        </Pressable>
      )}
    </View>
  );
}
