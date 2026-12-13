"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type {
  CurrentConditionSummary,
  ObservationEvent,
  ScheduleEvaluation,
  StudySpot,
} from "@/lib/spots/types";
import {
  handleOverlayWheel,
  isAtScrollBoundary,
  useOverlayScrollLock,
} from "./overlayScrollLock";
import {
  ConditionNotice,
  ScheduleBadge,
  SpotAttributeChips,
} from "./SpotBadges";
import { SpotDetailsContent } from "./SpotDetailDrawer";

type SummaryProps = {
  spot: StudySpot;
  condition: CurrentConditionSummary;
  schedule: ScheduleEvaluation;
  onAddObservation: (event: ObservationEvent) => void;
  onClose?: () => void;
  isModalBlocking?: boolean;
};

type DragTrack = {
  mode: "touch" | "mouse";
  startX: number;
  startY: number;
  lastTouchY: number;
  dragAnchorY: number;
  lastSampleY: number;
  lastSampleTime: number;
  velocityY: number;
  baseY: number;
  peekY: number;
  maxY: number;
  lockedAxis: "vertical" | "horizontal" | null;
  draggingSheet: boolean;
  lastY: number | null;
};

const INTERACTIVE_TARGET_SELECTOR = "button, a, input, select, textarea";
const MOUSE_DRAG_IGNORE_SELECTOR =
  "button, a, input, select, textarea, label, summary, details";

function getSheetMetrics(sheetEl: HTMLElement | null) {
  const sheetHeight =
    sheetEl?.offsetHeight || (window.innerHeight || 800) * 0.9;
  // Matches CSS `.spot-sheet` (height: 90dvh) and `.spot-sheet--peek` (translateY: 62dvh).
  const peekY = sheetHeight * (62 / 90);
  return { peekY, maxY: sheetHeight };
}

/**
 * Unified iOS-inspired expandable bottom sheet (`peek` 28dvh <-> `expanded` 90dvh).
 * - Uses non-passive touch listeners + `touch-action` isolation so pulling up/down
 *   on the menu never scrolls or rubber-bands the map or viewport underneath.
 * - Swipe/drag up expands into full details; swipe/drag down collapses back to peek
 *   or dismisses when pulled past peek.
 */
