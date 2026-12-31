import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
  type PointerEvent,
  type ViewStyle,
} from "react-native";
import {
  useTranslation,
  useWorkspaces,
  type Group,
  type PluginSidebarViewProps,
  type ProjectRef,
} from "@getpaseo/plugin/client";
import { Icon, ProjectIcon, ProviderIcon } from "@getpaseo/plugin/client/ui";
import type { SidebarState } from "../shared/settings";
import {
  effectiveSort,
  formatProviderName,
  indicatorOrder,
  labelKey,
  type Indicator,
} from "./model";
import { usePluginBridge } from "./plugin-context";
import { StatusGlyph, typography } from "./rows";
import { INDICATOR_LABEL_KEY, sidebarText, type SidebarMessageKey } from "./strings";
import { useTooltip } from "./tooltip";

const pageKeys: Record<string, SidebarMessageKey> = {
  grouping: "pageGrouping",
  sort: "pageSort",
  titleSource: "pageTitleSource",
  display: "pageDisplay",
  statusFilters: "pageStatusFilters",
  providerFilters: "pageProviderFilters",
  hostFilters: "pageHostFilters",
  projectFilters: "pageProjectFilters",
  labelFilters: "pageLabelFilters",
};
// Match the native sidebar's hover intent and overlap the two surfaces so
// the pointer never needs to cross the backdrop to reach a submenu.
const OPEN_DELAY = 90;
const CLOSE_GRACE = 260;
const OVERLAP = 5;

type Page =
  | "grouping"
  | "sort"
  | "titleSource"
  | "display"
  | "statusFilters"
  | "providerFilters"
  | "hostFilters"
  | "projectFilters"
  | "labelFilters";
type Filter =
  | "statusFilters"
  | "providerFilters"
  | "hostFilters"
  | "projectFilters"
  | "labelFilters";

const groupNameKeys: Record<SidebarState["grouping"], SidebarMessageKey> = {
  project: "groupProject",
  provider: "groupProvider",
  date: "groupDate",
  label: "groupLabel",
  status: "groupStatus",
  none: "groupNone",
};
const sortNameKeys: Record<SidebarState["sort"], SidebarMessageKey> = {
  created: "sortCreated",
  lastPrompt: "sortLastPrompt",
  status: "sortStatus",
  statusChange: "sortStatusChange",
};
const titleNameKeys: Record<SidebarState["titleSource"], SidebarMessageKey> = {
  title: "titleWorkspace",
  branch: "titleBranch",
};
const displayItems = [
  ["showBranch", "displayBranch", "GitBranch"],
  ["showProject", "displayProject", "Folder"],
  ["showOperatingSystem", "displayOperatingSystem", "Monitor"],
  ["showLabels", "displayLabels", "Tag"],
  ["showStatus", "displayStatus", "CircleDashed"],
  ["showChildren", "displayChildren", "ListTree"],
  ["showHoverActions", "displayHoverActions", "Sparkles"],
  ["keepSelectedVisible", "displayKeepSelectedVisible", "Activity"],
] as const;

interface Props {
  view: PluginSidebarViewProps;
  options: SidebarState;
  hosts: ReadonlyMap<string, string>;
  icons: ReadonlyMap<string, string>;
  projects: readonly Group<ProjectRef>[];
  providers: readonly string[];
  statusCounts: ReadonlyMap<Indicator, number>;
  saving: boolean;
  buttonRadius?: number;
  change: (patch: Partial<SidebarState>) => void;
}

export function hasFilters(options: SidebarState) {
  return Boolean(
    options.statusFilters.length ||
      options.providerFilters.length ||
      options.hostFilters.length ||
      options.projectFilters.length ||
      options.labelFilters.length,
  );
}

type Anchor = { right: number; top: number; bottom: number };

