export const CATEGORY_SCHEMA_VERSION = "2026-12-12.v1" as const;

export type CampusArea =
  | "North Campus"
  | "Central Campus"
  | "South Campus"
  | "East Campus"
  | "West Campus"
  | "Other / Unknown";

export type SpotType =
  | "library_floor"
  | "study_room"
  | "lounge"
  | "classroom"
  | "cafe_area"
  | "outdoor"
  | "unknown";

export type NoiseLevel =
  | "silent"
  | "quiet"
  | "conversational"
  | "loud"
  | "unknown";

export type PostedQuietRule =
  | "silent_zone"
  | "quiet_zone"
  | "conversation_allowed"
  | "none"
  | "unknown";

export type PrivacyLevel =
  | "private"
  | "semi_private"
  | "shared"
  | "open"
  | "unknown";

export type OccupancyLevel =
  | "empty"
  | "low"
  | "moderate"
  | "high"
  | "full"
  | "unknown";

export type GroupSuitability =
  | "individual_only"
  | "small_group_friendly"
  | "larger_group_friendly"
  | "mixed"
  | "unknown";

export type AccessRestriction =
  | "public"
  | "msu_affiliation_required"
  | "building_restricted"
  | "reservation_required"
  | "staff_permission_required"
  | "temporarily_unavailable"
  | "unknown";

export type TriState = "yes" | "no" | "unknown";

export type CoordinateAccuracy =
  | "building_centroid"
  | "verified_entrance"
  | "verified_spot"
  | "approximate";

export type VerificationStatus =
  | "verified"
  | "source_checked"
  | "sample_unverified"
  | "needs_reverification";

export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export type HoursInterval = {
  days: Weekday[];
  /** Local 24-hour time in HH:MM, e.g. "07:30". */
  openTime: string;
  /** Local 24-hour time in HH:MM, e.g. "22:00" or "02:00" for overnight, or "24:00" for end-of-day. */
  closeTime: string;
};

export type HoursException = {
  /** Local calendar date YYYY-MM-DD in the spot's timezone. */
  date: string;
  status: "closed" | "modified";
  openTime?: string;
  closeTime?: string;
  reason: string;
};

export type SpotHours = {
  timezone: string;
  status: "scheduled" | "unknown" | "conflicting";
  weekly: HoursInterval[];
  exceptions: HoursException[];
  displaySummary: string;
  source: string;
  lastVerifiedAt: string | null;
};

export type SpotCapacity = {
  seats: number | null;
  range?: [number, number] | null;
  status: "verified" | "estimated" | "unknown";
  boundaryNote: string;
};

export type SpotAccessibility = {
  stepFreeEntrance: TriState;
  stepFreeRoute: TriState;
  elevatorNeeded: TriState;
  elevatorAvailable: TriState;
  accessibleSeating: TriState;
  accessibleRestroomNearby: TriState;
  sensoryNotes: string | null;
  details: string;
};

export type SpotPhotoSource = string | number;

export type SpotPhoto = {
  /** Remote image URL (https://...) or data/file URI. */
  url?: string;
  /** Local bundled asset module ID (`require(...)`) or named asset key. */
  asset?: SpotPhotoSource;
  alt: string;
  caption: string;
  status: "verified" | "placeholder";
};

/**
 * Canonical static and typical profile of a discoverable study spot.
 * Live occupancy and noise observations are stored separately as ObservationEvents.
 */
export type StudySpot = {
  id: string;
  revision: number;
  name: string;
  description: string;
  campus: string;
  campusArea: CampusArea;
  buildingId: string;
  buildingName: string;
  floorLabel: string;
  roomOrArea: string;
  spotType: SpotType;
  lngLat: [number, number];
  coordinateAccuracy: CoordinateAccuracy;
  entranceNote: string;
  indoorDirections: string;
  typicalNoise: NoiseLevel;
  postedQuietRule: PostedQuietRule;
  privacy: PrivacyLevel;
  capacity: SpotCapacity;
  groupSuitability: GroupSuitability;
  maxGroupSize: number | null;
  access: AccessRestriction[];
  accessDetails: string;
  bookingUrl: string | null;
  accessibility: SpotAccessibility;
  hours: SpotHours;
  photos: SpotPhoto[];
  amenitiesNote: string | null;
  verificationStatus: VerificationStatus;
  verificationSource: string;
  lastVerifiedAt: string | null;
  isSampleData: boolean;
};

export type ObservationKind = "occupancy" | "noise" | "both";
export type ObservationSourceClass =
  | "trained_verifier"
  | "student_report"
  | "external_integration";

export type ObservationValidationResult = "valid" | "quarantined" | "rejected";

/**
 * Append-only observation event matching DEV_SPEC.md section 12.1.
 */
export type ObservationEvent = {
  id: string;
  schemaVersion: string;
  idempotencyKey: string;
  spotId: string;
  spotRevision: number;
  kind: ObservationKind;
  occupancy: OccupancyLevel | null;
  noise: NoiseLevel | null;
  approximateCount: number | null;
  countMethod: string | null;
  observedAt: string;
  receivedAt: string;
  timezone: string;
  sourceClass: ObservationSourceClass;
  collectionMethod: string;
  contributorRef: string;
  validationResult: ObservationValidationResult;
  qualityFlags: string[];
  isSampleData?: boolean;
};

export type ConditionEvidenceType = "reported" | "predicted" | "unknown";
export type ConfidenceLabel = "low" | "medium" | "high" | "none";
export type FreshnessBucket = "recent" | "aging" | "expired" | "none";

export type CurrentConditionSummary = {
  source?: "personal" | "sample";
  occupancy: OccupancyLevel;
  noise: NoiseLevel;
  evidenceType: ConditionEvidenceType;
  confidence: ConfidenceLabel;
  freshness: FreshnessBucket;
  latestObservedAt: string | null;
  ageMinutes: number | null;
  lastReportedAgeMinutes: number | null;
  contributorCount: number;
  hasDisagreement: boolean;
  statusLabel: string;
  detailNote: string;
};

export type ScheduleStatus = "open" | "closed" | "unknown";

export type ScheduleEvaluation = {
  /** Whole minutes continuously open from now, capped at the planning horizon. */
  studyMinutes?: number;
  /** The confirmed window ends because later hours are unknown. */
  studyWindowUncertain?: boolean;
  status: ScheduleStatus;
  label: string;
  detail: string;
};

export type OccupancyFilter = "any" | "empty_or_low" | "up_to_moderate";

export type HoursFilter = "all" | "open" | "closed" | "hour" | "two_hours";

export type StudyVibe =
  | "lock_in"
  | "casual_study"
  | "group_work"
  | "somewhere_new";

export type SpotFilters = {
  searchQuery: string;
  vibe: StudyVibe | "all";
  campusArea: CampusArea | "all";
  spotType: SpotType | "all";
  noise: NoiseLevel | "all";
  privacy: PrivacyLevel | "all";
  groupSuitability: GroupSuitability | "all";
  occupancy: OccupancyFilter;
  hoursFilter: HoursFilter;
  stepFreeEntranceOnly: boolean;
  stepFreeRouteOnly: boolean;
  accessibleSeatingOnly: boolean;
  includeUnknown: boolean;
};

/** Legacy alias preserved to avoid breaking external imports while refactoring. */
export type studySpot = StudySpot;
export type studySpotProps = {
  spots: StudySpot[];
};
