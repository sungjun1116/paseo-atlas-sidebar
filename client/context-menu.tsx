import { Fragment, useState, type ReactNode } from "react";
import {
  Modal as RNModal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
  type ViewStyle,
} from "react-native";
import { useTranslation, type PluginSidebarViewProps } from "@getpaseo/plugin/client";
import { Icon, Modal } from "@getpaseo/plugin/client/ui";
import { typography } from "./rows";
import { sidebarText } from "./strings";

export interface ContextMenuItem {
  readonly id: string;
  readonly label: string;
  readonly icon?: string;
  readonly disabled?: boolean;
  readonly danger?: boolean;
  readonly separatorBefore?: boolean;
  onPress: () => void;
}

export interface ContextMenuState {
  readonly title: string;
  readonly x: number;
  readonly y: number;
  readonly items: readonly ContextMenuItem[];
}

interface WebContextEvent {
  preventDefault(): void;
  stopPropagation(): void;
  clientX: number;
  clientY: number;
}

export function ContextMenuArea({
  onContextMenu,
  style,
  children,
}: {
  onContextMenu?: (x: number, y: number) => void;
  style?: ViewStyle;
  children: ReactNode;
}) {
  if (Platform.OS !== "web" || !onContextMenu) {
    return style ? <View style={style}>{children}</View> : <>{children}</>;
  }
  const webProps = {
    onContextMenu: (e: WebContextEvent) => {
      e.preventDefault();
      e.stopPropagation();
      onContextMenu(e.clientX, e.clientY);
    },
  } as Record<string, unknown>;
  return (
    <View style={style} {...webProps}>
      {children}
    </View>
  );
}

function ContextRow({
  view,
  item,
  sheet,
  onClose,
}: {
  view: PluginSidebarViewProps;
  item: ContextMenuItem;
  sheet: boolean;
  onClose: () => void;
}) {
  const [hovered, setHovered] = useState(false);
  const { colors } = view.theme;
  const { groupSize, metaLine } = typography(view);
  const tone = item.danger ? colors.statusDanger : colors.foreground;
  const iconTone = item.danger ? colors.statusDanger : colors.foregroundMuted;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={item.label}
      accessibilityState={{ disabled: item.disabled }}
      disabled={item.disabled}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      onPress={() => {
        onClose();
        item.onPress();
      }}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        minHeight: sheet ? 44 : 28,
        paddingVertical: sheet ? 8 : 5,
        paddingHorizontal: sheet ? 12 : 9,
        borderRadius: 6,
        opacity: item.disabled ? 0.42 : 1,
        backgroundColor: !item.disabled && (pressed || hovered) ? colors.surface2 : undefined,
      })}
    >
      {item.icon ? <Icon name={item.icon} size={14} color={iconTone} /> : null}
      <Text
        numberOfLines={1}
        style={{
          flex: 1,
          fontSize: groupSize,
          lineHeight: metaLine,
          color: tone,
        }}
      >
        {item.label}
      </Text>
    </Pressable>
  );
}

const MENU_WIDTH = 220;
const EDGE_PAD = 8;

export function ContextMenuHost({
  view,
  menu,
  onClose,
}: {
  view: PluginSidebarViewProps;
  menu: ContextMenuState | null;
  onClose: () => void;
}) {
  const { t } = useTranslation(sidebarText);
  const { width, height } = useWindowDimensions();
  const { colors } = view.theme;
  const { microSize, metaLine } = typography(view);

  if (!menu || menu.items.length === 0) return null;

  const sheet = view.layout.compact || Platform.OS !== "web";
  const rows = menu.items.map((item) => (
    <Fragment key={item.id}>
      {item.separatorBefore ? (
        <View
          style={{
            height: 1,
            backgroundColor: colors.border,
            marginVertical: 4,
            marginHorizontal: sheet ? 0 : -4,
          }}
        />
      ) : null}
      <ContextRow view={view} item={item} sheet={sheet} onClose={onClose} />
    </Fragment>
  ));

  if (sheet) {
    return (
      <Modal title={menu.title} open onOpenChange={(open) => !open && onClose()}>
        <Modal.Content contentContainerStyle={{ padding: 12, gap: 2 }}>{rows}</Modal.Content>
      </Modal>
    );
  }

  const rowHeight = Math.max(28, metaLine + 10);
  const separators = menu.items.filter((item) => item.separatorBefore).length;
  const titleHeight = menu.title ? 26 : 0;
  const contentHeight =
    titleHeight + menu.items.length * rowHeight + separators * 9 + 4 * 2 + 2 + 4;
  const menuH = Math.min(contentHeight, height - EDGE_PAD * 2);
  const menuW = Math.min(MENU_WIDTH, width - EDGE_PAD * 2);
  const left = Math.max(EDGE_PAD, Math.min(menu.x, width - menuW - EDGE_PAD));
  const top = Math.max(EDGE_PAD, Math.min(menu.y, height - menuH - EDGE_PAD));

  return (
    <RNModal transparent visible onRequestClose={onClose}>
      <View style={{ flex: 1 }} accessibilityViewIsModal>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("closeMenuAria")}
          onPress={onClose}
          style={{ flex: 1 }}
        />
        <View
          style={{
            position: "absolute",
            left,
            top,
            width: menuW,
            height: menuH,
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
            elevation: 6,
          }}
        >
          {!!menu.title && (
            <Text
              numberOfLines={1}
              style={{
                fontSize: microSize,
                lineHeight: 16,
                fontWeight: "500",
                color: colors.foregroundMuted,
                paddingHorizontal: 9,
                paddingTop: 4,
                paddingBottom: 6,
              }}
            >
              {menu.title}
            </Text>
          )}
          <ScrollView style={{ flex: 1, minHeight: 0 }} keyboardShouldPersistTaps="handled">
            {rows}
          </ScrollView>
        </View>
      </View>
    </RNModal>
  );
}
