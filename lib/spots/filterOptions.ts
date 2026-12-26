import {
  CAMPUS_AREAS,
  GROUP_LABELS,
  NOISE_DESCRIPTIONS,
  NOISE_LABELS,
  PRIVACY_DESCRIPTIONS,
  PRIVACY_LABELS,
  SPOT_TYPE_LABELS,
  STUDY_VIBES,
} from "./constants";
import type {
  CampusArea,
  GroupSuitability,
  NoiseLevel,
  PrivacyLevel,
  SpotFilters,
  SpotType,
} from "./types";

export type FilterOptionCategory =
  | "Vibe"
  | "Hours"
  | "Noise"
  | "Privacy"
  | "Group size"
  | "Spot type"
  | "Campus area"
  | "Occupancy"
  | "Accessibility"
  | "Unknown values";

export type FilterOptionItem = {
  id: string;
  category: FilterOptionCategory;
  label: string;
  emoji?: string;
  description: string;
  keywords: readonly string[];
  isActive: (filters: SpotFilters) => boolean;
  toggle: (filters: SpotFilters) => SpotFilters;
};

function normalizeSearchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[-_/]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function toggleEnumFilter<
  K extends "vibe" | "campusArea" | "spotType" | "noise" | "privacy" | "groupSuitability" | "hoursFilter",
>(key: K, value: SpotFilters[K]): Pick<FilterOptionItem, "isActive" | "toggle"> {
  return {
    isActive: (filters) => filters[key] === value,
    toggle: (filters) => ({
      ...filters,
      [key]: filters[key] === value ? "all" : value,
    }),
  };
}

function toggleBooleanFilter(
  key:
    | "stepFreeEntranceOnly"
    | "stepFreeRouteOnly"
    | "accessibleSeatingOnly"
    | "includeUnknown",
): Pick<FilterOptionItem, "isActive" | "toggle"> {
  return {
    isActive: (filters) => filters[key],
    toggle: (filters) => ({
      ...filters,
      [key]: !filters[key],
    }),
  };
}

const VIBE_KEYWORDS: Record<(typeof STUDY_VIBES)[number]["id"], readonly string[]> = {
  lock_in: ["vibe", "focus", "focused", "deep work", "solo", "quiet", "silent", "study", "carrel"],
  casual_study: ["vibe", "casual", "coffee", "cafe", "chill", "relaxed", "lounge", "armchair"],
  group_work: ["vibe", "group", "team", "friends", "collaborative", "collab", "meeting", "whiteboard"],
  somewhere_new: ["vibe", "new", "hidden gem", "explore", "fresh", "outdoor", "outside", "different"],
};

const CAMPUS_KEYWORDS: Record<Exclude<CampusArea, "Other / Unknown">, readonly string[]> = {
  "North Campus": ["north", "minskoff", "union", "grand river", "bogue"],
  "Central Campus": ["central", "main library", "library", "wells", "stem", "shaw"],
  "South Campus": ["south", "comm arts", "communication arts", "wilson", "trowbridge"],
  "East Campus": ["east"],
  "West Campus": ["west", "brody"],
};

const NOISE_KEYWORDS: Record<Exclude<NoiseLevel, "unknown">, readonly string[]> = {
  silent: ["silent", "no talking", "silent zone", "pin drop", "quietest"],
  quiet: ["quiet", "low noise", "focus", "carrel", "whisper"],
  conversational: ["conversational", "talking", "chat", "moderate", "lively"],
  loud: ["loud", "noisy", "busy"],
};

const PRIVACY_KEYWORDS: Record<Exclude<PrivacyLevel, "unknown">, readonly string[]> = {
  private: ["private", "enclosed", "door", "room", "alone"],
  semi_private: ["semi private", "partitioned", "secluded", "alcove", "carrel"],
  shared: ["shared", "lounge", "common"],
  open: ["open", "atrium", "commons", "unenclosed"],
};

const GROUP_KEYWORDS: Record<Exclude<GroupSuitability, "unknown">, readonly string[]> = {
  individual_only: ["individual", "solo", "alone", "one person", "1 person", "single"],
  small_group_friendly: ["small group", "2-4", "two", "three", "four", "partner", "pair"],
  larger_group_friendly: ["large group", "larger group", "5+", "big group", "team"],
  mixed: ["mixed", "individual and groups", "flexible", "both"],
};

