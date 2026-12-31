/// <reference lib="dom" />
import { Platform } from "react-native";

export interface WebOrdering {
  band: readonly string[];
  move: (source: string, delta: number) => void;
}

interface WebMouseEventLike {
  button: number;
  clientY: number;
  currentTarget: unknown;
  target: unknown;
}

/**
 * Web-only DOM drag handler isolated in `client/web.ts` per Paseo's cross-platform
 * plugin guidelines. On native platforms this returns an empty object.
 */
export function webSortableProps(
  id: string,
  order: WebOrdering | undefined,
  getLatest: () => WebOrdering | undefined,
  setCancel: (fn: (() => void) | null) => void,
): Record<string, unknown> {
  if (Platform.OS !== "web") return {};
  return {
    dataSet: { sortRow: id },
    onMouseDown: (event: WebMouseEventLike) => {
      if (!order || order.band.length < 2 || event.button !== 0) return;
      const row = event.currentTarget;
      const target = event.target;
      if (!(row instanceof HTMLElement) || !(target instanceof Element)) return;
      if (
        target.closest("[data-sort-row]") !== row ||
        target.closest('[role="button"]') !== row.querySelector('[role="button"]')
      ) {
        return;
      }
      const parent = row.parentElement;
      if (!parent) return;
      const siblings = new Map(
        Array.from(parent.children)
          .filter(
            (el): el is HTMLElement => el instanceof HTMLElement && el.hasAttribute("data-sort-row"),
          )
          .map((el) => [el.dataset.sortRow, el]),
      );
      const rows = order.band
        .map((key) => siblings.get(key))
        .filter((el): el is HTMLElement => !!el);
      if (rows.length !== order.band.length || !rows.includes(row)) return;
      setCancel(
        startDrag(rows, row, event.clientY, (delta) => {
          const latest = getLatest();
          if (
            latest &&
            latest.band.length === order.band.length &&
            latest.band.every((key, i) => key === order.band[i])
          ) {
            latest.move(id, delta);
          }
        }),
      );
    },
  };
}

function startDrag(
  rows: HTMLElement[],
  row: HTMLElement,
  startY: number,
  move: (delta: number) => void,
) {
  const doc = row.ownerDocument;
  const win = doc.defaultView;
  if (!win) return () => {};
  const index = rows.indexOf(row);
  const rects = rows.map((el) => el.getBoundingClientRect());
  const centers = rows.map((el, i) => {
    const header = el.querySelector('[role="button"]')?.getBoundingClientRect() ?? rects[i];
    return header.top + header.height / 2;
  });
  let scroller = row.parentElement;
  while (scroller && !/auto|scroll/.test(win.getComputedStyle(scroller).overflowY)) {
    scroller = scroller.parentElement;
  }
  const initialScroll = scroller?.scrollTop ?? 0;
  let y = startY;
  let active = false;
  let delta = 0;
  let frame = 0;
  const block = (e: Event) => {
    e.preventDefault();
    e.stopPropagation();
  };

  function draw() {
    const offset = y - startY + (scroller?.scrollTop ?? 0) - initialScroll;
    const center = centers[index] + offset;
    const to = centers.reduce(
      (best, value, i) => (Math.abs(value - center) < Math.abs(centers[best] - center) ? i : best),
      index,
    );
    delta = to - index;
    rows.forEach((el, i) => {
      const shift =
        i === index
          ? offset
          : i > index && i <= to
            ? -rects[index].height
            : i < index && i >= to
              ? rects[index].height
              : 0;
      el.style.transform = `translateY(${shift}px)${i === index ? " scale(1.02)" : ""}`;
    });
  }

  function scroll() {
    if (!scroller || !active) return;
    const { top, bottom } = scroller.getBoundingClientRect();
    const speed = y < top + 28 ? -9 : y > bottom - 28 ? 9 : 0;
    if (speed) {
      scroller.scrollTop += speed;
      draw();
    }
    frame = win!.requestAnimationFrame(scroll);
  }

  function drag(e: MouseEvent) {
    y = e.clientY;
    if (!active) {
      if (Math.abs(y - startY) < 6) return;
      active = true;
      for (const el of rows) {
        if (el !== row) el.style.transition = "transform 160ms ease";
        el.style.pointerEvents = "none";
      }
      row.style.position = "relative";
      row.style.zIndex = "1000";
      row.style.opacity = "0.9";
      doc.addEventListener("click", block, true);
      scroll();
    }
    e.preventDefault();
    draw();
  }

  function finish() {
    doc.removeEventListener("mousemove", drag, true);
    doc.removeEventListener("mouseup", release, true);
    doc.removeEventListener("keydown", key, true);
    doc.removeEventListener("dragstart", block, true);
    win!.removeEventListener("blur", finish);
    win!.cancelAnimationFrame(frame);
    if (!active) return;
    active = false;
    // Clear only drag-applied inline properties so React Native Web styles stay intact.
    for (const el of rows) {
      el.style.transform = "";
      el.style.transition = "";
      el.style.pointerEvents = "";
      el.style.position = "";
      el.style.zIndex = "";
      el.style.opacity = "";
    }
    win!.setTimeout(() => doc.removeEventListener("click", block, true), 0);
  }

  function release() {
    finish();
    if (delta) move(delta);
  }

  function key(e: KeyboardEvent) {
    if (e.key === "Escape") {
      block(e);
      finish();
    }
  }

  doc.addEventListener("mousemove", drag, true);
  doc.addEventListener("mouseup", release, true);
  doc.addEventListener("keydown", key, true);
  doc.addEventListener("dragstart", block, true);
  win.addEventListener("blur", finish);
  return finish;
}