export function Summary({
  spot,
  condition,
  schedule,
  onAddObservation,
  onClose,
  isModalBlocking = false,
}: SummaryProps) {
  const sheetRef = useRef<HTMLElement | null>(null);
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const dragTrackRef = useRef<DragTrack | null>(null);

  const [isExpanded, setIsExpanded] = useState(false);
  const [dragY, setDragY] = useState<number | null>(null);
  const [dragProgress, setDragProgress] = useState<number | null>(null);

  const isExpandedRef = useRef(isExpanded);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    isExpandedRef.current = isExpanded;
  }, [isExpanded]);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const isDragging = dragY !== null;

  useOverlayScrollLock({
    isActive: isExpanded || isDragging,
    containerRef: backdropRef,
  });

  const collapseToPeek = useCallback((smoothScroll = true) => {
    setIsExpanded(false);
    scrollRef.current?.scrollTo({
      top: 0,
      behavior: smoothScroll ? "smooth" : "auto",
    });
  }, []);

  useEffect(() => {
    if (isModalBlocking) return;

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (isExpandedRef.current) {
        collapseToPeek();
      } else {
        onCloseRef.current?.();
      }
    };

    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [isModalBlocking, collapseToPeek]);

  useEffect(() => {
    const sheetEl = sheetRef.current;
    if (!sheetEl) return;

    const createTrack = (
      mode: "touch" | "mouse",
      clientX: number,
      clientY: number,
      target: HTMLElement | null,
    ): DragTrack | null => {
      const selector =
        mode === "mouse"
          ? MOUSE_DRAG_IGNORE_SELECTOR
          : INTERACTIVE_TARGET_SELECTOR;
      if (target?.closest(selector)) return null;

      const expanded = isExpandedRef.current;
      if (mode === "mouse" && expanded) {
        if (!target?.closest(".spot-sheet__peek-section")) return null;
        if ((scrollRef.current?.scrollTop ?? 0) > 0) return null;
      }

      const { peekY, maxY } = getSheetMetrics(sheetEl);
      const now = Date.now();

      return {
        mode,
        startX: clientX,
        startY: clientY,
        lastTouchY: clientY,
        dragAnchorY: clientY,
        lastSampleY: clientY,
        lastSampleTime: now,
        velocityY: 0,
        baseY: expanded ? 0 : peekY,
        peekY,
        maxY,
        lockedAxis: null,
        draggingSheet: false,
        lastY: null,
      };
    };

    const applyDragMove = (track: DragTrack, clientY: number) => {
      const now = Date.now();
      const dt = now - track.lastSampleTime;
      if (dt > 0) {
        const instantVelocity = (clientY - track.lastSampleY) / dt;
        track.velocityY =
          dt > 80
            ? instantVelocity
            : track.velocityY * 0.45 + instantVelocity * 0.55;
        track.lastSampleY = clientY;
        track.lastSampleTime = now;
      }

      const upperLimit = onCloseRef.current ? track.maxY : track.peekY;
      const deltaFromAnchor = clientY - track.dragAnchorY;
      const nextY = Math.max(
        0,
        Math.min(upperLimit, track.baseY + deltaFromAnchor),
      );
      const progress = Math.max(0, Math.min(1, 1 - nextY / track.peekY));

      track.lastY = nextY;
      setDragY(nextY);
      setDragProgress(progress);
    };

    const finishDrag = (cancelled: boolean) => {
      const track = dragTrackRef.current;
      const scrollEl = scrollRef.current;
      dragTrackRef.current = null;

      setDragY(null);
      setDragProgress(null);

      if (
        cancelled ||
        !track ||
        !scrollEl ||
        !track.draggingSheet ||
        track.lastY === null
      ) {
        return;
      }

      const expanded = isExpandedRef.current;
      const currentY = track.lastY;
      const deltaFromAnchor = currentY - track.baseY;
      const effectiveVelocity =
        Date.now() - track.lastSampleTime > 100 ? 0 : track.velocityY;
      const projectedY = currentY + effectiveVelocity * 160;
      const vh = track.maxY / 0.9;

      if (expanded) {
        if (onCloseRef.current && projectedY >= track.peekY + vh * 0.14) {
          onCloseRef.current();
          return;
        }
        if (currentY >= vh * 0.1 || projectedY >= vh * 0.16) {
          collapseToPeek(true);
        }
        return;
      }

      if (projectedY <= track.peekY - vh * 0.11 || deltaFromAnchor <= -45) {
        setIsExpanded(true);
        return;
      }

      if (
        onCloseRef.current &&
        (projectedY >= track.peekY + vh * 0.1 || deltaFromAnchor >= 45)
      ) {
        onCloseRef.current();
      }
    };

    const handleTouchStart = (event: TouchEvent) => {
      event.stopPropagation();
      if (event.touches.length !== 1) {
        dragTrackRef.current = null;
        return;
      }
      const touch = event.touches[0];
      dragTrackRef.current = createTrack(
        "touch",
        touch.clientX,
        touch.clientY,
        event.target as HTMLElement | null,
      );
    };

    const handleTouchMove = (event: TouchEvent) => {
      event.stopPropagation();

      if (event.touches.length !== 1) {
        event.preventDefault();
        return;
      }

      const expanded = isExpandedRef.current;
      const track = dragTrackRef.current;
      const scrollEl = scrollRef.current;

      if (!track || track.mode !== "touch" || !scrollEl) {
        if (!expanded) {
          event.preventDefault();
        }
        return;
      }

      const touch = event.touches[0];
      const dx = touch.clientX - track.startX;
      const dy = touch.clientY - track.startY;
      const stepDy = touch.clientY - track.lastTouchY;
      track.lastTouchY = touch.clientY;

      if (track.lockedAxis === null && (Math.abs(dx) > 6 || Math.abs(dy) > 6)) {
        track.lockedAxis =
          Math.abs(dy) >= Math.abs(dx) ? "vertical" : "horizontal";
      }

      if (!expanded) {
        // In peek mode the sheet is non-scrollable; always block viewport/map scroll.
        event.preventDefault();
        if (track.lockedAxis !== "vertical") return;

        if (!track.draggingSheet) {
          track.draggingSheet = true;
          track.dragAnchorY = track.startY;
        }
        applyDragMove(track, touch.clientY);
        return;
      }

      if (track.lockedAxis === "horizontal") return;

      if (track.draggingSheet) {
        event.preventDefault();
        applyDragMove(track, touch.clientY);
        return;
      }

      const isVerticalMotion =
        track.lockedAxis === "vertical" || Math.abs(dy) >= Math.abs(dx);
      const atTopPullingDown = scrollEl.scrollTop <= 0 && stepDy > 0;

      if (isVerticalMotion && isAtScrollBoundary(scrollEl, -stepDy)) {
        // Prevent iOS/Android overscroll & pull-to-refresh on the first boundary move.
        event.preventDefault();
      }

      if (track.lockedAxis === "vertical" && atTopPullingDown) {
        track.draggingSheet = true;
        track.dragAnchorY = touch.clientY;
        track.lastSampleY = touch.clientY;
        track.lastSampleTime = Date.now();
        track.velocityY = 0;
        applyDragMove(track, touch.clientY);
      }
    };

    const handleTouchEnd = () => {
      if (dragTrackRef.current?.mode === "touch") {
        finishDrag(false);
      }
    };

    const handleTouchCancel = () => {
      if (dragTrackRef.current?.mode === "touch") {
        finishDrag(true);
      }
    };

    const handleWheel = (event: WheelEvent) => {
      handleOverlayWheel(event, scrollRef.current, isExpandedRef.current);
    };

    const handleWindowMouseMove = (event: MouseEvent) => {
      const track = dragTrackRef.current;
      if (!track || track.mode !== "mouse") return;

      const dy = event.clientY - track.startY;
      if (!track.draggingSheet) {
        if (Math.abs(dy) < 4) return;
        if (isExpandedRef.current && dy < 0) return;
        track.draggingSheet = true;
        track.dragAnchorY = track.startY;
      }

      event.preventDefault();
      applyDragMove(track, event.clientY);
    };

    const handleWindowMouseUp = () => {
      window.removeEventListener("mousemove", handleWindowMouseMove);
      window.removeEventListener("mouseup", handleWindowMouseUp);
      if (dragTrackRef.current?.mode === "mouse") {
        finishDrag(false);
      }
    };

    const handleMouseDown = (event: MouseEvent) => {
      if (event.button !== 0) return;
      const track = createTrack(
        "mouse",
        event.clientX,
        event.clientY,
        event.target as HTMLElement | null,
      );
      if (!track) return;

      dragTrackRef.current = track;
      window.addEventListener("mousemove", handleWindowMouseMove);
      window.addEventListener("mouseup", handleWindowMouseUp);
    };

    sheetEl.addEventListener("touchstart", handleTouchStart, { passive: true });
    sheetEl.addEventListener("touchmove", handleTouchMove, { passive: false });
    sheetEl.addEventListener("touchend", handleTouchEnd, { passive: true });
    sheetEl.addEventListener("touchcancel", handleTouchCancel, { passive: true });
    sheetEl.addEventListener("wheel", handleWheel, { passive: false });
    sheetEl.addEventListener("mousedown", handleMouseDown);

    return () => {
      sheetEl.removeEventListener("touchstart", handleTouchStart);
      sheetEl.removeEventListener("touchmove", handleTouchMove);
      sheetEl.removeEventListener("touchend", handleTouchEnd);
      sheetEl.removeEventListener("touchcancel", handleTouchCancel);
      sheetEl.removeEventListener("wheel", handleWheel);
      sheetEl.removeEventListener("mousedown", handleMouseDown);
      window.removeEventListener("mousemove", handleWindowMouseMove);
      window.removeEventListener("mouseup", handleWindowMouseUp);
    };
  }, [collapseToPeek]);

  const peekFadeOpacity =
    dragProgress !== null
      ? Math.max(0, 1 - dragProgress * 1.45)
      : isExpanded
        ? 0
        : 1;

  const backdropOpacity =
    dragProgress !== null ? dragProgress * 0.45 : isExpanded ? 0.45 : 0;

  return (
    <>
      <div
        ref={backdropRef}
        className={`spot-sheet__backdrop ${isDragging ? "spot-sheet__backdrop--dragging" : ""} ${isExpanded || isDragging ? "spot-sheet__backdrop--active" : ""}`}
        style={{ opacity: backdropOpacity }}
        onClick={() => {
          if (isExpanded) {
            collapseToPeek();
          }
        }}
        aria-hidden="true"
      />

      <aside
        ref={sheetRef}
        className={`spot-sheet ${isExpanded ? "spot-sheet--expanded" : "spot-sheet--peek"} ${isDragging ? "spot-sheet--dragging" : ""}`}
        style={isDragging ? { transform: `translateY(${dragY}px)` } : undefined}
        aria-label={`${spot.name} summary`}
      >
        <div
          ref={scrollRef}
          className={`spot-sheet__scroll ${isExpanded ? "spot-sheet__scroll--enabled" : ""}`}
        >
          <div className="spot-sheet__inner">
            <div className="spot-sheet__peek-section">
              <div className="summary-panel__handle" aria-hidden="true" />
              <div className="summary-panel__header">
                <div className="summary-panel__heading">
                  <h1 className="summary-panel__title">{spot.name}</h1>
                  <p className="summary-panel__subtitle">
                    {spot.buildingName} · {spot.floorLabel}
                    {spot.isSampleData ? " · Sample" : ""}
                  </p>
                </div>
                {onClose && (
                  <button
                    type="button"
                    className="ios-close-btn"
                    onClick={onClose}
                    aria-label="Close summary"
                  >
                    <svg
                      width={16}
                      height={16}
                      viewBox="0 0 20 20"
                      fill="none"
                      aria-hidden="true"
                    >
                      <path
                        d="M6 6l8 8M14 6l-8 8"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                      />
                    </svg>
                  </button>
                )}
              </div>

              <div className="summary-panel__status-row">
                <ScheduleBadge schedule={schedule} />
                <ConditionNotice condition={condition} compact />
              </div>

              <div className="summary-panel__footer">
                <SpotAttributeChips spot={spot} />
                <button
                  type="button"
                  className="btn btn--primary btn--sm summary-panel__cta"
                  aria-expanded={isExpanded}
                  onClick={() => {
                    if (isExpanded) {
                      collapseToPeek(false);
                    } else {
                      setIsExpanded(true);
                    }
                  }}
                >
                  {isExpanded ? "Less" : "Details"}
                </button>
              </div>
            </div>

            <div className="spot-sheet__details">
              <SpotDetailsContent
                spot={spot}
                condition={condition}
                schedule={schedule}
                onAddObservation={onAddObservation}
              />
            </div>
          </div>
        </div>

        <div
          className={`spot-sheet__peek-fade ${isDragging ? "spot-sheet__peek-fade--dragging" : ""}`}
          style={{ opacity: peekFadeOpacity }}
          aria-hidden="true"
        />
      </aside>
    </>
  );
}
