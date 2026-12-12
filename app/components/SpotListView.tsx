"use client";

import { SPOT_TYPE_LABELS } from "@/lib/spots/constants";
import type {
  CurrentConditionSummary,
  ScheduleEvaluation,
  StudySpot,
} from "@/lib/spots/types";
import {
  ConditionNotice,
  ScheduleBadge,
  SpotAttributeChips,
  VerificationBadge,
} from "./SpotBadges";

type SpotListViewProps = {
  spots: StudySpot[];
  selectedSpotId: string | null;
  conditionsById: Map<string, CurrentConditionSummary>;
  schedulesById: Map<string, ScheduleEvaluation>;
  includeUnknown: boolean;
  onSelectAndOpenDetails: (spotId: string) => void;
  onShowOnMap: (spotId: string) => void;
  onEnableUnknown: () => void;
  onResetFilters: () => void;
};

export function SpotListView({
  spots,
  selectedSpotId,
  conditionsById,
  schedulesById,
  includeUnknown,
  onSelectAndOpenDetails,
  onShowOnMap,
  onEnableUnknown,
  onResetFilters,
}: SpotListViewProps) {
  if (spots.length === 0) {
    return (
      <main className="list-view" aria-label="Study spots list">
        <div className="list-empty">
          <h2 className="list-empty__title">No matching study spots</h2>
          <p className="list-empty__text">
            Spots with unverified or unknown attributes are hidden when strict
            filters are active.
          </p>
          <div className="list-empty__actions">
            {!includeUnknown && (
              <button
                type="button"
                className="btn btn--secondary"
                onClick={onEnableUnknown}
              >
                Include unknown values
              </button>
            )}
            <button
              type="button"
              className="btn btn--primary"
              onClick={onResetFilters}
            >
              Reset all filters
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="list-view" aria-label="Study spots list">
      <div className="list-view__banner">
        Prototype sample dataset — confirm building access and hours before
        publishing verified listings.
      </div>
      <ul className="spot-list">
        {spots.map((spot) => {
          const schedule = schedulesById.get(spot.id);
          const condition = conditionsById.get(spot.id);
          const isSelected = spot.id === selectedSpotId;

          return (
            <li key={spot.id}>
              <article
                className={`spot-card ${isSelected ? "spot-card--selected" : ""}`}
              >
                <div className="spot-card__top">
                  <div className="spot-card__badges">
                    {schedule && <ScheduleBadge schedule={schedule} />}
                    <VerificationBadge spot={spot} />
                  </div>
                  <span className="spot-card__area">{spot.campusArea}</span>
                </div>

                <h2 className="spot-card__title">
                  <button
                    type="button"
                    className="spot-card__title-btn"
                    onClick={() => onSelectAndOpenDetails(spot.id)}
                  >
                    {spot.name}
                  </button>
                </h2>

                <p className="spot-card__location">
                  {spot.buildingName} · {spot.floorLabel} ·{" "}
                  {SPOT_TYPE_LABELS[spot.spotType]}
                </p>

                {condition && <ConditionNotice condition={condition} />}

                <SpotAttributeChips spot={spot} />

                <div className="spot-card__actions">
                  <button
                    type="button"
                    className="btn btn--primary btn--sm"
                    onClick={() => onSelectAndOpenDetails(spot.id)}
                  >
                    Details & directions
                  </button>
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    onClick={() => onShowOnMap(spot.id)}
                  >
                    Show on map
                  </button>
                </div>
              </article>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
