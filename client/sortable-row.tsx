import { useEffect, useRef, type ReactNode } from "react";
import { Platform, View } from "react-native";
import { webSortableProps, type WebOrdering } from "./web";

export type Ordering = WebOrdering;

// A header is the handle, but the whole expanded subtree travels with it.
export function SortableRow({
  id,
  order,
  children,
}: {
  id: string;
  order?: Ordering;
  children: ReactNode;
}) {
  const cancel = useRef<(() => void) | null>(null);
  const current = useRef(order);
  current.current = order;
  useEffect(() => () => cancel.current?.(), []);

  if (Platform.OS !== "web") return <>{children}</>;

  const props = webSortableProps(
    id,
    order,
    () => current.current,
    (fn) => {
      cancel.current?.();
      cancel.current = fn;
    },
  );

  return <View {...props}>{children}</View>;
}
