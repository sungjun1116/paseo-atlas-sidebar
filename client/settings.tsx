import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Platform, Pressable, Text, useWindowDimensions, View } from "react-native";
import {
  useHosts,
  useProjects,
  useSettings,
  useTranslation,
  type PluginHostSummary,
  type PluginSurfaceProps,
} from "@getpaseo/plugin/client";
import { Icon, Shortcut } from "@getpaseo/plugin/client/ui";
import {
  HOST_ICONS,
  HOST_SYSTEMS,
  sidebarState,
  type DensityPreset,
  type FontScale,
  type HostIconKind,
  type RowLayout,
  type SearchBarShape,
  type SelectionStyle,
  type SidebarState,
} from "../shared/settings";
import {
  HOST_ICON_LUCIDE,
  inferHostIconKind,
  resolveHostIconKind,
} from "./host-icons";
import { resolveAppearance, withAlpha } from "./model";
import { selectionVisual } from "./rows";
import { HOST_ICON_LABEL_KEY, sidebarText, type SidebarMessageKey } from "./strings";

type StudioTab = "style" | "groups" | "hosts";
type IconSelection = "auto" | HostIconKind;
type SystemSelection = "auto" | (typeof HOST_SYSTEMS)[number];
type Colors = PluginSurfaceProps["theme"]["colors"];

interface StylePreset {
  readonly id: string;
  readonly labelKey: SidebarMessageKey;
  readonly captionKey: SidebarMessageKey;
  readonly patch: Pick<
    SidebarState,
    "densityPreset" | "fontScale" | "rowLayout" | "selectionStyle" | "boldActiveTitle"
  >;
}

const STYLE_PRESETS: readonly StylePreset[] = [
  {
    id: "paseo",
    labelKey: "presetPaseoLabel",
    captionKey: "presetPaseoCaption",
    patch: {
      densityPreset: "standard",
      fontScale: "standard",
      rowLayout: "two-line",
      selectionStyle: "neutral",
      boldActiveTitle: true,
    },
  },
  {
    id: "dense",
    labelKey: "presetDenseLabel",
    captionKey: "presetDenseCaption",
    patch: {
      densityPreset: "compact",
      fontScale: "small",
      rowLayout: "single",
      selectionStyle: "accent-bar",
      boldActiveTitle: true,
    },
  },
  {
    id: "relaxed",
    labelKey: "presetRelaxedLabel",
    captionKey: "presetRelaxedCaption",
    patch: {
      densityPreset: "relaxed",
      fontScale: "large",
      rowLayout: "two-line",
      selectionStyle: "accent-fill",
      boldActiveTitle: true,
    },
  },
];

function matchesPreset(values: SidebarState, preset: StylePreset): boolean {
  const p = preset.patch;
  return (
    values.densityPreset === p.densityPreset &&
    values.fontScale === p.fontScale &&
    values.rowLayout === p.rowLayout &&
    values.selectionStyle === p.selectionStyle &&
    values.boldActiveTitle === p.boldActiveTitle
  );
}

function StudioBlock({
  title,
  meta,
  colors,
  children,
}: {
  title: string;
  meta?: string;
  colors: Colors;
  children: ReactNode;
}) {
  return (
    <View style={{ gap: 7 }}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          paddingHorizontal: 2,
        }}
      >
        <Text
          style={{
            fontSize: 11.5,
            fontWeight: "600",
            color: colors.foregroundMuted,
            letterSpacing: 0.2,
          }}
        >
          {title}
        </Text>
        {meta ? (
          <Text style={{ fontSize: 11, color: colors.foregroundMuted, opacity: 0.78 }}>{meta}</Text>
        ) : null}
      </View>
      {children}
    </View>
  );
}

function StudioCard({
  colors,
  padding = 12,
  gap = 10,
  children,
}: {
  colors: Colors;
  padding?: number;
  gap?: number;
  children: ReactNode;
}) {
  return (
    <View
      style={{
        backgroundColor: colors.surface1,
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: 11,
        padding,
        gap,
      }}
    >
      {children}
    </View>
  );
}

function StepTrack<Value extends string>({
  value,
  options,
  disabled,
  onValueChange,
  colors,
}: {
  value: Value;
  options: readonly { readonly value: Value; readonly label: string }[];
  disabled?: boolean;
  onValueChange: (next: Value) => void;
  colors: Colors;
}) {
  return (
    <View
      accessibilityRole="radiogroup"
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 3,
        padding: 3,
        borderRadius: 8,
        backgroundColor: colors.surface0,
        borderWidth: 1,
        borderColor: colors.border,
        opacity: disabled ? 0.5 : 1,
      }}
    >
      {options.map((opt) => {
        const active = value === opt.value;
        return (
          <Pressable
            key={opt.value}
            accessibilityRole="radio"
            accessibilityLabel={opt.label}
            accessibilityState={{ checked: active, disabled: Boolean(disabled) }}
            disabled={disabled}
            onPress={() => {
              if (!active) onValueChange(opt.value);
            }}
            style={({ pressed }) => ({
              flex: 1,
              alignItems: "center",
              justifyContent: "center",
              paddingVertical: 5,
              paddingHorizontal: 8,
              borderRadius: 6,
              backgroundColor: active
                ? colors.foreground
                : !disabled && pressed
                  ? colors.surface2
                  : "transparent",
            })}
          >
            <Text
              numberOfLines={1}
              style={{
                fontSize: 12,
                fontWeight: active ? "600" : "400",
                color: active ? colors.surface0 : colors.foregroundMuted,
              }}
            >
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function StudioToggleRow({
  label,
  hint,
  value,
  disabled,
  onValueChange,
  colors,
  divider,
}: {
  label: string;
  hint?: string;
  value: boolean;
  disabled?: boolean;
  onValueChange: (next: boolean) => void;
  colors: Colors;
  divider?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value, disabled: Boolean(disabled) }}
      disabled={disabled}
      onPress={() => onValueChange(!value)}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 12,
        paddingVertical: 9,
        paddingHorizontal: 12,
        borderTopWidth: divider ? 1 : 0,
        borderTopColor: colors.border,
        backgroundColor: !disabled && pressed ? colors.surface2 : undefined,
        opacity: disabled ? 0.55 : 1,
      })}
    >
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text style={{ fontSize: 13, fontWeight: "500", color: colors.foreground }}>{label}</Text>
        {hint ? (
          <Text style={{ fontSize: 11.5, lineHeight: 16, color: colors.foregroundMuted }}>
            {hint}
          </Text>
        ) : null}
      </View>
      <View
        style={{
          width: 34,
          height: 19,
          borderRadius: 999,
          padding: 2,
          justifyContent: "center",
          alignItems: value ? "flex-end" : "flex-start",
          backgroundColor: value ? colors.accent : colors.surface2,
          borderWidth: 1,
          borderColor: value ? colors.accent : colors.border,
          flexShrink: 0,
        }}
      >
        <View
          style={{
            width: 13,
            height: 13,
            borderRadius: 999,
            backgroundColor: value ? colors.accentForeground : colors.foregroundMuted,
          }}
        />
      </View>
    </Pressable>
  );
}

