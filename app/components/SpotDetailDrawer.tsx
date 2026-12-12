"use client";

import { useEffect, useState } from "react";
import {
  ACCESS_LABELS,
  COORDINATE_ACCURACY_LABELS,
  GROUP_LABELS,
  NOISE_LABELS,
  OCCUPANCY_LABELS,
  OUTLET_LABELS,
  POSTED_QUIET_RULE_LABELS,
  PRIVACY_LABELS,
  SPOT_TYPE_LABELS,
  TRI_STATE_LABELS,
} from "@/lib/spots/constants";
import { createObservationEvent, formatAgeLabel } from "@/lib/spots/observations";
import type {
  CurrentConditionSummary,
  NoiseLevel,
  ObservationEvent,
  OccupancyLevel,
  ScheduleEvaluation,
  StudySpot,
  TriState,
} from "@/lib/spots/types";
import { ScheduleBadge, VerificationBadge } from "./SpotBadges";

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
        ? " (est.)"
        : "";
  if (seats !== null) return `${seats} seats${suffix}`;
  if (range) return `${range[0]}–${range[1]} seats${suffix}`;
  return "Unknown";
}

function getConditionSubtext(condition: CurrentConditionSummary): string {
  if (condition.evidenceType === "reported" && condition.ageMinutes !== null) {
    const agingSuffix = condition.freshness === "aging" ? " · aging" : "";
    return `Reported ${formatAgeLabel(condition.ageMinutes)}${agingSuffix}`;
  }
  if (condition.hasDisagreement) {
    return "Reports disagree";
  }
  if (condition.lastReportedAgeMinutes !== null) {
    return `Expired (${formatAgeLabel(condition.lastReportedAgeMinutes)})`;
  }
  return "No recent report";
}

function getAccessibilitySummaryText(spot: StudySpot): string {
  const { stepFreeEntrance, stepFreeRoute } = spot.accessibility;
  if (stepFreeEntrance === "yes" && stepFreeRoute === "yes") {
    return "Step-free entrance & route";
  }
  if (stepFreeEntrance === "no" || stepFreeRoute === "no") {
    return "Limited step-free access";
  }
  return "Check feature details";
}