export function ViewOptions(props: Props) {
  const { t } = useTranslation(sidebarText);
  const { view, options } = props;
  const { colors } = view.theme;
  const compact = view.layout.compact;
  const trigger = useRef<View>(null);
  const [anchor, setAnchor] = useState<Anchor | null>(null);
  const [hovered, setHovered] = useState(false);
  const filtered = hasFilters(options);
  const tooltip = useTooltip(t("viewOptions"), trigger, { disabled: compact || !!anchor });
  const close = () => setAnchor(null);
  function open() {
    tooltip.onHide();
    trigger.current?.measureInWindow((x, y, width, height) => {
      setAnchor({ right: x + width, top: y, bottom: y + height });
    });
  }
  return (
    <>
      <Pressable
        ref={trigger}
        collapsable={false}
        accessibilityRole="button"
        accessibilityLabel={t("viewOptions")}
        accessibilityHint={filtered ? t("viewOptionsFilteredHint") : undefined}
        accessibilityState={{ expanded: !!anchor }}
        onHoverIn={() => {
          setHovered(true);
          tooltip.onHoverIn();
        }}
        onHoverOut={() => {
          setHovered(false);
          tooltip.onHoverOut();
        }}
        onPressIn={tooltip.onHide}
        onPress={open}
        style={({ pressed }) => ({
          width: compact ? 30 : 24,
          height: compact ? 30 : 24,
          alignItems: "center",
          justifyContent: "center",
          borderRadius: props.buttonRadius ?? 6,
          backgroundColor: pressed || anchor || (hovered && !compact) ? colors.surface2 : undefined,
        })}
      >
        <Icon
          name="Settings2"
          size={14}
          color={filtered ? colors.accent : hovered ? colors.foreground : colors.foregroundMuted}
        />
        {filtered && (
          <View
            style={{
              position: "absolute",
              top: 3,
              right: 3,
              width: 5,
              height: 5,
              borderRadius: 3,
              backgroundColor: colors.accent,
            }}
          />
        )}
      </Pressable>
      {anchor && (
        <Modal transparent visible onRequestClose={close}>
          <OptionsMenu {...props} anchor={anchor} close={close} />
        </Modal>
      )}
    </>
  );
}

interface Entry {
  label: string;
  value?: string;
  icon?: string;
  leading?: ReactNode;
  project?: ProjectRef;
  next?: "left" | "right";
  expanded?: boolean;
  checked?: boolean;
  onPress: () => void;
  disabled?: boolean;
}

function MenuRow({
  view,
  label,
  value,
  next,
  expanded,
  checked,
  icon,
  leading,
  project,
  disabled,
  onPress,
}: Entry & { view: PluginSidebarViewProps }) {
  const { t } = useTranslation(sidebarText);
  const [hovered, setHovered] = useState(false);
  const { colors } = view.theme;
  const { groupSize, metaLine } = typography(view);
  const text = { fontSize: groupSize, lineHeight: metaLine, color: colors.foreground };
  return (
    <Pressable
      accessibilityRole={checked === undefined ? "button" : "checkbox"}
      accessibilityLabel={icon === "ChevronLeft" ? t("viewOptionsBackAria", { label }) : label}
      accessibilityValue={value ? { text: value } : undefined}
      accessibilityState={{ checked, disabled, expanded }}
      disabled={disabled}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 7,
        minHeight: view.layout.compact ? 44 : 28,
        paddingVertical: 5,
        paddingHorizontal: 9,
        borderRadius: 6,
        backgroundColor: pressed || hovered || expanded ? colors.surface2 : undefined,
      })}
    >
      {leading ? (
        <View style={{ width: 14, alignItems: "center", justifyContent: "center" }}>{leading}</View>
      ) : project ? (
        <ProjectIcon project={project} displayName={label} size={14} />
      ) : icon ? (
        <Icon name={icon} size={14} color={colors.foregroundMuted} />
      ) : null}
      <Text numberOfLines={1} style={[text, { flex: 1 }]}>
        {label}
      </Text>
      {!!value && (
        <Text numberOfLines={1} style={[text, { maxWidth: "56%", color: colors.foregroundMuted }]}>
          {value}
        </Text>
      )}
      {next ? (
        <Icon
          name={next === "left" ? "ChevronLeft" : "ChevronRight"}
          size={13}
          color={colors.foregroundMuted}
        />
      ) : (
        checked && <Icon name="Check" size={14} color={colors.foreground} />
      )}
    </Pressable>
  );
}