function StudioActionRow({
  label,
  hint,
  actionLabel,
  danger,
  disabled,
  onPress,
  colors,
  divider,
}: {
  label: string;
  hint?: string;
  actionLabel: string;
  danger?: boolean;
  disabled?: boolean;
  onPress: () => void;
  colors: Colors;
  divider?: boolean;
}) {
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 12,
        paddingVertical: 10,
        paddingHorizontal: 12,
        borderTopWidth: divider ? 1 : 0,
        borderTopColor: colors.border,
      }}
    >
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text style={{ fontSize: 13, fontWeight: "500", color: colors.foreground }}>{label}</Text>
        {hint ? (
          <Text style={{ fontSize: 11.5, lineHeight: 16, color: colors.foregroundMuted }}>
            {hint}
          </Text>
        ) : null}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={actionLabel}
        disabled={disabled}
        onPress={onPress}
        style={({ pressed }) => ({
          paddingHorizontal: 10,
          paddingVertical: 5,
          borderRadius: 7,
          borderWidth: 1,
          borderColor: danger ? withAlpha(colors.statusDanger, 0.45) : colors.border,
          backgroundColor: pressed
            ? colors.surface2
            : danger
              ? withAlpha(colors.statusDanger, 0.1)
              : colors.surface0,
          opacity: disabled ? 0.5 : 1,
        })}
      >
        <Text
          style={{
            fontSize: 12,
            fontWeight: "500",
            color: danger ? colors.statusDanger : colors.foreground,
          }}
        >
          {actionLabel}
        </Text>
      </Pressable>
    </View>
  );
}

function RowLayoutTile({
  layout,
  label,
  caption,
  active,
  disabled,
  onPress,
  colors,
}: {
  layout: RowLayout;
  label: string;
  caption: string;
  active: boolean;
  disabled?: boolean;
  onPress: () => void;
  colors: Colors;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ checked: active, disabled: Boolean(disabled) }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1,
        minWidth: 96,
        borderRadius: 10,
        padding: 9,
        gap: 7,
        borderWidth: 1,
        borderColor: active ? colors.accent : colors.border,
        backgroundColor: active
          ? withAlpha(colors.accent, 0.11)
          : pressed
            ? colors.surface2
            : colors.surface1,
        opacity: disabled ? 0.55 : 1,
      })}
    >
      {/* Miniature row wireframe */}
      <View
        style={{
          height: 36,
          borderRadius: 6,
          backgroundColor: colors.surface0,
          borderWidth: 1,
          borderColor: withAlpha(colors.border, 0.8),
          paddingHorizontal: 7,
          justifyContent: "center",
          gap: 4,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
          <View
            style={{
              width: 6,
              height: 6,
              borderRadius: 3,
              backgroundColor: colors.statusSuccess,
            }}
          />
          <View
            style={{
              height: 4,
              width: layout === "single" ? "44%" : "68%",
              borderRadius: 2,
              backgroundColor: active ? colors.foreground : withAlpha(colors.foreground, 0.72),
            }}
          />
          {layout === "single" && (
            <View
              style={{
                height: 4,
                width: 18,
                borderRadius: 2,
                backgroundColor: withAlpha(colors.statusSuccess, 0.65),
              }}
            />
          )}
        </View>
        {layout === "two-line" && (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 4, paddingLeft: 11 }}>
            <View
              style={{
                height: 3,
                width: 18,
                borderRadius: 1.5,
                backgroundColor: withAlpha(colors.statusSuccess, 0.6),
              }}
            />
            <View
              style={{
                height: 3,
                width: 28,
                borderRadius: 1.5,
                backgroundColor: withAlpha(colors.foregroundMuted, 0.45),
              }}
            />
          </View>
        )}
      </View>

      <View style={{ gap: 1 }}>
        <Text
          numberOfLines={1}
          style={{
            fontSize: 12,
            fontWeight: active ? "600" : "500",
            color: colors.foreground,
          }}
        >
          {label}
        </Text>
        <Text
          numberOfLines={1}
          style={{
            fontSize: 10.5,
            color: colors.foregroundMuted,
          }}
        >
          {caption}
        </Text>
      </View>
    </Pressable>
  );
}

function SelectionStyleTile({
  styleKind,
  label,
  active,
  disabled,
  onPress,
  colors,
}: {
  styleKind: SelectionStyle;
  label: string;
  active: boolean;
  disabled?: boolean;
  onPress: () => void;
  colors: Colors;
}) {
  const sel = selectionVisual(colors, styleKind);
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ checked: active, disabled: Boolean(disabled) }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1,
        minWidth: 96,
        borderRadius: 10,
        padding: 9,
        gap: 7,
        borderWidth: 1,
        borderColor: active ? colors.accent : colors.border,
        backgroundColor: active
          ? withAlpha(colors.accent, 0.11)
          : pressed
            ? colors.surface2
            : colors.surface1,
        opacity: disabled ? 0.55 : 1,
      })}
    >
      <View
        style={{
          height: 28,
          borderRadius: 6,
          backgroundColor: colors.surface0,
          padding: 3,
          justifyContent: "center",
        }}
      >
        <View
          style={{
            position: "relative",
            flex: 1,
            borderRadius: 5,
            backgroundColor: sel.backgroundColor,
            borderWidth: 1,
            borderColor: sel.borderColor,
            flexDirection: "row",
            alignItems: "center",
            paddingLeft: 9,
            gap: 5,
            overflow: "hidden",
          }}
        >
          {sel.barColor ? (
            <View
              style={{
                position: "absolute",
                left: 0,
                top: 3,
                bottom: 3,
                width: 3,
                borderRadius: 2,
                backgroundColor: sel.barColor,
              }}
            />
          ) : null}
          <View
            style={{
              width: 5,
              height: 5,
              borderRadius: 2.5,
              backgroundColor: colors.statusSuccess,
            }}
          />
          <View
            style={{
              height: 4,
              width: "56%",
              borderRadius: 2,
              backgroundColor: colors.foreground,
              opacity: 0.85,
            }}
          />
        </View>
      </View>
      <Text
        numberOfLines={1}
        style={{
          fontSize: 12,
          fontWeight: active ? "600" : "500",
          color: colors.foreground,
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function SearchShapeTile({
  shape,
  label,
  active,
  disabled,
  onPress,
  colors,
}: {
  shape: SearchBarShape;
  label: string;
  active: boolean;
  disabled?: boolean;
  onPress: () => void;
  colors: Colors;
}) {
  const pill = shape === "pill";
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ checked: active, disabled: Boolean(disabled) }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        minHeight: 32,
        paddingLeft: pill ? 11 : 9,
        paddingRight: 8,
        borderRadius: pill ? 999 : 8,
        borderWidth: 1,
        borderColor: active ? colors.accent : colors.border,
        backgroundColor: active
          ? withAlpha(colors.accent, 0.12)
          : pressed
            ? colors.surface2
            : colors.surface0,
        opacity: disabled ? 0.55 : 1,
      })}
    >
      <Icon
        name="Search"
        size={12}
        color={active ? colors.foreground : colors.foregroundMuted}
      />
      <Text
        numberOfLines={1}
        style={{
          flex: 1,
          fontSize: 12,
          fontWeight: active ? "600" : "400",
          color: active ? colors.foreground : colors.foregroundMuted,
        }}
      >
        {label}
      </Text>
      <View style={{ width: 1, height: 11, backgroundColor: colors.border }} />
      <Icon
        name="Settings2"
        size={11}
        color={active ? colors.accent : colors.foregroundMuted}
      />
    </Pressable>
  );
}

