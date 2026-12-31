import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { Text, View } from "react-native";
import type { PluginSidebarViewProps } from "@getpaseo/plugin/client";
import { Icon } from "@getpaseo/plugin/client/ui";
import { tooltipPosition, type Rect } from "./model";

const TOOLTIP_DELAY = 300;
const DETAIL_DELAY = 420;
const TOOLTIP_OFFSET = 8;
const TOOLTIP_INSET = 8;

export interface RowDetailLine {
  readonly icon?: string;
  readonly text: string;
  readonly color?: string;
}

export interface RowDetailContent {
  readonly title: string;
  readonly lines: readonly RowDetailLine[];
}

type ActiveTooltip =
  | {
      readonly kind: "label";
      readonly id: string;
      readonly label: string;
      readonly anchor: Rect;
      readonly containerWidth: number;
    }
  | {
      readonly kind: "detail";
      readonly id: string;
      readonly detail: RowDetailContent;
      readonly anchor: Rect;
      readonly containerWidth: number;
      readonly containerHeight: number;
    };

interface TooltipContextValue {
  schedule: (id: string, label: string, triggerRef: RefObject<View | null>) => void;
  scheduleDetail: (
    id: string,
    detail: RowDetailContent,
    triggerRef: RefObject<View | null>,
  ) => void;
  hide: (id?: string) => void;
}

const TooltipContext = createContext<TooltipContextValue | null>(null);

export function TooltipProvider({
  view,
  children,
}: {
  view: PluginSidebarViewProps;
  children: ReactNode;
}) {
  const containerRef = useRef<View>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const requestIdRef = useRef(0);
  const [active, setActive] = useState<ActiveTooltip | null>(null);
  const compact = view.layout.compact;

  const clearTimer = useCallback(() => {
    clearTimeout(timerRef.current);
    timerRef.current = undefined;
  }, []);

  const hide = useCallback(
    (id?: string) => {
      requestIdRef.current += 1;
      clearTimer();
      setActive((current) => (!id || current?.id === id ? null : current));
    },
    [clearTimer],
  );

  const schedule = useCallback(
    (id: string, label: string, triggerRef: RefObject<View | null>) => {
      if (compact) return;
      clearTimer();
      const requestId = ++requestIdRef.current;
      timerRef.current = setTimeout(() => {
        timerRef.current = undefined;
        const container = containerRef.current;
        const trigger = triggerRef.current;
        if (!container || !trigger || requestIdRef.current !== requestId) return;
        container.measureInWindow((cx, cy, cw) => {
          if (requestIdRef.current !== requestId) return;
          trigger.measureInWindow((tx, ty, tw, th) => {
            if (requestIdRef.current !== requestId) return;
            setActive({
              kind: "label",
              id,
              label,
              containerWidth: cw,
              anchor: { x: tx - cx, y: ty - cy, width: tw, height: th },
            });
          });
        });
      }, TOOLTIP_DELAY);
    },
    [clearTimer, compact],
  );

  const scheduleDetail = useCallback(
    (id: string, detail: RowDetailContent, triggerRef: RefObject<View | null>) => {
      if (compact) return;
      clearTimer();
      const requestId = ++requestIdRef.current;
      timerRef.current = setTimeout(() => {
        timerRef.current = undefined;
        const container = containerRef.current;
        const trigger = triggerRef.current;
        if (!container || !trigger || requestIdRef.current !== requestId) return;
        container.measureInWindow((cx, cy, cw, ch) => {
          if (requestIdRef.current !== requestId) return;
          trigger.measureInWindow((tx, ty, tw, th) => {
            if (requestIdRef.current !== requestId) return;
            setActive({
              kind: "detail",
              id,
              detail,
              containerWidth: cw,
              containerHeight: ch,
              anchor: { x: tx - cx, y: ty - cy, width: tw, height: th },
            });
          });
        });
      }, DETAIL_DELAY);
    },
    [clearTimer, compact],
  );

  useEffect(() => {
    if (compact) hide();
  }, [compact, hide]);

  useEffect(() => clearTimer, [clearTimer]);

  const value = useMemo<TooltipContextValue>(
    () => ({ schedule, scheduleDetail, hide }),
    [schedule, scheduleDetail, hide],
  );

  return (
    <TooltipContext.Provider value={value}>
      <View ref={containerRef} collapsable={false} style={{ flex: 1 }}>
        {children}
        {active?.kind === "label" && <TooltipBubble key={active.id} view={view} tooltip={active} />}
        {active?.kind === "detail" && (
          <DetailBubble key={active.id} view={view} tooltip={active} />
        )}
      </View>
    </TooltipContext.Provider>
  );
}