const SPOT_TYPE_KEYWORDS: Record<Exclude<SpotType, "unknown">, readonly string[]> = {
  library_floor: ["library", "carrel", "books", "stacks", "floor"],
  study_room: ["study room", "room", "reservable", "bookable", "booking"],
  lounge: ["lounge", "armchair", "couch", "seating", "alcove"],
  cafe_area: ["cafe", "coffee", "food", "drink", "panera", "sparty"],
  classroom: ["classroom", "lecture", "desk"],
  outdoor: ["outdoor", "outside", "patio", "lawn", "fresh air", "sun"],
};

export const FILTER_OPTIONS: readonly FilterOptionItem[] = [
  ...STUDY_VIBES.map((vibe) => ({
    id: `vibe:${vibe.id}`,
    category: "Vibe" as const,
    label: vibe.label,
    emoji: vibe.emoji,
    description: vibe.description,
    keywords: VIBE_KEYWORDS[vibe.id],
    ...toggleEnumFilter("vibe", vibe.id),
  })),

  {
    id: "hours:open",
    category: "Hours",
    label: "Open now",
    description: "Currently open according to posted hours",
    keywords: ["open", "open now", "available", "hours", "now"],
    ...toggleEnumFilter("hoursFilter", "open"),
  },
  {
    id: "hours:hour",
    category: "Hours",
    label: "Open for 1+ hour",
    description: "Scheduled to stay open for at least an hour from now",
    keywords: ["open", "hour", "1h", "60 minutes", "session"],
    ...toggleEnumFilter("hoursFilter", "hour"),
  },
  {
    id: "hours:two_hours",
    category: "Hours",
    label: "Open for 2+ hours",
    description: "Scheduled to stay open for at least two hours from now",
    keywords: ["open", "two hours", "2h", "120 minutes", "session"],
    ...toggleEnumFilter("hoursFilter", "two_hours"),
  },
  {
    id: "hours:closed",
    category: "Hours",
    label: "Closed",
    description: "Currently closed spots",
    keywords: ["closed", "hours"],
    ...toggleEnumFilter("hoursFilter", "closed"),
  },

  ...(["silent", "quiet", "conversational", "loud"] as const).map((level) => ({
    id: `noise:${level}`,
    category: "Noise" as const,
    label: NOISE_LABELS[level],
    description: NOISE_DESCRIPTIONS[level],
    keywords: NOISE_KEYWORDS[level],
    ...toggleEnumFilter("noise", level),
  })),

  ...(["private", "semi_private", "shared", "open"] as const).map((privacy) => ({
    id: `privacy:${privacy}`,
    category: "Privacy" as const,
    label: PRIVACY_LABELS[privacy],
    description: PRIVACY_DESCRIPTIONS[privacy],
    keywords: PRIVACY_KEYWORDS[privacy],
    ...toggleEnumFilter("privacy", privacy),
  })),

  ...(
    [
      "individual_only",
      "small_group_friendly",
      "larger_group_friendly",
      "mixed",
    ] as const
  ).map((group) => ({
    id: `group:${group}`,
    category: "Group size" as const,
    label: GROUP_LABELS[group],
    description: "Filter by suitable group capacity",
    keywords: GROUP_KEYWORDS[group],
    ...toggleEnumFilter("groupSuitability", group),
  })),

  ...(
    [
      "library_floor",
      "study_room",
      "lounge",
      "cafe_area",
      "classroom",
      "outdoor",
    ] as const
  ).map((spotType) => ({
    id: `spotType:${spotType}`,
    category: "Spot type" as const,
    label: SPOT_TYPE_LABELS[spotType],
    description: "Type of study environment",
    keywords: SPOT_TYPE_KEYWORDS[spotType],
    ...toggleEnumFilter("spotType", spotType),
  })),

  ...CAMPUS_AREAS.filter(
    (area): area is Exclude<CampusArea, "Other / Unknown"> =>
      area !== "Other / Unknown",
  ).map((area) => ({
    id: `campus:${area}`,
    category: "Campus area" as const,
    label: area,
    description: "MSU campus zone",
    keywords: CAMPUS_KEYWORDS[area],
    ...toggleEnumFilter("campusArea", area),
  })),

  {
    id: "occupancy:empty_or_low",
    category: "Occupancy",
    label: "Empty or low occupancy",
    description: "Recent reports show plenty of seats",
    keywords: ["empty", "low occupancy", "unoccupied", "not busy", "plenty of seats", "free seats"],
    isActive: (filters) => filters.occupancy === "empty_or_low",
    toggle: (filters) => ({
      ...filters,
      occupancy: filters.occupancy === "empty_or_low" ? "any" : "empty_or_low",
    }),
  },
  {
    id: "occupancy:up_to_moderate",
    category: "Occupancy",
    label: "Up to moderate occupancy",
    description: "Empty, low, or moderate recent occupancy",
    keywords: ["moderate", "occupancy", "some seats", "available seats"],
    isActive: (filters) => filters.occupancy === "up_to_moderate",
    toggle: (filters) => ({
      ...filters,
      occupancy:
        filters.occupancy === "up_to_moderate" ? "any" : "up_to_moderate",
    }),
  },

  {
    id: "accessibility:stepFreeEntranceOnly",
    category: "Accessibility",
    label: "Step-free entrance",
    description: "Step-free building entry",
    keywords: ["step free", "step-free", "entrance", "wheelchair", "ramp", "accessibility", "barrier free"],
    ...toggleBooleanFilter("stepFreeEntranceOnly"),
  },
  {
    id: "accessibility:stepFreeRouteOnly",
    category: "Accessibility",
    label: "Step-free route to spot",
    description: "Step-free indoor route or elevator",
    keywords: ["step free", "step-free", "route", "elevator", "wheelchair", "accessibility"],
    ...toggleBooleanFilter("stepFreeRouteOnly"),
  },
  {
    id: "accessibility:accessibleSeatingOnly",
    category: "Accessibility",
    label: "Accessible seating / table",
    description: "Listed accessible seating or space",
    keywords: ["accessible", "seating", "table", "desk", "clearance", "wheelchair", "accessibility"],
    ...toggleBooleanFilter("accessibleSeatingOnly"),
  },

  {
    id: "unknown:includeUnknown",
    category: "Unknown values",
    label: "Include unknown values",
    description: "Keep spots with unverified attributes for active filters",
    keywords: ["unknown", "unverified", "include unknown"],
    ...toggleBooleanFilter("includeUnknown"),
  },
];