function StudioPreview({
  values,
  theme,
  hosts,
}: {
  values: SidebarState;
  theme: PluginSurfaceProps["theme"];
  hosts: readonly PluginHostSummary[];
}) {
  const { t } = useTranslation(sidebarText);
  const [hostCollapsed, setHostCollapsed] = useState(false);
  const [peekOpen, setPeekOpen] = useState(false);
  const { colors } = theme;
  const m = resolveAppearance(
    values.densityPreset,
    values.fontScale,
    theme.fontSize?.base ?? 14,
    theme.fontSize?.sm ?? 12,
  );
  const sel = selectionVisual(colors, values.selectionStyle);
  const showTwoLine = values.rowLayout === "two-line";
  const showSingleInline = values.rowLayout === "single";

  const primaryHost = hosts[0];
  const secondaryHost = hosts[1];
  const primaryName = primaryHost?.label || primaryHost?.serverId || "mac";
  const primaryIconKind = primaryHost
    ? resolveHostIconKind(primaryHost, values.hostIcons)
    : "laptop";
  const primarySystemRaw = primaryHost
    ? values.hostSystems[primaryHost.serverId] ?? "macOS"
    : "macOS";
  const primarySystem = primarySystemRaw === "기타" ? t("systemOther") : primarySystemRaw;

  const secondaryName = secondaryHost?.label || secondaryHost?.serverId || "dev-linux";
  const secondaryIconKind = secondaryHost
    ? resolveHostIconKind(secondaryHost, values.hostIcons)
    : "cloud";
  const secondarySystemRaw = secondaryHost
    ? values.hostSystems[secondaryHost.serverId] ?? "Linux"
    : "Linux";
  const secondarySystem = secondarySystemRaw === "기타" ? t("systemOther") : secondarySystemRaw;

  const showWorkspaces = !hostCollapsed || (values.keepSelectedVisible && peekOpen);
  const showProject = !hostCollapsed || values.keepSelectedVisible;

  return (
    <View
      style={{
        borderRadius: 12,
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.surface0,
        overflow: "hidden",
      }}
    >
      {/* Preview studio header */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 6,
          paddingHorizontal: 10,
          paddingVertical: 8,
          backgroundColor: colors.surface1,
          borderBottomWidth: 1,
          borderBottomColor: colors.border,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <View
            style={{
              width: 6,
              height: 6,
              borderRadius: 3,
              backgroundColor: colors.accent,
            }}
          />
          <Text style={{ fontSize: 11.5, fontWeight: "600", color: colors.foreground }}>
            {t("liveCanvas")}
          </Text>
          <Text
            style={{
              fontSize: 10.5,
              color: colors.foregroundMuted,
              fontVariant: ["tabular-nums"],
            }}
          >
            {m.headerSize}·{m.projectSize}·{m.base}px
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={hostCollapsed ? t("previewExpandHostAria") : t("previewCollapseHostAria")}
          onPress={() => {
            setHostCollapsed((prev) => !prev);
            setPeekOpen(false);
          }}
          style={({ pressed }) => ({
            paddingHorizontal: 7,
            paddingVertical: 3,
            borderRadius: 6,
            borderWidth: 1,
            borderColor: colors.border,
            backgroundColor: pressed ? colors.surface2 : colors.surface0,
          })}
        >
          <Text style={{ fontSize: 10.5, color: colors.foregroundMuted }}>
            {hostCollapsed ? t("previewExpandHost") : t("previewCollapseTest")}
          </Text>
        </Pressable>
      </View>

      {/* Mini sidebar canvas */}
      <View style={{ padding: 10, gap: 4 }}>
        {/* Unified search capsule */}
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 5,
            minHeight: 30,
            paddingLeft: values.searchBarShape === "pill" ? 11 : 8,
            paddingRight: values.searchBarShape === "pill" ? 6 : 5,
            marginBottom: 4,
            borderRadius: values.searchBarShape === "pill" ? 999 : 8,
            backgroundColor: colors.surface1,
            borderWidth: 1,
            borderColor: colors.border,
          }}
        >
          <Icon name="Search" size={12} color={colors.foregroundMuted} />
          <Text style={{ flex: 1, fontSize: m.sm, color: colors.foregroundMuted }}>
            {t("searchPlaceholder")}
          </Text>
          <View style={{ width: 1, height: 13, backgroundColor: colors.border }} />
          <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
            <Icon name="ChevronsDownUp" size={11} color={colors.foregroundMuted} />
            <Icon name="ChevronsUpDown" size={11} color={colors.foregroundMuted} />
            <Icon name="Settings2" size={11} color={colors.foregroundMuted} />
          </View>
        </View>

        {/* Primary host header */}
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setHostCollapsed((prev) => !prev);
            setPeekOpen(false);
          }}
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 7,
            minHeight: m.headerMinHeight - 4,
            paddingHorizontal: 4,
          }}
        >
          <Icon
            name={HOST_ICON_LUCIDE[primaryIconKind]}
            size={15}
            color={colors.foregroundMuted}
          />
          <Text
            numberOfLines={1}
            style={{
              flexShrink: 1,
              fontSize: m.headerSize,
              lineHeight: m.headerLine,
              fontWeight: "400",
              color: colors.foreground,
              opacity: 0.9,
            }}
          >
            {primaryName}
          </Text>
          <Icon
            name={hostCollapsed ? "ChevronRight" : "ChevronDown"}
            size={12}
            color={colors.foregroundMuted}
          />
          <View style={{ flex: 1 }} />
          {values.showOperatingSystem && (
            <Text style={{ fontSize: 10, color: colors.foregroundMuted, opacity: 0.72 }}>
              {primarySystem}
            </Text>
          )}
          <View
            style={{
              width: 6,
              height: 6,
              borderRadius: 3,
              backgroundColor: colors.statusSuccess,
            }}
          />
        </Pressable>

        {/* Project & workspaces */}
        {showProject && (
          <View style={{ gap: 2 }}>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                if (hostCollapsed) setPeekOpen((prev) => !prev);
              }}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 6,
                minHeight: m.projectMinHeight - 2,
                paddingLeft: 10,
                paddingRight: 4,
              }}
            >
              {values.showProjectIcons && (
                <Icon name="Folder" size={13} color={colors.foregroundMuted} />
              )}
              <Text
                numberOfLines={1}
                style={{
                  flex: 1,
                  fontSize: m.projectSize,
                  lineHeight: m.projectLine,
                  fontWeight: "500",
                  color: colors.foregroundMuted,
                }}
              >
                atlas-sidebar
              </Text>
              {hostCollapsed && !peekOpen ? (
                <View
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: 3,
                    backgroundColor: colors.statusSuccess,
                  }}
                />
              ) : (
                <Text style={{ fontSize: m.microSize, color: colors.foregroundMuted, opacity: 0.6 }}>
                  2
                </Text>
              )}
            </Pressable>

            {showWorkspaces && (
              <View style={{ position: "relative", paddingLeft: 24, gap: m.rowGap }}>
                {/* Subtle vertical guide rail */}
                <View
                  pointerEvents="none"
                  style={{
                    position: "absolute",
                    left: 16,
                    top: 2,
                    bottom: 2,
                    width: 1,
                    backgroundColor: colors.border,
                  }}
                />

                {/* Active workspace row */}
                <View
                  style={{
                    position: "relative",
                    minHeight: showTwoLine ? m.rowMinHeightTwoLine : m.rowMinHeightSingle,
                    paddingHorizontal: 7,
                    paddingVertical: m.rowPaddingY,
                    borderRadius: 7,
                    overflow: "hidden",
                    borderWidth: 1,
                    borderColor: sel.borderColor,
                    backgroundColor: sel.backgroundColor,
                    flexDirection: "row",
                    alignItems: showTwoLine ? "flex-start" : "center",
                    gap: 6,
                  }}
                >
                  {sel.barColor ? (
                    <View
                      style={{
                        position: "absolute",
                        left: 0,
                        top: 5,
                        bottom: 5,
                        width: 2.5,
                        borderRadius: 2,
                        backgroundColor: sel.barColor,
                      }}
                    />
                  ) : null}
                  <View
                    style={{
                      width: 12,
                      height: m.titleLine,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <View
                      style={{
                        width: 7,
                        height: 7,
                        borderRadius: 3.5,
                        borderWidth: 1.5,
                        borderColor: colors.statusSuccess,
                      }}
                    />
                  </View>
                  <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                      <Text
                        numberOfLines={1}
                        style={{
                          flexShrink: 1,
                          fontSize: m.base,
                          lineHeight: m.titleLine,
                          fontWeight: values.boldActiveTitle ? "600" : "400",
                          color: colors.foreground,
                        }}
                      >
                        sidebar-studio
                      </Text>
                      {showSingleInline && (
                        <Text
                          numberOfLines={1}
                          style={{ fontSize: m.microSize, color: colors.statusSuccess }}
                        >
                          {t("statusRunning")}
                        </Text>
                      )}
                    </View>
                    {showTwoLine && (
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                        <Text
                          style={{
                            fontSize: m.metaSize,
                            lineHeight: m.metaLine,
                            color: colors.statusSuccess,
                          }}
                        >
                          {t("statusRunning")}
                        </Text>
                        <Text
                          numberOfLines={1}
                          style={{
                            flexShrink: 1,
                            fontSize: m.metaSize,
                            lineHeight: m.metaLine,
                            color: colors.foregroundMuted,
                          }}
                        >
                          feat/studio
                        </Text>
                      </View>
                    )}
                  </View>
                  {values.showHoverActions ? (
                    <Icon name="Pin" size={11} color={colors.foregroundMuted} />
                  ) : (
                    <Text
                      style={{ fontSize: m.microSize, color: colors.foregroundMuted, opacity: 0.7 }}
                    >
                      {t("timeJustNow")}
                    </Text>
                  )}
                </View>

                {/* Optional child thread row */}
                {values.showChildren && (
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 5,
                      paddingLeft: m.childIndent,
                      paddingVertical: 2,
                    }}
                  >
                    <Icon name="MessageSquare" size={11} color={colors.foregroundMuted} />
                    <Text
                      numberOfLines={1}
                      style={{
                        flex: 1,
                        fontSize: m.groupSize,
                        color: colors.foregroundMuted,
                      }}
                    >
                      {t("previewChildTitle")}
                    </Text>
                  </View>
                )}

                {/* Secondary workspace row */}
                <View
                  style={{
                    minHeight: showTwoLine ? m.rowMinHeightTwoLine : m.rowMinHeightSingle,
                    paddingHorizontal: 7,
                    paddingVertical: m.rowPaddingY,
                    borderRadius: 7,
                    flexDirection: "row",
                    alignItems: showTwoLine ? "flex-start" : "center",
                    gap: 6,
                  }}
                >
                  <View
                    style={{
                      width: 12,
                      height: m.titleLine,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <View
                      style={{
                        width: 5,
                        height: 5,
                        borderRadius: 2.5,
                        backgroundColor: colors.foregroundMuted,
                        opacity: 0.35,
                      }}
                    />
                  </View>
                  <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
                    <Text
                      numberOfLines={1}
                      style={{
                        fontSize: m.base,
                        lineHeight: m.titleLine,
                        color: colors.foreground,
                        opacity: 0.82,
                      }}
                    >
                      fix-collapse
                    </Text>
                    {showTwoLine && (
                      <Text
                        numberOfLines={1}
                        style={{
                          fontSize: m.metaSize,
                          lineHeight: m.metaLine,
                          color: colors.foregroundMuted,
                        }}
                      >
                        main
                      </Text>
                    )}
                  </View>
                  <Text
                    style={{ fontSize: m.microSize, color: colors.foregroundMuted, opacity: 0.55 }}
                  >
                    2h
                  </Text>
                </View>
              </View>
            )}
          </View>
        )}

        {/* Secondary host row to reinforce multi-host identity */}
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 7,
            minHeight: m.headerMinHeight - 6,
            paddingHorizontal: 4,
            marginTop: 4,
            opacity: 0.72,
          }}
        >
          <Icon
            name={HOST_ICON_LUCIDE[secondaryIconKind]}
            size={14}
            color={colors.foregroundMuted}
          />
          <Text
            numberOfLines={1}
            style={{
              flexShrink: 1,
              fontSize: m.headerSize,
              lineHeight: m.headerLine,
              color: colors.foreground,
            }}
          >
            {secondaryName}
          </Text>
          <Icon name="ChevronRight" size={12} color={colors.foregroundMuted} />
          <View style={{ flex: 1 }} />
          {values.showOperatingSystem && (
            <Text style={{ fontSize: 10, color: colors.foregroundMuted }}>{secondarySystem}</Text>
          )}
        </View>
      </View>
    </View>
  );
}

