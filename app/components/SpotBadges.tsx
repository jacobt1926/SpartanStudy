import { NOISE_LABELS, PRIVACY_LABELS } from "@/lib/spots/constants";
import type {
  CurrentConditionSummary,
  OutletAvailability,
  ScheduleEvaluation,
  StudySpot,
} from "@/lib/spots/types";

const COMPACT_OUTLET_LABELS: Record<OutletAvailability, string> = {
  widely_available: "Many outlets",
  limited: "Some outlets",
  none: "No outlets",
  unknown: "Outlets unknown",
};

export function ScheduleBadge({ schedule }: { schedule: ScheduleEvaluation }) {
  const toneClass =
    schedule.status === "open"
      ? "badge badge--open"
      : schedule.status === "closed"
        ? "badge badge--closed"
        : "badge badge--unknown";

  return (
    <span className={toneClass}>
      <span className="badge__dot" aria-hidden="true" />
      <span>{schedule.label}</span>
    </span>
  );
}

export function VerificationBadge({ spot }: { spot: StudySpot }) {
  if (spot.verificationStatus === "verified") {
    return <span className="badge badge--verified">Verified</span>;
  }
  return <span className="badge badge--sample">Sample</span>;
}

export function ConditionNotice({
  condition,
  compact = false,
}: {
  condition: CurrentConditionSummary;
  compact?: boolean;
}) {
  const toneClass =
    condition.evidenceType === "reported"
      ? condition.freshness === "aging"
        ? "condition-line condition-line--aging"
        : "condition-line condition-line--reported"
      : condition.hasDisagreement
        ? "condition-line condition-line--disputed"
        : "condition-line condition-line--unknown";

  return (
    <div
      className={`${toneClass} ${compact ? "condition-line--compact" : ""}`}
    >
      <span className="condition-line__dot" aria-hidden="true" />
      <div className="condition-line__text">
        <span className="condition-line__status">{condition.statusLabel}</span>
        {!compact && (
          <span className="condition-line__detail">{condition.detailNote}</span>
        )}
      </div>
    </div>
  );
}

export function SpotAttributeChips({ spot }: { spot: StudySpot }) {
  return (
    <div className="spot-chips" aria-label="Key spot attributes">
      <span className="spot-chip">{NOISE_LABELS[spot.typicalNoise]}</span>
      <span className="spot-chip">{PRIVACY_LABELS[spot.privacy]}</span>
      <span className="spot-chip">{COMPACT_OUTLET_LABELS[spot.outlets]}</span>
    </div>
  );
}
