"use client";

import { useEffect, useState } from "react";
import {
  ACCESS_LABELS,
  COORDINATE_ACCURACY_LABELS,
  GROUP_LABELS,
  NOISE_DESCRIPTIONS,
  NOISE_LABELS,
  OCCUPANCY_LABELS,
  OUTLET_LABELS,
  POSTED_QUIET_RULE_LABELS,
  PRIVACY_DESCRIPTIONS,
  PRIVACY_LABELS,
  SPOT_TYPE_LABELS,
  TRI_STATE_LABELS,
} from "@/lib/spots/constants";
import { createObservationEvent } from "@/lib/spots/observations";
import type {
  CurrentConditionSummary,
  NoiseLevel,
  ObservationEvent,
  OccupancyLevel,
  ScheduleEvaluation,
  StudySpot,
  TriState,
} from "@/lib/spots/types";
import {
  ConditionNotice,
  ScheduleBadge,
  VerificationBadge,
} from "./SpotBadges";

type SpotDetailDrawerProps = {
  spot: StudySpot;
  condition: CurrentConditionSummary;
  schedule: ScheduleEvaluation;
  showOnMapButton: boolean;
  onClose: () => void;
  onShowOnMap: () => void;
  onAddObservation: (event: ObservationEvent) => void;
};

function formatCapacity(spot: StudySpot): string {
  const { seats, range, status } = spot.capacity;
  const suffix =
    status === "verified"
      ? " (verified)"
      : status === "estimated"
        ? " (estimated)"
        : "";
  if (seats !== null) return `${seats} seats${suffix}`;
  if (range) return `${range[0]}–${range[1]} seats${suffix}`;
  return "Capacity unknown";
}

function TriStateRow({ label, value }: { label: string; value: TriState }) {
  return (
    <div className="detail-grid__item">
      <dt className="detail-grid__term">{label}</dt>
      <dd
        className={`detail-grid__value detail-grid__value--${value}`}
      >
        {TRI_STATE_LABELS[value]}
      </dd>
    </div>
  );
}

const OCCUPANCY_CHOICES: Exclude<OccupancyLevel, "unknown">[] = [
  "empty",
  "low",
  "moderate",
  "high",
  "full",
];

const NOISE_CHOICES: Exclude<NoiseLevel, "unknown">[] = [
  "silent",
  "quiet",
  "conversational",
  "loud",
];

