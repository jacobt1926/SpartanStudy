import {
  DEFAULT_TIMEZONE,
  EXPIRY_WINDOW_MINUTES,
  MAX_FUTURE_SKEW_MINUTES,
  MAX_PUBLIC_DELAY_MINUTES,
  NOISE_LABELS,
  NOISE_ORDER,
  OCCUPANCY_LABELS,
  OCCUPANCY_ORDER,
  RECENT_WINDOW_MINUTES,
} from "./constants";
import {
  CATEGORY_SCHEMA_VERSION,
  type CurrentConditionSummary,
  type NoiseLevel,
  type ObservationEvent,
  type ObservationKind,
  type ObservationSourceClass,
  type OccupancyLevel,
  type StudySpot,
} from "./types";

export type NewObservationInput = {
  spot: StudySpot;
  occupancy: OccupancyLevel | null;
  noise: NoiseLevel | null;
  sourceClass?: ObservationSourceClass;
  contributorRef?: string;
  approximateCount?: number | null;
  observedAtMs?: number;
  nowMs?: number;
};

export type ObservationValidationResult =
  | { ok: true; event: ObservationEvent }
  | { ok: false; error: string };

export function formatAgeLabel(ageMinutes: number): string {
  if (ageMinutes <= 0) return "just now";
  if (ageMinutes === 1) return "1 min ago";
  if (ageMinutes < 60) return `${ageMinutes} min ago`;
  const hours = Math.floor(ageMinutes / 60);
  return hours === 1 ? "1 hr ago" : `${hours} hr ago`;
}

function emptyUnknownCondition(
  detailNote: string,
  lastReportedAgeMinutes: number | null = null,
  freshness: CurrentConditionSummary["freshness"] = "none",
): CurrentConditionSummary {
  return {
    occupancy: "unknown",
    noise: "unknown",
    evidenceType: "unknown",
    confidence: "none",
    freshness,
    latestObservedAt: null,
    ageMinutes: null,
    lastReportedAgeMinutes,
    contributorCount: 0,
    hasDisagreement: false,
    statusLabel: "Current occupancy unknown",
    detailNote,
  };
}

function resolveCategoryAgreement<T extends string>(
  values: T[],
  orderMap: Record<string, number>,
): { resolved: T | "unknown"; disagreed: boolean } {
  const known = values.filter((v) => v !== "unknown" && v in orderMap);
  if (known.length === 0) {
    return { resolved: "unknown", disagreed: false };
  }
  const orders = known.map((v) => orderMap[v]);
  const spread = Math.max(...orders) - Math.min(...orders);
  if (spread >= 2) {
    return { resolved: "unknown", disagreed: true };
  }
  // Values agree or sit on adjacent ordinal steps; keep the latest observation.
  return { resolved: known[0], disagreed: false };
}

/**
 * Derives current occupancy & noise conditions for `spot` using DEV_SPEC.md section 6 rules:
 * - Only valid observations inside the 30-minute window count as current.
 * - Repeated reports from the same contributor do not inflate corroboration.
 * - Substantial disagreement yields "unknown" / disputed rather than a misleading average.
 */