function scoreFilterOption(option: FilterOptionItem, query: string): number {
  const tokens = query.split(" ").filter(Boolean);
  if (tokens.length === 0) return 0;

  const label = normalizeSearchText(option.label);
  const category = normalizeSearchText(option.category);
  const description = normalizeSearchText(option.description);
  const keywords = option.keywords.map(normalizeSearchText);
  const combined = `${label} ${category} ${description} ${keywords.join(" ")}`;

  if (!tokens.every((token) => combined.includes(token))) {
    return -1;
  }

  if (label === query) return 100;
  if (label.startsWith(query)) return 90;
  if (label.includes(query)) return 75;
  if (keywords.some((kw) => kw === query)) return 65;
  if (keywords.some((kw) => kw.startsWith(query))) return 55;
  if (category.startsWith(query)) return 45;
  if (keywords.some((kw) => kw.includes(query))) return 35;
  return 20;
}

/**
 * Searches across all structured SpartanStudy filter options (vibes, hours, noise,
 * privacy, group size, spot type, campus area, occupancy, accessibility, unknowns).
 */
export function searchFilterOptions(rawQuery: string): FilterOptionItem[] {
  const query = normalizeSearchText(rawQuery);
  if (!query) return [];

  return FILTER_OPTIONS.map((option) => ({
    option,
    score: scoreFilterOption(option, query),
  }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.option);
}

/**
 * Returns every currently active filter option in display order so users can inspect
 * or clear individual active filters from summary strips.
 */
export function getActiveFilterChips(filters: SpotFilters): FilterOptionItem[] {
  return FILTER_OPTIONS.filter((option) => option.isActive(filters));
}