function TriStateRow({ label, value }: { label: string; value: TriState }) {
  return (
    <div className="detail-grid__item">
      <dt className="detail-grid__term">{label}</dt>
      <dd className={`detail-grid__value detail-grid__value--${value}`}>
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
    setFormSuccess("Observation saved to this session.");
  };

  const primaryPhoto = spot.photos[0];
  const occupancyHeadline = condition.hasDisagreement
    ? "Disputed"
    : condition.occupancy === "unknown"
      ? "Unknown"
      : OCCUPANCY_LABELS[condition.occupancy].replace(" occupancy", "");

  const isPublicAccess =
    spot.access.length === 1 && spot.access[0] === "public";

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <section
        className="detail-drawer"
        role="dialog"
        aria-modal="true"
        aria-label={`${spot.name} details`}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="drawer-handle-wrap" aria-hidden="true">
          <div className="summary-panel__handle" />
        </div>
        <div className="drawer-header detail-drawer__header">
          <div className="detail-drawer__heading">
            <div className="detail-drawer__badges">
              <ScheduleBadge schedule={schedule} />
            </div>
            <h2 className="drawer-header__title">{spot.name}</h2>
            <p className="detail-drawer__sub">
              {spot.buildingName} · {spot.floorLabel} · {spot.campusArea}
            </p>
          </div>
          <button
            type="button"
            className="ios-close-btn"
            onClick={onClose}
            aria-label="Close spot details"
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
        </div>

        <div className="detail-drawer__body">
          {/* Quick-glance highlights: go/no-go essentials at a glance */}
          <dl className="glance-grid" aria-label="Quick overview">
            <div className="glance-tile">
              <dt className="glance-tile__label">Occupancy</dt>
              <dd className="glance-tile__value">{occupancyHeadline}</dd>
              <dd className="glance-tile__sub">
                {getConditionSubtext(condition)}
              </dd>
            </div>

            <div className="glance-tile">
              <dt className="glance-tile__label">Noise</dt>
              <dd className="glance-tile__value">
                {NOISE_LABELS[spot.typicalNoise]}
              </dd>
              <dd className="glance-tile__sub">
                {condition.noise !== "unknown" &&
                condition.noise !== spot.typicalNoise
                  ? `Now: ${NOISE_LABELS[condition.noise]}`
                  : "Typical level"}
              </dd>
            </div>

            <div className="glance-tile">
              <dt className="glance-tile__label">Privacy</dt>
              <dd className="glance-tile__value">
                {PRIVACY_LABELS[spot.privacy]}
              </dd>
              <dd className="glance-tile__sub">
                {GROUP_LABELS[spot.groupSuitability]}
              </dd>
            </div>

            <div className="glance-tile">
              <dt className="glance-tile__label">Outlets</dt>
              <dd className="glance-tile__value">
                {OUTLET_LABELS[spot.outlets].replace("Outlets ", "")}
              </dd>
              <dd className="glance-tile__sub">{formatCapacity(spot)}</dd>
            </div>
          </dl>

          <p className="detail-description">{spot.description}</p>

          {/* Compact photo or placeholder */}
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

          {/* Primary practical info: hours + directions */}
          <section className="detail-section" aria-label="Hours and directions">
            <div className="quick-facts">
              <div className="quick-fact">
                <span className="quick-fact__label">Hours</span>
                <span className="quick-fact__text">
                  <strong>{schedule.label}</strong> · {schedule.detail}
                </span>
              </div>

              <div className="quick-fact">
                <span className="quick-fact__label">Getting there</span>
                <span className="quick-fact__text">
                  {spot.entranceNote} {spot.indoorDirections}
                </span>
              </div>

              {!isPublicAccess && (
                <div className="quick-fact">
                  <span className="quick-fact__label">Access</span>
                  <span className="quick-fact__text">
                    {spot.access.map((item) => ACCESS_LABELS[item]).join(", ")}{" "}
                    — {spot.accessDetails}
                  </span>
                </div>
              )}
            </div>

            {showOnMapButton && (
              <div className="detail-section__actions">
                <button
                  type="button"
                  className="btn btn--secondary btn--sm"
                  onClick={onShowOnMap}
                >
                  Show on map
                </button>
              </div>
            )}
          </section>

          {/* Progressive disclosure: secondary details tucked cleanly into accordions */}
          <details className="detail-accordion">
            <summary className="detail-accordion__summary">
              <span>Space, hours & amenities</span>
              <span className="detail-accordion__hint">
                {SPOT_TYPE_LABELS[spot.spotType]}
              </span>
            </summary>
            <div className="detail-accordion__content">
              <dl className="detail-grid">
                <div className="detail-grid__item">
                  <dt className="detail-grid__term">Area / room</dt>
                  <dd className="detail-grid__value">{spot.roomOrArea}</dd>
                </div>
                <div className="detail-grid__item">
                  <dt className="detail-grid__term">Quiet policy</dt>
                  <dd className="detail-grid__value">
                    {POSTED_QUIET_RULE_LABELS[spot.postedQuietRule]}
                  </dd>
                </div>
                <div className="detail-grid__item">
                  <dt className="detail-grid__term">Access</dt>
                  <dd className="detail-grid__value">
                    {spot.access.map((item) => ACCESS_LABELS[item]).join(", ")}
                  </dd>
                </div>
                <div className="detail-grid__item">
                  <dt className="detail-grid__term">Capacity</dt>
                  <dd className="detail-grid__value">{formatCapacity(spot)}</dd>
                </div>
              </dl>
              <p className="detail-section__note">
                <strong>Weekly hours ({spot.hours.timezone}):</strong>{" "}
                {spot.hours.displaySummary}
              </p>
              <p className="detail-section__note">{spot.accessDetails}</p>
              {spot.amenitiesNote && (
                <p className="detail-section__note">{spot.amenitiesNote}</p>
              )}
              <p className="detail-section__note">
                {spot.capacity.boundaryNote}
              </p>
            </div>
          </details>

          <details className="detail-accordion">
            <summary className="detail-accordion__summary">
              <span>Accessibility features</span>
              <span className="detail-accordion__hint">
                {getAccessibilitySummaryText(spot)}
              </span>
            </summary>
            <div className="detail-accordion__content">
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
              <p className="detail-section__note">
                {spot.accessibility.details}
              </p>
              {spot.accessibility.sensoryNotes && (
                <p className="detail-section__note">
                  Sensory notes: {spot.accessibility.sensoryNotes}
                </p>
              )}
            </div>
          </details>

          <details className="detail-accordion">
            <summary className="detail-accordion__summary">
              <span>Data trust & verifier check</span>
              <VerificationBadge spot={spot} />
            </summary>
            <div className="detail-accordion__content">
              <p className="detail-section__note">
                <strong>Condition evidence:</strong> {condition.statusLabel} —{" "}
                {condition.detailNote}
              </p>
              <p className="detail-section__note">
                <strong>Pin precision:</strong>{" "}
                {COORDINATE_ACCURACY_LABELS[spot.coordinateAccuracy]}
              </p>
              <p className="detail-section__note">
                <strong>Source:</strong> {spot.verificationSource}
              </p>

              <form className="check-form" onSubmit={handleSubmitCheck}>
                <p className="check-form__hint">
                  Log a timestamped verifier check in this local session:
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

                {formSuccess && (
                  <p className="detail-feedback detail-feedback--ok" role="status">
                    {formSuccess}
                  </p>
                )}

                <button type="submit" className="btn btn--primary btn--sm">
                  Save observation
                </button>
              </form>
            </div>
          </details>
        </div>
      </section>
    </div>
  );
}
