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
 * Mobile-first dark bottom sheet anchored flush to the bottom & side edges (28dvh).
 * Shows only immediate go/no-go cues; secondary info lives in SpotDetailDrawer.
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
              className="summary-panel__close"
              onClick={onClose}
              aria-label="Close summary"
            >
              ×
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