export function deriveCurrentCondition(
  spot: StudySpot,
  observations: ObservationEvent[],
  nowMs: number | null,
): CurrentConditionSummary {
  if (nowMs === null) {
    return emptyUnknownCondition("Checking latest occupancy reports");
  }

  const maxFutureMs = MAX_FUTURE_SKEW_MINUTES * 60_000;
  const eligible = observations
    .filter((obs) => obs.spotId === spot.id && obs.validationResult === "valid")
    .map((obs) => ({ obs, observedMs: Date.parse(obs.observedAt) }))
    .filter(
      ({ observedMs }) =>
        Number.isFinite(observedMs) && observedMs <= nowMs + maxFutureMs,
    )
    .sort((a, b) => b.observedMs - a.observedMs);

  if (eligible.length === 0) {
    return emptyUnknownCondition("No occupancy reports yet");
  }

  const latest = eligible[0];
  const latestAgeMinutes = Math.max(
    0,
    Math.round((nowMs - latest.observedMs) / 60_000),
  );

  if (nowMs - latest.observedMs > EXPIRY_WINDOW_MINUTES * 60_000) {
    return emptyUnknownCondition(
      `Last report expired (${formatAgeLabel(latestAgeMinutes)})`,
      latestAgeMinutes,
      "expired",
    );
  }

  const windowCutoffMs = nowMs - EXPIRY_WINDOW_MINUTES * 60_000;
  const active = eligible.filter((item) => item.observedMs >= windowCutoffMs);

  // Deduplicate by contributor so repeated reports from one person cannot corroborate themselves.
  const latestByContributor = new Map<string, ObservationEvent>();
  for (const item of active) {
    if (!latestByContributor.has(item.obs.contributorRef)) {
      latestByContributor.set(item.obs.contributorRef, item.obs);
    }
  }

  const contributorReports = [...latestByContributor.values()];
  const occupancyValues = contributorReports
    .map((r) => r.occupancy)
    .filter((v): v is OccupancyLevel => v !== null && v !== "unknown");
  const noiseValues = contributorReports
    .map((r) => r.noise)
    .filter((v): v is NoiseLevel => v !== null && v !== "unknown");

  const occResult = resolveCategoryAgreement(occupancyValues, OCCUPANCY_ORDER);
  const noiseResult = resolveCategoryAgreement(noiseValues, NOISE_ORDER);

  const freshness: CurrentConditionSummary["freshness"] =
    latestAgeMinutes <= RECENT_WINDOW_MINUTES ? "recent" : "aging";

  if (occResult.disagreed) {
    return {
      occupancy: "unknown",
      noise: noiseResult.resolved,
      evidenceType: "unknown",
      confidence: "none",
      freshness,
      latestObservedAt: latest.obs.observedAt,
      ageMinutes: latestAgeMinutes,
      lastReportedAgeMinutes: latestAgeMinutes,
      contributorCount: contributorReports.length,
      hasDisagreement: true,
      statusLabel: "Occupancy disputed",
      detailNote: `Recent independent reports disagree (${formatAgeLabel(latestAgeMinutes)})`,
    };
  }

  if (occResult.resolved === "unknown" && noiseResult.resolved === "unknown") {
    return emptyUnknownCondition(
      "Recent check had no occupancy or noise category",
      latestAgeMinutes,
      freshness,
    );
  }

  const contributorCount = contributorReports.length;
  const confidence: CurrentConditionSummary["confidence"] =
    contributorCount >= 2 ? "medium" : "low";
  const ageText = formatAgeLabel(latestAgeMinutes);
  const freshnessText = freshness === "aging" ? " · aging" : "";

  const statusLabel =
    occResult.resolved !== "unknown"
      ? `${OCCUPANCY_LABELS[occResult.resolved]} · reported ${ageText}`
      : `${NOISE_LABELS[noiseResult.resolved]} · reported ${ageText}`;

  const reportNoun = contributorCount === 1 ? "1 report" : `${contributorCount} independent reports`;
  const confidenceText =
    confidence === "medium" ? "Medium confidence" : "Low confidence";

  return {
    occupancy: occResult.resolved,
    noise: noiseResult.resolved,
    evidenceType: "reported",
    confidence,
    freshness,
    latestObservedAt: latest.obs.observedAt,
    ageMinutes: latestAgeMinutes,
    lastReportedAgeMinutes: latestAgeMinutes,
    contributorCount,
    hasDisagreement: false,
    statusLabel,
    detailNote: `${confidenceText} · ${reportNoun}${freshnessText}`,
  };
}

/**
 * Personal check-ins replace the demo stream for that spot for this session.
 * Assess each measurement separately, so reporting noise can't refresh or
 * erase an older occupancy reading. Only the local contributor is involved.
 */