function TooltipBubble({
  view,
  tooltip,
}: {
  view: PluginSidebarViewProps;
  tooltip: Extract<ActiveTooltip, { kind: "label" }>;
}) {
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const { colors, appearance } = view.theme;
  const fontSize = view.theme.fontSize?.base ?? 14;
  const pos = size
    ? tooltipPosition(tooltip.anchor, size, tooltip.containerWidth, TOOLTIP_OFFSET, TOOLTIP_INSET)
    : null;

  return (
    <View
      pointerEvents="none"
      style={{
        position: "absolute",
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        zIndex: 100,
      }}
    >
      <View
        role="tooltip"
        pointerEvents="none"
        onLayout={({ nativeEvent }) => {
          const { width, height } = nativeEvent.layout;
          setSize((prev) =>
            prev && prev.width === width && prev.height === height ? prev : { width, height },
          );
        }}
        style={{
          position: "absolute",
          left: pos ? pos.left : 0,
          top: pos ? pos.top : 0,
          opacity: pos ? 1 : 0,
          maxWidth: Math.max(80, tooltip.containerWidth - TOOLTIP_INSET * 2),
          paddingVertical: 4,
          paddingHorizontal: 9,
          borderRadius: 12,
          backgroundColor: appearance === "light" ? colors.surface0 : colors.surface2,
          borderWidth: 1,
          borderColor: colors.border,
          shadowColor: colors.surface0,
          shadowOffset: { width: 0, height: 4 },
          shadowRadius: 8,
          shadowOpacity: 0.25,
          elevation: 8,
        }}
      >
        <Text
          numberOfLines={1}
          style={{
            fontSize,
            color: colors.foreground,
          }}
        >
          {tooltip.label}
        </Text>
      </View>
    </View>
  );
}

function DetailBubble({
  view,
  tooltip,
}: {
  view: PluginSidebarViewProps;
  tooltip: Extract<ActiveTooltip, { kind: "detail" }>;
}) {
  const [height, setHeight] = useState<number | null>(null);
  const { colors, appearance } = view.theme;
  const sm = view.theme.fontSize?.sm ?? 12;
  const cardWidth = Math.max(140, Math.min(260, tooltip.containerWidth - TOOLTIP_INSET * 2));
  const below = tooltip.anchor.y + tooltip.anchor.height + 6;
  const top =
    height !== null && below + height > tooltip.containerHeight - 8
      ? Math.max(8, tooltip.anchor.y - height - 6)
      : below;

  return (
    <View
      pointerEvents="none"
      style={{
        position: "absolute",
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        zIndex: 90,
      }}
    >
      <View
        pointerEvents="none"
        onLayout={({ nativeEvent }) => {
          const h = nativeEvent.layout.height;
          setHeight((prev) => (prev === h ? prev : h));
        }}
        style={{
          position: "absolute",
          left: TOOLTIP_INSET,
          top,
          width: cardWidth,
          opacity: height !== null ? 1 : 0,
          paddingVertical: 7,
          paddingHorizontal: 10,
          borderRadius: 10,
          gap: 4,
          backgroundColor: appearance === "light" ? colors.surface0 : colors.surface2,
          borderWidth: 1,
          borderColor: colors.border,
          shadowColor: colors.surface0,
          shadowOffset: { width: 0, height: 6 },
          shadowRadius: 12,
          shadowOpacity: 0.3,
          elevation: 8,
        }}
      >
        <Text
          numberOfLines={1}
          style={{ fontSize: sm, fontWeight: "600", color: colors.foreground }}
        >
          {tooltip.detail.title}
        </Text>
        {tooltip.detail.lines.map((line, i) => (
          <View key={i} style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
            {line.icon ? (
              <Icon name={line.icon} size={11} color={line.color ?? colors.foregroundMuted} />
            ) : null}
            <Text
              numberOfLines={1}
              style={{
                flex: 1,
                fontSize: Math.max(11, sm - 1),
                color: line.color ?? colors.foregroundMuted,
              }}
            >
              {line.text}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

export function useTooltip(
  label: string,
  triggerRef: RefObject<View | null>,
  options?: { disabled?: boolean },
) {
  const ctx = useContext(TooltipContext);
  const id = useId();
  const disabled = Boolean(options?.disabled);

  useEffect(() => {
    if (disabled) ctx?.hide(id);
  }, [ctx, disabled, id]);

  useEffect(() => () => ctx?.hide(id), [ctx, id]);

  const onHoverIn = useCallback(() => {
    if (!disabled) ctx?.schedule(id, label, triggerRef);
  }, [ctx, disabled, id, label, triggerRef]);

  const onHoverOut = useCallback(() => {
    ctx?.hide(id);
  }, [ctx, id]);

  const onHide = useCallback(() => {
    ctx?.hide(id);
  }, [ctx, id]);

  return { onHoverIn, onHoverOut, onHide };
}

export function useRowDetailCard(
  detail: RowDetailContent | null,
  triggerRef: RefObject<View | null>,
  options?: { disabled?: boolean },
) {
  const ctx = useContext(TooltipContext);
  const id = useId();
  const disabled = Boolean(options?.disabled) || !detail || detail.lines.length === 0;

  useEffect(() => {
    if (disabled) ctx?.hide(id);
  }, [ctx, disabled, id]);

  useEffect(() => () => ctx?.hide(id), [ctx, id]);

  const onHoverIn = useCallback(() => {
    if (!disabled && detail) ctx?.scheduleDetail(id, detail, triggerRef);
  }, [ctx, detail, disabled, id, triggerRef]);

  const onHoverOut = useCallback(() => {
    ctx?.hide(id);
  }, [ctx, id]);

  const onHide = useCallback(() => {
    ctx?.hide(id);
  }, [ctx, id]);

  return { onHoverIn, onHoverOut, onHide };
}