export function SpotDetailDrawer({
  spot,
  condition,
  schedule,
  showOnMapButton,
  onClose,
  onShowOnMap,
  onAddObservation,
}: SpotDetailDrawerProps) {
  const [isCheckOpen, setIsCheckOpen] = useState(false);
  const [occInput, setOccInput] = useState<OccupancyLevel | "">("");
  const [noiseInput, setNoiseInput] = useState<NoiseLevel | "">("");
  const [countInput, setCountInput] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [onClose]);

  const handleSubmitCheck = (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    const parsedCount =
      countInput.trim() === "" ? null : Number(countInput.trim());

    const result = createObservationEvent({
      spot,
      occupancy: occInput === "" ? null : occInput,
      noise: noiseInput === "" ? null : noiseInput,
      approximateCount: parsedCount,
      sourceClass: "trained_verifier",
      contributorRef: "local-verifier-session",
    });

    if (!result.ok) {
      setFormError(result.error);
      return;
    }

    onAddObservation(result.event);
    setOccInput("");
    setNoiseInput("");
    setCountInput("");
    setIsCheckOpen(false);
    setFormSuccess("Recorded verifier observation in local session.");
  };

  const primaryPhoto = spot.photos[0];

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <section
        className="detail-drawer"
        role="dialog"
        aria-modal="true"
        aria-label={`${spot.name} details`}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="drawer-header detail-drawer__header">
          <div className="detail-drawer__heading">
            <div className="detail-drawer__badges">
              <ScheduleBadge schedule={schedule} />
              <VerificationBadge spot={spot} />
            </div>
            <h2 className="drawer-header__title">{spot.name}</h2>
            <p className="detail-drawer__sub">
              {spot.buildingName} · {spot.floorLabel} · {spot.campusArea}
            </p>
          </div>
          <button
            type="button"
            className="summary-panel__close"
            onClick={onClose}
            aria-label="Close spot details"
          >
            ×
          </button>
        </div>

        <div className="detail-drawer__body">
          {/* Photo or accessible placeholder (DEV_SPEC section 4.3) */}
          <div className="detail-photo">
            {primaryPhoto?.url ? (
              <div
                className="detail-photo__frame"
                role="img"
                aria-label={primaryPhoto.alt}
              >
                <span className="detail-photo__caption">
                  {primaryPhoto.caption}
                </span>
              </div>
            ) : (
              <div className="detail-photo__placeholder">
                <span>{primaryPhoto?.caption ?? "No verified photo yet"}</span>
              </div>
            )}
          </div>

          <p className="detail-description">{spot.description}</p>

          {/* Current conditions (Dynamic) vs Typical attributes */}
          <section className="detail-section" aria-label="Current conditions">
            <h3 className="detail-section__title">Current conditions</h3>
            <ConditionNotice condition={condition} />
            {condition.noise !== "unknown" && (
              <p className="detail-section__note">
                Observed noise: {NOISE_LABELS[condition.noise]}
              </p>
            )}
            <p className="detail-section__meta">
              Typical noise: <strong>{NOISE_LABELS[spot.typicalNoise]}</strong>{" "}
              ({NOISE_DESCRIPTIONS[spot.typicalNoise]})
              <br />
              Quiet policy:{" "}
              <strong>{POSTED_QUIET_RULE_LABELS[spot.postedQuietRule]}</strong>
            </p>

            {formSuccess && (
              <p className="detail-feedback detail-feedback--ok" role="status">
                {formSuccess}
              </p>
            )}

            <div className="detail-section__actions">
              <button
                type="button"
                className="btn btn--secondary btn--sm"
                onClick={() => {
                  setIsCheckOpen((prev) => !prev);
                  setFormError(null);
                }}
                aria-expanded={isCheckOpen}
              >
                {isCheckOpen
                  ? "Cancel verifier check"
                  : "Log verifier check (Phase 1 contract)"}
              </button>
              {showOnMapButton && (
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={onShowOnMap}
                >
                  Show on map
                </button>
              )}
            </div>

            {isCheckOpen && (
              <form className="check-form" onSubmit={handleSubmitCheck}>
                <p className="check-form__hint">
                  Appends a timestamped observation event in memory without
                  mutating static spot traits.
                </p>

                <label className="check-form__field">
                  <span>Occupancy</span>
                  <select
                    value={occInput}
                    onChange={(event) =>
                      setOccInput(event.target.value as OccupancyLevel | "")
                    }
                  >
                    <option value="">Not observed</option>
                    {OCCUPANCY_CHOICES.map((level) => (
                      <option key={level} value={level}>
                        {OCCUPANCY_LABELS[level]}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="check-form__field">
                  <span>Observed noise</span>
                  <select
                    value={noiseInput}
                    onChange={(event) =>
                      setNoiseInput(event.target.value as NoiseLevel | "")
                    }
                  >
                    <option value="">Not observed</option>
                    {NOISE_CHOICES.map((level) => (
                      <option key={level} value={level}>
                        {NOISE_LABELS[level]}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="check-form__field">
                  <span>Approximate headcount (optional)</span>
                  <input
                    type="number"
                    min={0}
                    inputMode="numeric"
                    placeholder="Leave blank if not counted"
                    value={countInput}
                    onChange={(event) => setCountInput(event.target.value)}
                  />
                </label>

                {formError && (
                  <p className="detail-feedback detail-feedback--err" role="alert">
                    {formError}
                  </p>
                )}

                <button type="submit" className="btn btn--primary btn--sm">
                  Save observation
                </button>
              </form>
            )}
          </section>

          {/* Hours & access */}
          <section className="detail-section" aria-label="Hours and access">
            <h3 className="detail-section__title">Hours & access</h3>
            <p className="detail-section__meta">
              <strong>{schedule.label}</strong> — {schedule.detail}
            </p>
            <p className="detail-section__note">
              Schedule ({spot.hours.timezone}): {spot.hours.displaySummary}
            </p>
            <p className="detail-section__note">
              Access:{" "}
              {spot.access.map((item) => ACCESS_LABELS[item]).join(", ")} —{" "}
              {spot.accessDetails}
            </p>
          </section>

          {/* Space & amenities */}
          <section className="detail-section" aria-label="Space and amenities">
            <h3 className="detail-section__title">Space & amenities</h3>
            <dl className="detail-grid">
              <div className="detail-grid__item">
                <dt className="detail-grid__term">Spot type</dt>
                <dd className="detail-grid__value">
                  {SPOT_TYPE_LABELS[spot.spotType]}
                </dd>
              </div>
              <div className="detail-grid__item">
                <dt className="detail-grid__term">Privacy</dt>
                <dd className="detail-grid__value">
                  {PRIVACY_LABELS[spot.privacy]}
                </dd>
              </div>
              <div className="detail-grid__item">
                <dt className="detail-grid__term">Outlets</dt>
                <dd className="detail-grid__value">
                  {OUTLET_LABELS[spot.outlets]}
                </dd>
              </div>
              <div className="detail-grid__item">
                <dt className="detail-grid__term">Group fit</dt>
                <dd className="detail-grid__value">
                  {GROUP_LABELS[spot.groupSuitability]}
                </dd>
              </div>
              <div className="detail-grid__item">
                <dt className="detail-grid__term">Capacity</dt>
                <dd className="detail-grid__value">{formatCapacity(spot)}</dd>
              </div>
              <div className="detail-grid__item">
                <dt className="detail-grid__term">Area / room</dt>
                <dd className="detail-grid__value">{spot.roomOrArea}</dd>
              </div>
            </dl>
            <p className="detail-section__note">
              {PRIVACY_DESCRIPTIONS[spot.privacy]}. {spot.capacity.boundaryNote}
            </p>
            {spot.amenitiesNote && (
              <p className="detail-section__note">{spot.amenitiesNote}</p>
            )}
          </section>

          {/* Accessibility breakdown */}
          <section className="detail-section" aria-label="Accessibility features">
            <h3 className="detail-section__title">Accessibility features</h3>
            <dl className="detail-grid">
              <TriStateRow
                label="Step-free entrance"
                value={spot.accessibility.stepFreeEntrance}
              />
              <TriStateRow
                label="Step-free route"
                value={spot.accessibility.stepFreeRoute}
              />
              <TriStateRow
                label="Elevator needed"
                value={spot.accessibility.elevatorNeeded}
              />
              <TriStateRow
                label="Elevator available"
                value={spot.accessibility.elevatorAvailable}
              />
              <TriStateRow
                label="Accessible seating"
                value={spot.accessibility.accessibleSeating}
              />
              <TriStateRow
                label="Accessible restroom"
                value={spot.accessibility.accessibleRestroomNearby}
              />
            </dl>
            <p className="detail-section__note">{spot.accessibility.details}</p>
            {spot.accessibility.sensoryNotes && (
              <p className="detail-section__note">
                Sensory notes: {spot.accessibility.sensoryNotes}
              </p>
            )}
          </section>

          {/* Directions & provenance */}
          <section className="detail-section" aria-label="Directions and provenance">
            <h3 className="detail-section__title">
              Entrance & indoor directions
            </h3>
            <p className="detail-section__note">
              <strong>Entrance:</strong> {spot.entranceNote}
            </p>
            <p className="detail-section__note">
              <strong>Inside:</strong> {spot.indoorDirections}
            </p>
            <p className="detail-section__meta">
              Pin precision:{" "}
              {COORDINATE_ACCURACY_LABELS[spot.coordinateAccuracy]}
              <br />
              Source: {spot.verificationSource}
            </p>
          </section>
        </div>
      </section>
    </div>
  );
}