export function getExplorerCondition(
  spot: StudySpot,
  personal: ObservationEvent[],
  sample: ObservationEvent[],
  nowMs: number,
): CurrentConditionSummary {
  const own = personal.filter(event => event.spotId === spot.id);
  if (!own.length) {
    if (!spot.isSampleData || !sample.some(event => event.spotId === spot.id)) {
      return deriveCurrentCondition(spot, [], nowMs);
    }
    return { ...deriveCurrentCondition(spot, sample, nowMs), source: "sample" };
  }

  const occupancy = deriveCurrentCondition(spot, own.filter(event => event.occupancy), nowMs);
  const noise = deriveCurrentCondition(spot, own.filter(event => event.noise), nowMs);
  if (occupancy.occupancy !== "unknown") {
    return {
      ...occupancy,
      source: "personal",
      noise: noise.noise,
      detailNote: noise.noise === "unknown"
        ? occupancy.detailNote
        : `${noise.statusLabel} · Low confidence`,
    };
  }
  if (noise.noise !== "unknown") {
    return { ...noise, source: "personal", detailNote: "Occupancy unknown · Low confidence" };
  }
  return { ...deriveCurrentCondition(spot, own, nowMs), source: "personal" };
}

/**
 * Validates and builds an append-only ObservationEvent following DEV_SPEC.md section 12.1 & 12.3.
 */
export function createObservationEvent(
  input: NewObservationInput,
): ObservationValidationResult {
  const nowMs = input.nowMs ?? Date.now();
  const observedMs = input.observedAtMs ?? nowMs;
  const sourceClass = input.sourceClass ?? "trained_verifier";

  if (!Number.isFinite(observedMs) || !Number.isFinite(nowMs)) {
    return { ok: false, error: "Invalid observation time." };
  }

  const hasOccupancy = input.occupancy !== null && input.occupancy !== "unknown";
  const hasNoise = input.noise !== null && input.noise !== "unknown";

  if (!hasOccupancy && !hasNoise) {
    return {
      ok: false,
      error: "Select an occupancy level, noise level, or both.",
    };
  }

  if (observedMs > nowMs + MAX_FUTURE_SKEW_MINUTES * 60_000) {
    return {
      ok: false,
      error: "Observation time cannot be more than 2 minutes in the future.",
    };
  }

  if (
    sourceClass === "student_report" &&
    nowMs - observedMs > MAX_PUBLIC_DELAY_MINUTES * 60_000
  ) {
    return {
      ok: false,
      error: "Public reports must be observed within the last 15 minutes.",
    };
  }

  if (
    input.approximateCount !== undefined &&
    input.approximateCount !== null &&
    (!Number.isFinite(input.approximateCount) || input.approximateCount < 0)
  ) {
    return {
      ok: false,
      error: "Approximate occupant count must be 0 or greater.",
    };
  }

  const kind: ObservationKind =
    hasOccupancy && hasNoise ? "both" : hasOccupancy ? "occupancy" : "noise";

  const uniqueSuffix = `${nowMs}-${Math.random().toString(36).slice(2, 8)}`;

  return {
    ok: true,
    event: {
      id: `obs-${uniqueSuffix}`,
      schemaVersion: CATEGORY_SCHEMA_VERSION,
      idempotencyKey: `idem-${input.spot.id}-${uniqueSuffix}`,
      spotId: input.spot.id,
      spotRevision: input.spot.revision,
      kind,
      occupancy: hasOccupancy ? input.occupancy : null,
      noise: hasNoise ? input.noise : null,
      approximateCount: input.approximateCount ?? null,
      countMethod:
        input.approximateCount !== undefined && input.approximateCount !== null
          ? "manual_headcount"
          : null,
      observedAt: new Date(observedMs).toISOString(),
      receivedAt: new Date(nowMs).toISOString(),
      timezone: input.spot.hours.timezone || DEFAULT_TIMEZONE,
      sourceClass,
      collectionMethod:
        sourceClass === "student_report" ? "student_in_app" :
        sourceClass === "trained_verifier" ? "verifier_in_app" : "web_form",
      contributorRef: input.contributorRef ?? "local-verifier-session",
      validationResult: "valid",
      qualityFlags: [],
      isSampleData: false,
    },
  };
}