export function HostIconsSettings({ theme }: PluginSurfaceProps) {
  const { t } = useTranslation(sidebarText);
  const settings = useSettings(sidebarState);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const hosts = useHosts();
  const projects = useProjects({
    orderBy: "displayName",
    groupBy: (p) => ({ key: p.ref.key, title: p.displayName }),
  });
  const [activeTab, setActiveTab] = useState<StudioTab>("style");
  const [measuredWidth, setMeasuredWidth] = useState(0);
  const [draft, setDraft] = useState<SidebarState | null>(null);
  const queuedPatchRef = useRef<Partial<SidebarState> | null>(null);
  const flushingRef = useRef(false);
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);
  const windowDims = useWindowDimensions();
  const { colors } = theme;
  const sm = theme.fontSize?.sm ?? 12;

  const flushPending = useCallback(async () => {
    if (flushingRef.current) return;
    flushingRef.current = true;
    try {
      while (queuedPatchRef.current) {
        const latest = settingsRef.current;
        if (latest.status !== "ready") break;
        const delta = queuedPatchRef.current;
        queuedPatchRef.current = null;
        const nextValues: SidebarState = { ...latest.values, ...delta };
        const ok = await latest.save(nextValues, latest.revision);
        if (!ok) {
          await latest.reload();
          const refreshed = settingsRef.current;
          if (refreshed.status === "ready") {
            const mergedDelta = { ...delta, ...(queuedPatchRef.current ?? {}) };
            queuedPatchRef.current = null;
            await refreshed.save({ ...refreshed.values, ...mergedDelta }, refreshed.revision);
          }
        }
      }
    } finally {
      flushingRef.current = false;
      if (mountedRef.current && !queuedPatchRef.current) {
        setDraft(null);
      }
    }
  }, []);

  if (settings.status === "loading") {
    return (
      <View style={{ padding: 16 }}>
        <Text style={{ fontSize: sm, color: colors.foregroundMuted }}>{t("loadingSettings")}</Text>
      </View>
    );
  }

  if (settings.status !== "ready") {
    return (
      <View style={{ padding: 16 }}>
        <Text style={{ fontSize: sm, color: colors.statusDanger }}>{settings.error}</Text>
      </View>
    );
  }

  const values = draft ?? settings.values;
  const overrides = values.hostIcons;
  const projectNames = new Map(projects.map((p) => [p.key, p.title || p.key]));
  const hasCustomOrder =
    values.pinnedHosts.length > 0 ||
    values.hostOrder.length > 0 ||
    values.pinnedProjects.length > 0 ||
    Object.keys(values.projectOrder).length > 0;
  const hasWorkspaceOrder = Object.keys(values.workspaceOrders).length > 0;

  const effectiveWidth = measuredWidth || (windowDims.width >= 960 ? 640 : 480);
  const isSplit = effectiveWidth >= 560;

  function patch(next: Partial<SidebarState>) {
    if (settingsRef.current.status !== "ready") return;
    const base = draft ?? settingsRef.current.values;
    setDraft({ ...base, ...next });
    queuedPatchRef.current = { ...(queuedPatchRef.current ?? {}), ...next };
    void flushPending();
  }

  function setHostIcon(serverId: string, value: IconSelection) {
    const next = { ...values.hostIcons };
    if (value === "auto") delete next[serverId];
    else next[serverId] = value;
    patch({ hostIcons: next });
  }

  function setHostSystem(serverId: string, value: SystemSelection) {
    const next = { ...values.hostSystems };
    if (value === "auto") delete next[serverId];
    else next[serverId] = value;
    patch({ hostSystems: next });
  }

  const rowLimitValue =
    values.maxRowsPerGroup === 5 || values.maxRowsPerGroup === 10 || values.maxRowsPerGroup === 15
      ? String(values.maxRowsPerGroup)
      : "0";

  const rowLimitChoices = [
    { value: "0", label: t("limitUnlimited") },
    { value: "5", label: t("limitCount", { count: 5 }) },
    { value: "10", label: t("limitCount", { count: 10 }) },
    { value: "15", label: t("limitCount", { count: 15 }) },
  ] as const;

  const tabs: readonly { id: StudioTab; label: string; icon: string; badge?: number }[] = [
    { id: "style", label: t("tabStyle"), icon: "SlidersHorizontal" },
    {
      id: "groups",
      label: t("tabGroups"),
      icon: "Layers",
      badge: values.hiddenProjects.length || undefined,
    },
    {
      id: "hosts",
      label: t("tabHosts"),
      icon: "Server",
      badge: hosts.length || undefined,
    },
  ];

  const previewNode = <StudioPreview values={values} theme={theme} hosts={hosts} />;

  return (
    <View
      onLayout={(event) => {
        const nextWidth = Math.round(event.nativeEvent.layout.width);
        if (nextWidth > 0 && Math.abs(nextWidth - measuredWidth) > 4) {
          setMeasuredWidth(nextWidth);
        }
      }}
      style={{ gap: 14 }}
    >
      {/* Top Workbench Navigation + Shortcut */}
      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 10,
          paddingBottom: 12,
          borderBottomWidth: 1,
          borderBottomColor: colors.border,
        }}
      >
        <View
          accessibilityRole="tablist"
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 3,
            padding: 3,
            borderRadius: 10,
            backgroundColor: colors.surface0,
            borderWidth: 1,
            borderColor: colors.border,
          }}
        >
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <Pressable
                key={tab.id}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                onPress={() => setActiveTab(tab.id)}
                style={({ pressed }) => ({
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                  paddingHorizontal: 11,
                  paddingVertical: 6,
                  borderRadius: 7,
                  borderWidth: 1,
                  borderColor: active ? withAlpha(colors.foreground, 0.14) : "transparent",
                  backgroundColor: active
                    ? colors.surface2
                    : pressed
                      ? colors.surface1
                      : "transparent",
                })}
              >
                <Icon
                  name={tab.icon}
                  size={13}
                  color={active ? colors.accent : colors.foregroundMuted}
                />
                <Text
                  style={{
                    fontSize: 12.5,
                    fontWeight: active ? "600" : "500",
                    color: active ? colors.foreground : colors.foregroundMuted,
                  }}
                >
                  {tab.label}
                </Text>
                {tab.badge ? (
                  <View
                    style={{
                      paddingHorizontal: 5,
                      paddingVertical: 1,
                      borderRadius: 999,
                      backgroundColor: active
                        ? withAlpha(colors.accent, 0.18)
                        : colors.surface1,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 10.5,
                        fontWeight: "600",
                        color: active ? colors.accent : colors.foregroundMuted,
                        fontVariant: ["tabular-nums"],
                      }}
                    >
                      {tab.badge}
                    </Text>
                  </View>
                ) : null}
              </Pressable>
            );
          })}
        </View>

        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Text style={{ fontSize: 11.5, color: colors.foregroundMuted }}>
            {t("shortcutSearchFocus")}
          </Text>
          <Shortcut action="focus-search" />
        </View>
      </View>

      {/* Responsive Split Studio: Controls (left) + Live Canvas (right) */}
      <View
        style={{
          flexDirection: isSplit ? "row" : "column",
          alignItems: "flex-start",
          gap: 16,
        }}
      >
        {!isSplit && <View style={{ width: "100%" }}>{previewNode}</View>}

        {/* Active Tab Controls */}
        <View style={{ flex: 1, width: isSplit ? undefined : "100%", minWidth: 0, gap: 16 }}>
          {activeTab === "style" && (
            <>
              <StudioBlock title={t("blockPresets")} meta={t("blockPresetsMeta")} colors={colors}>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                  {STYLE_PRESETS.map((preset) => {
                    const active = matchesPreset(values, preset);
                    return (
                      <Pressable
                        key={preset.id}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active, disabled: settings.saving }}
                        disabled={settings.saving}
                        onPress={() => patch(preset.patch)}
                        style={({ pressed }) => ({
                          flex: 1,
                          minWidth: 100,
                          borderRadius: 10,
                          padding: 10,
                          gap: 3,
                          borderWidth: 1,
                          borderColor: active ? colors.accent : colors.border,
                          backgroundColor: active
                            ? withAlpha(colors.accent, 0.11)
                            : pressed
                              ? colors.surface2
                              : colors.surface1,
                          opacity: settings.saving ? 0.55 : 1,
                        })}
                      >
                        <View
                          style={{
                            flexDirection: "row",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: 4,
                          }}
                        >
                          <Text
                            numberOfLines={1}
                            style={{
                              fontSize: 12.5,
                              fontWeight: "600",
                              color: colors.foreground,
                            }}
                          >
                            {t(preset.labelKey)}
                          </Text>
                          {active && <Icon name="Check" size={12} color={colors.accent} />}
                        </View>
                        <Text
                          numberOfLines={1}
                          style={{ fontSize: 10.5, color: colors.foregroundMuted }}
                        >
                          {t(preset.captionKey)}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </StudioBlock>

              <StudioBlock
                title={t("blockRowLayout")}
                meta={t("blockRowLayoutMeta")}
                colors={colors}
              >
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                  <RowLayoutTile
                    layout="quiet"
                    label={t("layoutQuietLabel")}
                    caption={t("layoutQuietCaption")}
                    active={values.rowLayout === "quiet"}
                    disabled={settings.saving}
                    onPress={() => patch({ rowLayout: "quiet" })}
                    colors={colors}
                  />
                  <RowLayoutTile
                    layout="single"
                    label={t("layoutSingleLabel")}
                    caption={t("layoutSingleCaption")}
                    active={values.rowLayout === "single"}
                    disabled={settings.saving}
                    onPress={() => patch({ rowLayout: "single" })}
                    colors={colors}
                  />
                  <RowLayoutTile
                    layout="two-line"
                    label={t("layoutTwoLineLabel")}
                    caption={t("layoutTwoLineCaption")}
                    active={values.rowLayout === "two-line"}
                    disabled={settings.saving}
                    onPress={() => patch({ rowLayout: "two-line" })}
                    colors={colors}
                  />
                </View>
              </StudioBlock>

              <StudioBlock
                title={t("blockSelectionStyle")}
                meta={t("blockSelectionStyleMeta")}
                colors={colors}
              >
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                  <SelectionStyleTile
                    styleKind="accent-bar"
                    label={t("selectionAccentBar")}
                    active={values.selectionStyle === "accent-bar"}
                    onPress={() => patch({ selectionStyle: "accent-bar" })}
                    colors={colors}
                  />
                  <SelectionStyleTile
                    styleKind="accent-fill"
                    label={t("selectionAccentFill")}
                    active={values.selectionStyle === "accent-fill"}
                    onPress={() => patch({ selectionStyle: "accent-fill" })}
                    colors={colors}
                  />
                  <SelectionStyleTile
                    styleKind="neutral"
                    label={t("selectionNeutral")}
                    active={values.selectionStyle === "neutral"}
                    onPress={() => patch({ selectionStyle: "neutral" })}
                    colors={colors}
                  />
                </View>
              </StudioBlock>

              <StudioBlock title={t("blockSizingSearch")} colors={colors}>
                <StudioCard colors={colors} gap={12}>
                  <View style={{ gap: 5 }}>
                    <Text style={{ fontSize: 12, fontWeight: "500", color: colors.foreground }}>
                      {t("labelDensity")}
                    </Text>
                    <StepTrack<DensityPreset>
                      value={values.densityPreset}
                      disabled={settings.saving}
                      onValueChange={(densityPreset) => patch({ densityPreset })}
                      colors={colors}
                      options={[
                        { value: "compact", label: t("densityCompact") },
                        { value: "standard", label: t("densityStandard") },
                        { value: "relaxed", label: t("densityRelaxed") },
                      ]}
                    />
                  </View>

                  <View style={{ gap: 5 }}>
                    <Text style={{ fontSize: 12, fontWeight: "500", color: colors.foreground }}>
                      {t("labelFontScale")}
                    </Text>
                    <StepTrack<FontScale>
                      value={values.fontScale}
                      disabled={settings.saving}
                      onValueChange={(fontScale) => patch({ fontScale })}
                      colors={colors}
                      options={[
                        { value: "small", label: t("fontSmall") },
                        { value: "standard", label: t("fontStandard") },
                        { value: "large", label: t("fontLarge") },
                      ]}
                    />
                  </View>

                  <View style={{ gap: 5 }}>
                    <Text style={{ fontSize: 12, fontWeight: "500", color: colors.foreground }}>
                      {t("labelSearchShape")}
                    </Text>
                    <View style={{ flexDirection: "row", gap: 8 }}>
                      <SearchShapeTile
                        shape="rounded"
                        label={t("searchShapeRounded")}
                        active={values.searchBarShape === "rounded"}
                        disabled={settings.saving}
                        onPress={() => patch({ searchBarShape: "rounded" })}
                        colors={colors}
                      />
                      <SearchShapeTile
                        shape="pill"
                        label={t("searchShapePill")}
                        active={values.searchBarShape === "pill"}
                        disabled={settings.saving}
                        onPress={() => patch({ searchBarShape: "pill" })}
                        colors={colors}
                      />
                    </View>
                  </View>
                </StudioCard>
              </StudioBlock>

              <StudioBlock title={t("blockDetails")} colors={colors}>
                <StudioCard colors={colors} padding={0} gap={0}>
                  <StudioToggleRow
                    label={t("toggleBoldActiveLabel")}
                    hint={t("toggleBoldActiveHint")}
                    value={values.boldActiveTitle}
                    disabled={settings.saving}
                    onValueChange={(boldActiveTitle) => patch({ boldActiveTitle })}
                    colors={colors}
                  />
                  <StudioToggleRow
                    divider
                    label={t("toggleProjectIconsLabel")}
                    hint={t("toggleProjectIconsHint")}
                    value={values.showProjectIcons}
                    disabled={settings.saving}
                    onValueChange={(showProjectIcons) => patch({ showProjectIcons })}
                    colors={colors}
                  />
                </StudioCard>
              </StudioBlock>
            </>
          )}

          {activeTab === "groups" && (
            <>
              <StudioBlock title={t("blockGroupingMode")} colors={colors}>
                <StudioCard colors={colors} gap={10}>
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                    {(
                      [
                        { value: "project", label: t("groupProject"), icon: "Server" },
                        { value: "provider", label: t("groupProvider"), icon: "Bot" },
                        { value: "date", label: t("groupDate"), icon: "Calendar" },
                        { value: "label", label: t("groupLabel"), icon: "Tag" },
                        { value: "status", label: t("groupStatus"), icon: "CircleDashed" },
                        { value: "none", label: t("groupNone"), icon: "List" },
                      ] as const
                    ).map((opt) => {
                      const active = values.grouping === opt.value;
                      return (
                        <Pressable
                          key={opt.value}
                          accessibilityRole="radio"
                          accessibilityState={{ selected: active, disabled: settings.saving }}
                          disabled={settings.saving}
                          onPress={() => patch({ grouping: opt.value })}
                          style={({ pressed }) => ({
                            flexDirection: "row",
                            alignItems: "center",
                            gap: 6,
                            paddingHorizontal: 10,
                            paddingVertical: 7,
                            borderRadius: 8,
                            borderWidth: 1,
                            borderColor: active ? colors.accent : colors.border,
                            backgroundColor: active
                              ? withAlpha(colors.accent, 0.14)
                              : pressed
                                ? colors.surface2
                                : colors.surface0,
                          })}
                        >
                          <Icon
                            name={opt.icon}
                            size={13}
                            color={active ? colors.accent : colors.foregroundMuted}
                          />
                          <Text
                            style={{
                              fontSize: 12,
                              fontWeight: active ? "600" : "500",
                              color: active ? colors.foreground : colors.foregroundMuted,
                            }}
                          >
                            {opt.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  <Text style={{ fontSize: 11.5, color: colors.foregroundMuted }}>
                    {t("blockGroupingModeHint")}
                  </Text>
                </StudioCard>
              </StudioBlock>

              <StudioBlock title={t("blockHierarchy")} colors={colors}>
                <StudioCard colors={colors} padding={0} gap={0}>
                  <StudioToggleRow
                    label={t("toggleChildrenLabel")}
                    hint={t("toggleChildrenHint")}
                    value={values.showChildren}
                    disabled={settings.saving}
                    onValueChange={(showChildren) => patch({ showChildren })}
                    colors={colors}
                  />
                  <StudioToggleRow
                    divider
                    label={t("toggleKeepVisibleLabel")}
                    hint={t("toggleKeepVisibleHint")}
                    value={values.keepSelectedVisible}
                    disabled={settings.saving}
                    onValueChange={(keepSelectedVisible) => patch({ keepSelectedVisible })}
                    colors={colors}
                  />
                  <StudioToggleRow
                    divider
                    label={t("toggleHoverActionsLabel")}
                    hint={t("toggleHoverActionsHint")}
                    value={values.showHoverActions}
                    disabled={settings.saving}
                    onValueChange={(showHoverActions) => patch({ showHoverActions })}
                    colors={colors}
                  />
                </StudioCard>
              </StudioBlock>

              <StudioBlock
                title={t("blockMaxRows")}
                meta={t("blockMaxRowsMeta")}
                colors={colors}
              >
                <StudioCard colors={colors} gap={8}>
                  <StepTrack
                    value={rowLimitValue}
                    disabled={settings.saving}
                    onValueChange={(val) => patch({ maxRowsPerGroup: Number(val) })}
                    colors={colors}
                    options={rowLimitChoices}
                  />
                  <Text style={{ fontSize: 11.5, color: colors.foregroundMuted }}>
                    {t("maxRowsHint")}
                  </Text>
                </StudioCard>
              </StudioBlock>

              {values.hiddenProjects.length > 0 && (
                <StudioBlock
                  title={t("blockHiddenProjects", { count: values.hiddenProjects.length })}
                  colors={colors}
                >
                  <StudioCard colors={colors} padding={0} gap={0}>
                    {values.hiddenProjects.map((key, idx) => (
                      <StudioActionRow
                        key={key}
                        divider={idx > 0}
                        label={projectNames.get(key) ?? key}
                        hint={t("hiddenProjectHint")}
                        actionLabel={t("showAgain")}
                        disabled={settings.saving}
                        onPress={() =>
                          patch({
                            hiddenProjects: values.hiddenProjects.filter((k) => k !== key),
                          })
                        }
                        colors={colors}
                      />
                    ))}
                    {values.hiddenProjects.length > 1 && (
                      <StudioActionRow
                        divider
                        label={t("restoreAllHidden")}
                        actionLabel={t("showAll")}
                        disabled={settings.saving}
                        onPress={() => patch({ hiddenProjects: [] })}
                        colors={colors}
                      />
                    )}
                  </StudioCard>
                </StudioBlock>
              )}

              {(hasWorkspaceOrder || hasCustomOrder) && (
                <StudioBlock title={t("blockResetOrder")} colors={colors}>
                  <StudioCard colors={colors} padding={0} gap={0}>
                    {hasWorkspaceOrder && (
                      <StudioActionRow
                        label={t("resetWorkspaceOrderLabel")}
                        hint={t("resetWorkspaceOrderHint")}
                        actionLabel={t("reset")}
                        danger
                        disabled={settings.saving}
                        onPress={() => patch({ workspaceOrders: {}, workspaceOrderUpdatedAt: {} })}
                        colors={colors}
                      />
                    )}
                    {hasCustomOrder && (
                      <StudioActionRow
                        divider={hasWorkspaceOrder}
                        label={t("resetHostProjectOrderLabel")}
                        hint={t("resetHostProjectOrderHint")}
                        actionLabel={t("reset")}
                        danger
                        disabled={settings.saving}
                        onPress={() =>
                          patch({
                            pinnedHosts: [],
                            hostOrder: [],
                            hostOrderUpdatedAt: undefined,
                            pinnedProjects: [],
                            projectOrder: {},
                            projectOrderUpdatedAt: {},
                          })
                        }
                        colors={colors}
                      />
                    )}
                  </StudioCard>
                </StudioBlock>
              )}
            </>
          )}

          {activeTab === "hosts" && (
            <>
              <StudioBlock title={t("blockHostMeta")} colors={colors}>
                <StudioCard colors={colors} padding={0} gap={0}>
                  <StudioToggleRow
                    label={t("toggleOsLabel")}
                    hint={t("toggleOsHint")}
                    value={values.showOperatingSystem}
                    disabled={settings.saving}
                    onValueChange={(showOperatingSystem) => patch({ showOperatingSystem })}
                    colors={colors}
                  />
                </StudioCard>
              </StudioBlock>

              <StudioBlock
                title={t("blockRegisteredHosts", { count: hosts.length })}
                meta={t("blockRegisteredHostsMeta")}
                colors={colors}
              >
                {hosts.length === 0 ? (
                  <StudioCard colors={colors}>
                    <Text style={{ fontSize: sm, color: colors.foregroundMuted }}>
                      {t("emptyNoHosts")}
                    </Text>
                  </StudioCard>
                ) : (
                  <View style={{ gap: 10 }}>
                    {hosts.map((host) => {
                      const label = host.label || host.serverId;
                      const inferred = inferHostIconKind(label);
                      const currentIcon: IconSelection = Object.prototype.hasOwnProperty.call(
                        overrides,
                        host.serverId,
                      )
                        ? overrides[host.serverId]
                        : "auto";
                      const resolvedIcon = resolveHostIconKind(host, overrides);
                      const currentSystem: SystemSelection = Object.prototype.hasOwnProperty.call(
                        values.hostSystems,
                        host.serverId,
                      )
                        ? values.hostSystems[host.serverId]
                        : "auto";
                      const offline = host.status === "offline" || host.status === "error";

                      return (
                        <StudioCard key={host.serverId} colors={colors} gap={10}>
                          {/* Host header summary */}
                          <View
                            style={{
                              flexDirection: "row",
                              alignItems: "center",
                              gap: 10,
                            }}
                          >
                            <View
                              style={{
                                width: 32,
                                height: 32,
                                borderRadius: 8,
                                backgroundColor: colors.surface0,
                                borderWidth: 1,
                                borderColor: colors.border,
                                alignItems: "center",
                                justifyContent: "center",
                              }}
                            >
                              <Icon
                                name={HOST_ICON_LUCIDE[resolvedIcon]}
                                size={16}
                                color={colors.foreground}
                              />
                            </View>
                            <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
                              <Text
                                numberOfLines={1}
                                style={{
                                  fontSize: 13.5,
                                  fontWeight: "600",
                                  color: colors.foreground,
                                }}
                              >
                                {label}
                              </Text>
                              <Text style={{ fontSize: 11, color: colors.foregroundMuted }}>
                                {currentIcon === "auto"
                                  ? t("autoWithValue", { value: t(HOST_ICON_LABEL_KEY[inferred]) })
                                  : t(HOST_ICON_LABEL_KEY[currentIcon])}
                                {" · "}
                                {currentSystem === "auto"
                                  ? t("hostOsAuto")
                                  : currentSystem === "기타"
                                    ? t("systemOther")
                                    : currentSystem}
                              </Text>
                            </View>
                            <View
                              style={{
                                flexDirection: "row",
                                alignItems: "center",
                                gap: 5,
                                paddingHorizontal: 7,
                                paddingVertical: 3,
                                borderRadius: 999,
                                backgroundColor: colors.surface0,
                                borderWidth: 1,
                                borderColor: colors.border,
                              }}
                            >
                              <View
                                style={{
                                  width: 6,
                                  height: 6,
                                  borderRadius: 3,
                                  backgroundColor: offline
                                    ? colors.foregroundMuted
                                    : colors.statusSuccess,
                                }}
                              />
                              <Text style={{ fontSize: 10.5, color: colors.foregroundMuted }}>
                                {offline ? t("connectionOffline") : t("connectionConnected")}
                              </Text>
                            </View>
                          </View>

                          {/* Visual Icon Picker */}
                          <View style={{ gap: 5 }}>
                            <Text style={{ fontSize: 11, color: colors.foregroundMuted }}>
                              {t("labelIcon")}
                            </Text>
                            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 5 }}>
                              <Pressable
                                accessibilityRole="radio"
                                accessibilityState={{
                                  checked: currentIcon === "auto",
                                  disabled: settings.saving,
                                }}
                                disabled={settings.saving}
                                onPress={() => setHostIcon(host.serverId, "auto")}
                                style={({ pressed }) => ({
                                  flexDirection: "row",
                                  alignItems: "center",
                                  gap: 5,
                                  paddingHorizontal: 8,
                                  paddingVertical: 5,
                                  borderRadius: 7,
                                  borderWidth: 1,
                                  borderColor:
                                    currentIcon === "auto" ? colors.accent : colors.border,
                                  backgroundColor:
                                    currentIcon === "auto"
                                      ? withAlpha(colors.accent, 0.14)
                                      : pressed
                                        ? colors.surface2
                                        : colors.surface0,
                                })}
                              >
                                <Icon
                                  name="Sparkles"
                                  size={12}
                                  color={
                                    currentIcon === "auto"
                                      ? colors.accent
                                      : colors.foregroundMuted
                                  }
                                />
                                <Text
                                  style={{
                                    fontSize: 11.5,
                                    fontWeight: currentIcon === "auto" ? "600" : "400",
                                    color:
                                      currentIcon === "auto"
                                        ? colors.foreground
                                        : colors.foregroundMuted,
                                  }}
                                >
                                  {t("auto")}
                                </Text>
                              </Pressable>

                              {HOST_ICONS.map((kind) => {
                                const selected = currentIcon === kind;
                                const iconLabel = t(HOST_ICON_LABEL_KEY[kind]);
                                return (
                                  <Pressable
                                    key={kind}
                                    accessibilityRole="radio"
                                    accessibilityLabel={iconLabel}
                                    accessibilityState={{
                                      checked: selected,
                                      disabled: settings.saving,
                                    }}
                                    disabled={settings.saving}
                                    onPress={() => setHostIcon(host.serverId, kind)}
                                    style={({ pressed }) => ({
                                      flexDirection: "row",
                                      alignItems: "center",
                                      gap: 5,
                                      paddingHorizontal: 8,
                                      paddingVertical: 5,
                                      borderRadius: 7,
                                      borderWidth: 1,
                                      borderColor: selected ? colors.accent : colors.border,
                                      backgroundColor: selected
                                        ? withAlpha(colors.accent, 0.14)
                                        : pressed
                                          ? colors.surface2
                                          : colors.surface0,
                                    })}
                                  >
                                    <Icon
                                      name={HOST_ICON_LUCIDE[kind]}
                                      size={12}
                                      color={
                                        selected ? colors.accent : colors.foregroundMuted
                                      }
                                    />
                                    <Text
                                      style={{
                                        fontSize: 11.5,
                                        fontWeight: selected ? "600" : "400",
                                        color: selected
                                          ? colors.foreground
                                          : colors.foregroundMuted,
                                      }}
                                    >
                                      {iconLabel}
                                    </Text>
                                  </Pressable>
                                );
                              })}
                            </View>
                          </View>

                          {/* OS Chips */}
                          <View style={{ gap: 5 }}>
                            <Text style={{ fontSize: 11, color: colors.foregroundMuted }}>
                              {t("labelOs")}
                            </Text>
                            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 5 }}>
                              {(["auto", ...HOST_SYSTEMS] as const).map((sys) => {
                                const selected = currentSystem === sys;
                                const text =
                                  sys === "auto"
                                    ? t("auto")
                                    : sys === "기타"
                                      ? t("systemOther")
                                      : sys;
                                return (
                                  <Pressable
                                    key={sys}
                                    accessibilityRole="radio"
                                    accessibilityLabel={text}
                                    accessibilityState={{
                                      checked: selected,
                                      disabled: settings.saving,
                                    }}
                                    disabled={settings.saving}
                                    onPress={() => setHostSystem(host.serverId, sys)}
                                    style={({ pressed }) => ({
                                      paddingHorizontal: 9,
                                      paddingVertical: 4,
                                      borderRadius: 6,
                                      borderWidth: 1,
                                      borderColor: selected ? colors.foreground : colors.border,
                                      backgroundColor: selected
                                        ? colors.foreground
                                        : pressed
                                          ? colors.surface2
                                          : colors.surface0,
                                    })}
                                  >
                                    <Text
                                      style={{
                                        fontSize: 11.5,
                                        fontWeight: selected ? "600" : "400",
                                        color: selected
                                          ? colors.surface0
                                          : colors.foregroundMuted,
                                      }}
                                    >
                                      {text}
                                    </Text>
                                  </Pressable>
                                );
                              })}
                            </View>
                          </View>
                        </StudioCard>
                      );
                    })}
                  </View>
                )}
              </StudioBlock>
            </>
          )}
        </View>

        {/* Right Sticky Live Canvas on Split Desktop View */}
        {isSplit && (
          <View
            style={{
              width: 244,
              flexShrink: 0,
              ...(Platform.OS === "web" ? ({ position: "sticky", top: 12 } as object) : null),
            }}
          >
            {previewNode}
          </View>
        )}
      </View>
    </View>
  );
}