function OptionsMenu({
  view,
  options,
  hosts,
  icons,
  projects,
  providers,
  statusCounts,
  saving,
  change,
  anchor,
  close,
}: Props & {
  anchor: Anchor;
  close: () => void;
}) {
  const { t } = useTranslation(sidebarText);
  const { openSettings } = usePluginBridge();
  const [page, setPage] = useState<Page | null>(null);
  const { colors } = view.theme;
  const compact = view.layout.compact;
  const { width, height } = useWindowDimensions();
  const menuWidth = Math.min(width - 24, compact ? 380 : 232);
  const below = height - anchor.bottom - 12;
  const above = anchor.top - 12;
  const left = Math.max(8, Math.min(anchor.right - menuWidth, width - menuWidth - 8));
  const rightEdge = left + menuWidth - OVERLAP;
  const leftEdge = left - menuWidth + OVERLAP;
  const flyoutLeft = compact
    ? null
    : rightEdge + menuWidth <= width - 8
      ? rightEdge
      : leftEdge >= 8
        ? leftEdge
        : null;
  const inline = flyoutLeft === null;
  const position = compact
    ? { bottom: 32, left: (width - menuWidth) / 2, maxHeight: height - 86 }
    : {
        left,
        ...(below >= 270 || below >= above
          ? { top: anchor.bottom + 4, maxHeight: below }
          : { bottom: height - anchor.top + 4, maxHeight: above }),
      };

  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [rootTop, setRootTop] = useState(0);
  const [rowTop, setRowTop] = useState(0);
  const [flyoutHeight, setFlyoutHeight] = useState(0);
  const rowOffsets = useRef<Partial<Record<Page, number>>>({});
  const scrollOffset = useRef(0);
  function cancelHover() {
    clearTimeout(timer.current);
  }
  useEffect(() => cancelHover, []);

  function openPage(id: Page) {
    cancelHover();
    setRowTop((rowOffsets.current[id] ?? 0) - scrollOffset.current);
    setPage(id);
  }
  function leave(event: PointerEvent) {
    if (inline || event.nativeEvent.pointerType === "touch") return;
    cancelHover();
    timer.current = setTimeout(() => setPage(null), CLOSE_GRACE);
  }

  const sort = effectiveSort(options);
  const separator = (
    <View
      style={{ height: 1, marginVertical: 4, marginHorizontal: -4, backgroundColor: colors.border }}
    />
  );
  const link = (id: Page, value?: string) => (
    <View
      onLayout={({ nativeEvent }) => {
        rowOffsets.current[id] = nativeEvent.layout.y;
      }}
      onPointerEnter={(event) => {
        if (inline || event.nativeEvent.pointerType === "touch") return;
        cancelHover();
        if (page !== id) timer.current = setTimeout(() => openPage(id), OPEN_DELAY);
      }}
      onPointerLeave={leave}
    >
      <MenuRow
        view={view}
        next={flyoutLeft === leftEdge ? "left" : "right"}
        expanded={page === id}
        label={t(pageKeys[id])}
        value={value}
        onPress={() => openPage(id)}
      />
    </View>
  );
  const filterLink = (id: Filter) =>
    link(id, options[id].length ? String(options[id].length) : undefined);

  function choice<T extends "grouping" | "sort" | "titleSource">(
    key: T,
    value: SidebarState[T],
    label: string,
    icon: string,
  ) {
    const selected = key === "sort" ? sort === value : options[key] === value;
    return (
      <MenuRow
        view={view}
        label={label}
        icon={icon}
        checked={selected}
        disabled={saving}
        onPress={() => {
          if (key === "sort") {
            const hasManualOrder =
              Object.keys(options.workspaceOrders).some((k) => k !== "pinned") ||
              Object.keys(options.projectOrder).length > 0 ||
              options.hostOrder.length > 0;
            if (!selected || hasManualOrder) {
              const pinnedOrder = options.workspaceOrders.pinned;
              change({
                sort: value as SidebarState["sort"],
                workspaceOrders: pinnedOrder?.length ? { pinned: pinnedOrder } : {},
                workspaceOrderUpdatedAt: {},
                projectOrder: {},
                projectOrderUpdatedAt: {},
                hostOrder: [],
                hostOrderUpdatedAt: undefined,
              });
            }
          } else if (!selected) {
            change({ [key]: value });
          }
          close();
        }}
      />
    );
  }

  function filterRow(
    key: Filter,
    id: string | null,
    label: string,
    opts?: { icon?: string; leading?: ReactNode; value?: string; project?: ProjectRef },
  ) {
    const selected = options[key] as readonly string[];
    const checked = id === null ? !selected.length : selected.includes(id);
    return (
      <MenuRow
        key={id === null ? "all" : "item:" + id}
        view={view}
        label={label}
        icon={opts?.icon}
        leading={opts?.leading}
        project={opts?.project}
        value={opts?.value}
        checked={checked}
        disabled={saving}
        onPress={() => {
          const next =
            id === null ? [] : checked ? selected.filter((v) => v !== id) : [...selected, id];
          change({ [key]: next } as Partial<SidebarState>);
        }}
      />
    );
  }

  function contents(page: Page | null): ReactNode {
    switch (page) {
      case "grouping":
        return (
          <>
            {choice(page, "project", t(groupNameKeys.project), "Server")}
            {choice(page, "provider", t(groupNameKeys.provider), "Bot")}
            {choice(page, "date", t(groupNameKeys.date), "Calendar")}
            {choice(page, "label", t(groupNameKeys.label), "Tag")}
            {choice(page, "status", t(groupNameKeys.status), "CircleDashed")}
            {choice(page, "none", t(groupNameKeys.none), "List")}
          </>
        );
      case "sort":
        return (
          <>
            {choice(page, "created", t(sortNameKeys.created), "Calendar")}
            {choice(page, "lastPrompt", t(sortNameKeys.lastPrompt), "Clock")}
            {options.grouping !== "project" && options.grouping !== "status" && (
              <>
                {choice(page, "status", t(sortNameKeys.status), "CircleDashed")}
                {choice(page, "statusChange", t(sortNameKeys.statusChange), "History")}
              </>
            )}
          </>
        );
      case "titleSource":
        return (
          <>
            {choice(page, "title", t(titleNameKeys.title), "Type")}
            {choice(page, "branch", t(titleNameKeys.branch), "GitBranch")}
          </>
        );
      case "display":
        return (
          <>
            {displayItems.map(([key, labelKeyId, icon]) => (
              <MenuRow
                key={key}
                view={view}
                label={t(labelKeyId)}
                icon={icon}
                checked={options[key]}
                disabled={saving}
                onPress={() => change({ [key]: !options[key] })}
              />
            ))}
            {separator}
            <MenuRow
              view={view}
              label={t("displayLastActivity")}
              icon="Clock"
              checked={options.trailing === "timestamp"}
              disabled={saving}
              onPress={() => change({ trailing: options.trailing === "timestamp" ? "none" : "timestamp" })}
            />
          </>
        );
      case "statusFilters":
        return (
          <>
            {filterRow(page, null, t("allStatuses"))}
            {separator}
            {indicatorOrder.map((status) => {
              const count = statusCounts.get(status);
              return filterRow("statusFilters", status, t(INDICATOR_LABEL_KEY[status]), {
                leading: <StatusGlyph status={status} view={view} size="badge" />,
                value: count ? String(count) : undefined,
              });
            })}
          </>
        );
      case "providerFilters":
        return (
          <>
            {filterRow(page, null, t("allProviders"))}
            {separator}
            {providers.map((provider) =>
              filterRow("providerFilters", provider, formatProviderName(provider), {
                leading: <ProviderIcon provider={provider} size={13} />,
              }),
            )}
          </>
        );
      case "hostFilters":
        return (
          <>
            {filterRow(page, null, t("allHosts"))}
            {separator}
            {[...hosts].map(([id, label]) =>
              filterRow("hostFilters", id, label, { icon: icons.get(id) }),
            )}
          </>
        );
      case "projectFilters":
        return (
          <>
            {filterRow(page, null, t("allProjects"))}
            {separator}
            {filterRow(page, "", t("noProject"), { icon: "Folder" })}
            {projects.map(({ key, title, items: [ref] }) =>
              filterRow("projectFilters", key, title || ref.id, {
                value: hosts.get(ref.hostId),
                project: ref,
              }),
            )}
          </>
        );
      case "labelFilters":
        return (
          <>
            {filterRow(page, null, t("allLabels"))}
            {separator}
            {filterRow(page, "", t("noLabel"), { icon: "Circle" })}
            <LabelChoices
              selected={options.labelFilters}
              render={(key, name) => filterRow("labelFilters", key, name, { icon: "Tag" })}
            />
          </>
        );
      default:
        return (
          <>
            {link("grouping", t(groupNameKeys[options.grouping]))}
            {options.grouping !== "status" && link("sort", t(sortNameKeys[sort]))}
            {link("titleSource", t(titleNameKeys[options.titleSource]))}
            {link("display")}
            {separator}
            {filterLink("statusFilters")}
            {providers.length > 0 && filterLink("providerFilters")}
            {filterLink("hostFilters")}
            {filterLink("projectFilters")}
            {filterLink("labelFilters")}
            {separator}
            <MenuRow
              view={view}
              label={t("displayShowBackground")}
              checked={options.showBackground}
              disabled={saving}
              onPress={() => {
                change({ showBackground: !options.showBackground });
                close();
              }}
            />
            {openSettings && (
              <>
                {separator}
                <MenuRow
                  view={view}
                  label={t("sidebarSettingsEllipsis")}
                  icon="SlidersHorizontal"
                  onPress={() => {
                    close();
                    openSettings("host-icons");
                  }}
                />
              </>
            )}
          </>
        );
    }
  }

  const surface: ViewStyle = {
    position: "absolute",
    width: menuWidth,
    borderRadius: 9,
    overflow: "hidden",
    backgroundColor: colors.surface1,
    borderColor: colors.border,
    borderWidth: 1,
    padding: 4,
    shadowColor: colors.surface0,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 12,
    shadowOpacity: 0.32,
    elevation: 4,
  };
  const mainPage = inline ? page : null;

  return (
    <View style={{ flex: 1 }} accessibilityViewIsModal>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("viewOptionsCloseAria")}
        onPress={close}
        style={{ flex: 1 }}
      />
      <View
        style={[surface, position]}
        onLayout={({ nativeEvent }) => setRootTop(nativeEvent.layout.y)}
      >
        {mainPage && (
          <>
            <MenuRow
              view={view}
              label={t(pageKeys[mainPage])}
              icon="ChevronLeft"
              onPress={() => setPage(null)}
            />
            {separator}
          </>
        )}
        <ScrollView
          key={mainPage ?? "root"}
          style={{ flexShrink: 1 }}
          keyboardShouldPersistTaps="handled"
          onScroll={
            inline
              ? undefined
              : ({ nativeEvent }) => {
                  scrollOffset.current = nativeEvent.contentOffset.y;
                  cancelHover();
                  setPage(null);
                }
          }
          scrollEventThrottle={16}
        >
          {contents(mainPage)}
        </ScrollView>
      </View>
      {page && flyoutLeft !== null && (
        <View
          onPointerEnter={(event) => {
            if (event.nativeEvent.pointerType !== "touch") cancelHover();
          }}
          onPointerLeave={leave}
          onLayout={({ nativeEvent }) => setFlyoutHeight(nativeEvent.layout.height)}
          style={[
            surface,
            {
              left: flyoutLeft,
              top: Math.max(8, Math.min(rootTop + rowTop, height - flyoutHeight - 8)),
              maxHeight: height - 16,
            },
          ]}
        >
          <ScrollView key={page} style={{ flexShrink: 1 }} keyboardShouldPersistTaps="handled">
            {contents(page)}
          </ScrollView>
        </View>
      )}
    </View>
  );
}

// Read the full label catalog only while its picker is open. Filtering the
// sidebar must not remove the choices that let the user undo a filter.
function LabelChoices({
  selected,
  render,
}: {
  selected: string[];
  render: (key: string, name: string) => ReactNode;
}) {
  const groups = useWorkspaces({
    groupBy: (item) => item.labels.map((name) => ({ key: labelKey(name), title: name })),
  });
  const labels = new Map(groups.map(({ key, title }) => [key, title ?? key]));
  for (const key of selected) if (!labels.has(key)) labels.set(key, key);
  labels.delete("");
  return (
    <>
      {[...labels].sort((a, b) => a[1].localeCompare(b[1])).map(([key, name]) => render(key, name))}
    </>
  );
}
