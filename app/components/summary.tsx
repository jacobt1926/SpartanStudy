"use client";

import { useRef, useState } from "react";
import type {
  CurrentConditionSummary,
  ObservationEvent,
  ScheduleEvaluation,
  StudySpot,
} from "@/lib/spots/types";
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
};

type TouchTrack = {
  startX: number;
  startY: number;
  startTime: number;
  baseY: number;
  peekY: number;
  maxY: number;
  lockedAxis: "vertical" | "horizontal" | null;
};

/**
 * Unified iOS-inspired expandable bottom sheet (`peek` 28dvh <-> `expanded` 90dvh).
 * - Swipe up smoothly fades the bottom blur and expands into full details.
 * - Swipe down partially from expanded snaps back to the basic 28dvh peek menu;
 *   pulling/flicking further down dismisses the sheet completely.
 */
export function Summary({
  spot,
  condition,
  schedule,
  onAddObservation,
  onClose,
}: SummaryProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const touchTrackRef = useRef<TouchTrack | null>(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const [dragY, setDragY] = useState<number | null>(null);
  const [dragProgress, setDragProgress] = useState<number | null>(null);

  const isDragging = dragY !== null;

  const handleTouchStart = (event: React.TouchEvent<HTMLElement>) => {
    if (event.touches.length !== 1) return;
    const target = event.target as HTMLElement | null;
    if (target?.closest("button, a, input, select")) return;

    const vh = window.innerHeight || 800;
    const peekY = vh * 0.62;
    const maxY = vh * 0.9;
    const touch = event.touches[0];

    touchTrackRef.current = {
      startX: touch.clientX,
      startY: touch.clientY,
      startTime: Date.now(),
      baseY: isExpanded ? 0 : peekY,
      peekY,
      maxY,
      lockedAxis: null,
    };
  };

  const handleTouchMove = (event: React.TouchEvent<HTMLElement>) => {
    const track = touchTrackRef.current;
    const scrollEl = scrollRef.current;
    if (!track || !scrollEl || event.touches.length !== 1) return;

    const touch = event.touches[0];
    const dx = touch.clientX - track.startX;
    const dy = touch.clientY - track.startY;

    if (track.lockedAxis === null && (Math.abs(dx) > 6 || Math.abs(dy) > 6)) {
      track.lockedAxis =
        Math.abs(dy) >= Math.abs(dx) ? "vertical" : "horizontal";
    }

    if (track.lockedAxis !== "vertical") return;

    // Inside expanded view, let content scroll naturally unless at top and pulling down.
    if (isExpanded && (scrollEl.scrollTop > 0 || dy < 0)) {
      return;
    }

    const upperLimit = onClose ? track.maxY : track.peekY;
    const nextY = Math.max(0, Math.min(upperLimit, track.baseY + dy));
    const progress = Math.max(0, Math.min(1, 1 - nextY / track.peekY));

    setDragY(nextY);
    setDragProgress(progress);
  };

  const finishTouch = (endY: number | null) => {
    const track = touchTrackRef.current;
    const scrollEl = scrollRef.current;
    touchTrackRef.current = null;

    if (!track || !scrollEl || endY === null || dragY === null) {
      setDragY(null);
      setDragProgress(null);
      return;
    }

    const rawDy = endY - track.startY;
    const elapsedMs = Math.max(1, Date.now() - track.startTime);
    // Positive = downward velocity, negative = upward velocity.
    const signedVelocity = rawDy / elapsedMs;
    const upperLimit = onClose ? track.maxY : track.peekY;
    const currentY = Math.max(0, Math.min(upperLimit, track.baseY + rawDy));
    const projectedY = currentY + signedVelocity * 160;
    const vh = track.maxY / 0.9;

    setDragY(null);
    setDragProgress(null);

    if (isExpanded) {
      // Partial downward drag collapses to peek; pulling well past peek closes.
      if (onClose && projectedY >= track.peekY + vh * 0.14) {
        onClose();
        return;
      }
      if (currentY >= vh * 0.1 || projectedY >= vh * 0.16) {
        setIsExpanded(false);
        scrollEl.scrollTo({ top: 0, behavior: "smooth" });
      }
      return;
    }

    // Starting from peek: swipe up expands; swipe down closes.
    if (projectedY <= track.peekY - vh * 0.11 || rawDy <= -45) {
      setIsExpanded(true);
      return;
    }

    if (onClose && (projectedY >= track.peekY + vh * 0.1 || rawDy >= 45)) {
      onClose();
    }
  };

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
        className={`spot-sheet__backdrop ${isDragging ? "spot-sheet__backdrop--dragging" : ""} ${isExpanded ? "spot-sheet__backdrop--active" : ""}`}
        style={{ opacity: backdropOpacity }}
        onClick={() => setIsExpanded(false)}
        aria-hidden="true"
      />

      <aside
        className={`spot-sheet ${isExpanded ? "spot-sheet--expanded" : "spot-sheet--peek"} ${isDragging ? "spot-sheet--dragging" : ""}`}
        style={isDragging ? { transform: `translateY(${dragY}px)` } : undefined}
        aria-label={`${spot.name} summary`}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={(event) =>
          finishTouch(event.changedTouches[0]?.clientY ?? null)
        }
        onTouchCancel={() => finishTouch(null)}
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
                    setIsExpanded((prev) => {
                      const next = !prev;
                      if (!next && scrollRef.current) {
                        scrollRef.current.scrollTo({ top: 0 });
                      }
                      return next;
                    });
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
