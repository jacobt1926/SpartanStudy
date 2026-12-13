"use client";

import { useEffect, type RefObject } from "react";

type OverlayScrollLockOptions = {
  isActive: boolean;
  containerRef: RefObject<HTMLElement | null>;
  scrollRef?: RefObject<HTMLElement | null>;
};

export type ScrollMetrics = {
  scrollTop: number;
  scrollHeight: number;
  clientHeight: number;
};

/**
 * Returns true when scrolling by `scrollDelta` (>0 down, <0 up) would cross
 * a scroll boundary of `scrollEl` (including non-overflowing containers).
 */
export function isAtScrollBoundary(
  scrollEl: ScrollMetrics,
  scrollDelta: number,
): boolean {
  if (scrollDelta === 0) return false;
  const maxScrollTop = scrollEl.scrollHeight - scrollEl.clientHeight;
  if (maxScrollTop <= 1) return true;
  if (scrollDelta < 0 && scrollEl.scrollTop <= 0) return true;
  if (scrollDelta > 0 && scrollEl.scrollTop >= maxScrollTop - 1) return true;
  return false;
}

/**
 * Stops wheel scroll chaining from leaking out of an overlay or past its
 * scrollable body's top/bottom edges.
 */
export function handleOverlayWheel(
  event: WheelEvent,
  scrollEl: HTMLElement | null | undefined,
  canScroll: boolean,
) {
  event.stopPropagation();

  if (!canScroll || !scrollEl) {
    event.preventDefault();
    return;
  }

  const target = event.target as Node | null;
  if (!target || !scrollEl.contains(target)) {
    event.preventDefault();
    return;
  }

  if (Math.abs(event.deltaY) < Math.abs(event.deltaX)) return;

  if (isAtScrollBoundary(scrollEl, event.deltaY)) {
    event.preventDefault();
  }
}

/**
 * Prevents touch rubber-banding and wheel scroll chaining from leaking through
 * an overlay container or past the scroll boundaries of its inner scroll body.
 */
export function useOverlayScrollLock({
  isActive,
  containerRef,
  scrollRef,
}: OverlayScrollLockOptions) {
  useEffect(() => {
    const container = containerRef.current;
    if (!isActive || !container) return;

    let lastTouchY: number | null = null;

    const handleTouchStart = (event: TouchEvent) => {
      event.stopPropagation();
      lastTouchY = event.touches.length === 1 ? event.touches[0].clientY : null;
    };

    const handleTouchMove = (event: TouchEvent) => {
      event.stopPropagation();

      if (event.touches.length !== 1) {
        event.preventDefault();
        lastTouchY = null;
        return;
      }

      const touchY = event.touches[0].clientY;
      const dy = lastTouchY === null ? 0 : touchY - lastTouchY;
      lastTouchY = touchY;

      const scrollEl = scrollRef?.current;
      const target = event.target as Node | null;
      if (!scrollEl || !target || !scrollEl.contains(target)) {
        event.preventDefault();
        return;
      }

      if (isAtScrollBoundary(scrollEl, -dy)) {
        event.preventDefault();
      }
    };

    const handleTouchEndOrCancel = () => {
      lastTouchY = null;
    };

    const onWheel = (event: WheelEvent) => {
      handleOverlayWheel(event, scrollRef?.current, Boolean(scrollRef));
    };

    container.addEventListener("touchstart", handleTouchStart, {
      passive: true,
    });
    container.addEventListener("touchmove", handleTouchMove, { passive: false });
    container.addEventListener("touchend", handleTouchEndOrCancel, {
      passive: true,
    });
    container.addEventListener("touchcancel", handleTouchEndOrCancel, {
      passive: true,
    });
    container.addEventListener("wheel", onWheel, { passive: false });

    return () => {
      container.removeEventListener("touchstart", handleTouchStart);
      container.removeEventListener("touchmove", handleTouchMove);
      container.removeEventListener("touchend", handleTouchEndOrCancel);
      container.removeEventListener("touchcancel", handleTouchEndOrCancel);
      container.removeEventListener("wheel", onWheel);
    };
  }, [isActive, containerRef, scrollRef]);
}
