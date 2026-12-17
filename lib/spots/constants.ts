import type {
  AccessRestriction,
  CampusArea,
  CoordinateAccuracy,
  GroupSuitability,
  NoiseLevel,
  OccupancyLevel,
  PostedQuietRule,
  PrivacyLevel,
  SpotFilters,
  SpotType,
  StudyVibe,
  TriState,
} from "./types";

export const DEFAULT_TIMEZONE = "America/Detroit";

/** Proposed pilot freshness policy (DEV_SPEC.md section 6). */
export const RECENT_WINDOW_MINUTES = 10;
export const EXPIRY_WINDOW_MINUTES = 30;
export const MAX_PUBLIC_DELAY_MINUTES = 15;
export const MAX_FUTURE_SKEW_MINUTES = 2;

export const CAMPUS_AREAS: CampusArea[] = [
  "North Campus",
  "Central Campus",
  "South Campus",
  "East Campus",
  "West Campus",
  "Other / Unknown",
];

export const SPOT_TYPE_LABELS: Record<SpotType, string> = {
  library_floor: "Library floor",
  study_room: "Study room",
  lounge: "Lounge",
  classroom: "Classroom",
  cafe_area: "Café area",
  outdoor: "Outdoor",
  unknown: "Type unknown",
};

export const NOISE_LABELS: Record<NoiseLevel, string> = {
  silent: "Silent",
  quiet: "Quiet",
  conversational: "Conversational",
  loud: "Loud",
  unknown: "Noise unknown",
};

export const NOISE_DESCRIPTIONS: Record<NoiseLevel, string> = {
  silent: "Essentially no conversation",
  quiet: "Occasional low conversation",
  conversational: "Sustained ordinary conversation",
  loud: "Disruptive raised voices or high activity",
  unknown: "Noise expectations have not been verified",
};

export const POSTED_QUIET_RULE_LABELS: Record<PostedQuietRule, string> = {
  silent_zone: "Posted silent zone",
  quiet_zone: "Posted quiet zone",
  conversation_allowed: "Conversation permitted",
  none: "No posted quiet rule",
  unknown: "Quiet rule unknown",
};

export const PRIVACY_LABELS: Record<PrivacyLevel, string> = {
  private: "Private",
  semi_private: "Semi-private",
  shared: "Shared",
  open: "Open",
  unknown: "Privacy unknown",
};

export const PRIVACY_DESCRIPTIONS: Record<PrivacyLevel, string> = {
  private: "Enclosed room for one person or one group",
  semi_private: "Partitioned or secluded area with partial separation",
  shared: "Bounded room or lounge used by unrelated people",
  open: "Unenclosed area or thoroughfare",
  unknown: "Privacy configuration has not been verified",
};

export const OCCUPANCY_LABELS: Record<OccupancyLevel, string> = {
  empty: "Empty",
  low: "Low occupancy",
  moderate: "Moderate occupancy",
  high: "High occupancy",
  full: "Full",
  unknown: "Occupancy unknown",
};

export const OCCUPANCY_ORDER: Record<Exclude<OccupancyLevel, "unknown">, number> = {
  empty: 0,
  low: 1,
  moderate: 2,
  high: 3,
  full: 4,
};

export const NOISE_ORDER: Record<Exclude<NoiseLevel, "unknown">, number> = {
  silent: 0,
  quiet: 1,
  conversational: 2,
  loud: 3,
};

export const GROUP_LABELS: Record<GroupSuitability, string> = {
  individual_only: "Individual only",
  small_group_friendly: "Small groups (2–4)",
  larger_group_friendly: "Larger groups (5+)",
  mixed: "Individual & groups",
  unknown: "Group fit unknown",
};

export const ACCESS_LABELS: Record<AccessRestriction, string> = {
  public: "Public access",
  msu_affiliation_required: "MSU ID / affiliation required",
  building_restricted: "Building / resident restricted",
  reservation_required: "Reservation required",
  staff_permission_required: "Staff permission required",
  temporarily_unavailable: "Temporarily unavailable",
  unknown: "Access rules unknown",
};

export const TRI_STATE_LABELS: Record<TriState, string> = {
  yes: "Yes",
  no: "No",
  unknown: "Unknown",
};

export const COORDINATE_ACCURACY_LABELS: Record<CoordinateAccuracy, string> = {
  verified_spot: "Verified spot pin",
  verified_entrance: "Verified entrance pin",
  building_centroid: "Building centroid (approximate indoor location)",
  approximate: "Approximate sample pin",
};

export type StudyVibeDefinition = {
  id: StudyVibe;
  emoji: string;
  label: string;
  description: string;
};

export const STUDY_VIBES: readonly StudyVibeDefinition[] = [
  {
    id: "lock_in",
    emoji: "🔒",
    label: "Lock in",
    description: "Quiet & solo focus",
  },
  {
    id: "casual_study",
    emoji: "☕",
    label: "Casual study",
    description: "Lounges & cafés",
  },
  {
    id: "group_work",
    emoji: "👥",
    label: "Group work",
    description: "Tables & team rooms",
  },
  {
    id: "somewhere_new",
    emoji: "🌿",
    label: "Somewhere new",
    description: "Beyond Library & Union",
  },
];

export const VIBE_LABELS: Record<StudyVibe, string> = {
  lock_in: "🔒 Lock in",
  casual_study: "☕ Casual study",
  group_work: "👥 Group work",
  somewhere_new: "🌿 Somewhere new",
};

export const DEFAULT_FILTERS: SpotFilters = {
  searchQuery: "",
  vibe: "all",
  campusArea: "all",
  spotType: "all",
  noise: "all",
  privacy: "all",
  groupSuitability: "all",
  occupancy: "any",
  hoursFilter: "all",
  stepFreeEntranceOnly: false,
  stepFreeRouteOnly: false,
  accessibleSeatingOnly: false,
  includeUnknown: false,
};
