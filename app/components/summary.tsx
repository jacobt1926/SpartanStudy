"use client";

import type {
  CurrentConditionSummary,
  ScheduleEvaluation,
  StudySpot,
} from "@/lib/spots/types";
import {
  ConditionNotice,
  ScheduleBadge,
  SpotAttributeChips,
} from "./SpotBadges";

type SummaryProps = {
  spot: StudySpot;
  condition: CurrentConditionSummary;
  schedule: ScheduleEvaluation;
  onOpenDetails: () => void;
  onClose?: () => void;
};

/**
 * Modern iOS-inspired frosted dark bottom sheet anchored flush to bottom & side edges (28dvh).
 * Surfaces only immediate go/no-go cues; secondary info lives in SpotDetailDrawer.
 */
export function Summary({
  spot,
  condition,
  schedule,
  onOpenDetails,
  onClose,
}: SummaryProps) {
  return (
    <aside className="summary-panel" aria-label={`${spot.name} summary`}>
      <div className="summary-panel__inner">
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
              <svg width={16} height={16} viewBox="0 0 20 20" fill="none" aria-hidden="true">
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
            onClick={onOpenDetails}
          >
            Details
          </button>
        </div>
      </div>
    </aside>
  );
}
