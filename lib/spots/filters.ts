import { NOISE_LABELS, SPOT_TYPE_LABELS } from "./constants";
import type {
  CurrentConditionSummary,
  ScheduleEvaluation,
  SpotFilters,
  SpotType,
  StudySpot,
  StudyVibe,
} from "./types";

const CLASSIC_HUB_BUILDING_IDS = new Set(["main-library", "msu-union"]);

function matchesVibe(
  spot: StudySpot,
  vibe: StudyVibe | "all",
  includeUnknown: boolean,
): boolean {
  if (vibe === "all") return true;

  switch (vibe) {
    case "lock_in": {
      const quietEnough =
        spot.typicalNoise === "silent" ||
        spot.typicalNoise === "quiet" ||
        (includeUnknown && spot.typicalNoise === "unknown");
      const focusedSetting =
        spot.privacy === "private" ||
        spot.privacy === "semi_private" ||
        spot.groupSuitability === "individual_only" ||
        spot.spotType === "library_floor" ||
        (includeUnknown &&
          (spot.privacy === "unknown" || spot.groupSuitability === "unknown"));
      return quietEnough && focusedSetting;
    }

    case "casual_study": {
      if (spot.spotType === "cafe_area") {
        return spot.typicalNoise !== "loud";
      }
      const casualType =
        spot.spotType === "lounge" ||
        spot.spotType === "library_floor" ||
        (includeUnknown && spot.spotType === "unknown");
      const casualNoise =
        spot.typicalNoise === "quiet" ||
        spot.typicalNoise === "conversational" ||
        (includeUnknown && spot.typicalNoise === "unknown");
      const casualPrivacy =
        spot.privacy === "open" ||
        spot.privacy === "shared" ||
        (includeUnknown && spot.privacy === "unknown");
      return casualType && casualNoise && casualPrivacy;
    }

    case "group_work": {
      if (spot.postedQuietRule === "silent_zone") {
        return false;
      }
      return (
        spot.groupSuitability === "small_group_friendly" ||
        spot.groupSuitability === "larger_group_friendly" ||
        spot.groupSuitability === "mixed" ||
        (spot.spotType === "study_room" &&
          (spot.typicalNoise === "conversational" ||
            (includeUnknown && spot.typicalNoise === "unknown"))) ||
        (includeUnknown && spot.groupSuitability === "unknown")
      );
    }

    case "somewhere_new": {
      return (
        spot.spotType === "outdoor" ||
        (!CLASSIC_HUB_BUILDING_IDS.has(spot.buildingId) &&
          (spot.buildingId !== "" || includeUnknown))
      );
    }
  }
}

function matchesExactOrUnknown<T extends string>(
  selected: T | "all",
  actual: T,
  includeUnknown: boolean,
): boolean {
  if (selected === "all") return true;
  if (actual === selected) return true;
  return includeUnknown && actual === "unknown";
}

const BUILDING_SEARCH_ALIASES: Record<string, string> = {
  "main-library": "msu lib",
  "stem-teaching-learning-facility": "building",
  "edward-j-minskoff-pavilion": "broad college",
  "msu-union": "student",
  "communication-arts-sciences": "cas comm arts commarts com arts comarts",
};

const SPOT_TYPE_SEARCH_ALIASES: Partial<Record<SpotType, string>> = {
  cafe_area: "coffee",
  outdoor: "outside",
};

const FLOOR_NUMBER_WORDS = [
  "", "first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth",
];

function normalizeSearchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function tokenizeSearchText(value: string): string[] {
  const normalized = normalizeSearchText(value);
  return normalized ? normalized.split(" ") : [];
}

function singularizeToken(token: string): string {
  if (token.length > 4 && token.endsWith("ies")) {
    return `${token.slice(0, -3)}y`;
  }
  if (
    token.length > 4 &&
    /(?:ches|shes|sses|xes|zes)$/.test(token)
  ) {
    return token.slice(0, -2);
  }
  if (token.length > 3 && token.endsWith("s") && !token.endsWith("ss")) {
    return token.slice(0, -1);
  }
  return token;
}

function getFloorSearchAliases(floorLabel: string): string[] {
  const primary = normalizeSearchText(floorLabel.split("(")[0] ?? floorLabel);
  const full = normalizeSearchText(floorLabel);
  const aliases: string[] = [];

  const numberedMatch = primary.match(/^(\d+)(?:st|nd|rd|th)?\b/);
  if (numberedMatch) {
    const num = Number(numberedMatch[1]);
    const word = FLOOR_NUMBER_WORDS[num];
    aliases.push(
      `${num}`,
      `${num}f`,
      `${num}fl`,
      `fl${num}`,
      "fl",
      "floor",
      "level",
    );
    if (word) {
      aliases.push(word);
    }
    if (/\bwest\b/.test(full)) aliases.push(`${num}w`);
    if (/\beast\b/.test(full)) aliases.push(`${num}e`);
    if (/\bnorth\b/.test(full)) aliases.push(`${num}n`);
    if (/\bsouth\b/.test(full)) aliases.push(`${num}s`);
  }

  if (/\bground\b/.test(primary)) {
    aliases.push("ground", "gf", "floor", "level", "fl");
  }

  if (/\blower\b/.test(primary) || /\bbasement\b/.test(primary)) {
    aliases.push("lower", "basement", "ll", "level", "floor", "fl");
  }

  return aliases;
}

function matchesSearch(spot: StudySpot, tokens: string[]): boolean {
  if (!tokens.length) return true;
  const names = tokenizeSearchText([
    spot.name, spot.buildingName, BUILDING_SEARCH_ALIASES[spot.buildingId],
    spot.campusArea, spot.floorLabel, spot.roomOrArea,
    SPOT_TYPE_LABELS[spot.spotType], SPOT_TYPE_SEARCH_ALIASES[spot.spotType],
    spot.typicalNoise === "unknown" ? "" : NOISE_LABELS[spot.typicalNoise],
    ...getFloorSearchAliases(spot.floorLabel),
  ].join(" "));
  const words = [...names, ...tokenizeSearchText(spot.description)];
  // Complete words can match across fields. While typing, also allow the
  // last word to be an unfinished prefix. Keep short prefixes out of prose.
  return tokens.every((token, index) => {
    const singular = singularizeToken(token);
    if (words.some(word => singularizeToken(word) === singular)) return true;
    if (index !== tokens.length - 1 || !/^[a-z]/.test(token)) return false;
    return (token.length < 3 ? names : words).some(word => word.startsWith(token));
  });
}

function matchesOccupancy(
  filter: SpotFilters["occupancy"],
  condition: CurrentConditionSummary | undefined,
  includeUnknown: boolean,
): boolean {
  if (filter === "any") return true;
  const level = condition?.occupancy ?? "unknown";
  if (level === "unknown") return includeUnknown;
  if (filter === "empty_or_low") {
    return level === "empty" || level === "low";
  }
  return level === "empty" || level === "low" || level === "moderate";
}

function matchesTriStateFilter(
  required: boolean,
  value: "yes" | "no" | "unknown",
  includeUnknown: boolean,
): boolean {
  if (!required) return true;
  if (value === "yes") return true;
  return includeUnknown && value === "unknown";
}

/**
 * Applies Phase 1 search and hard filters cleanly across map and list views.
 * Per DEV_SPEC.md section 7, hard filters exclude "unknown" values unless `includeUnknown` is enabled.
 */
export function filterSpots(
  spots: StudySpot[],
  conditionsById: Map<string, CurrentConditionSummary>,
  schedulesById: Map<string, ScheduleEvaluation>,
  filters: SpotFilters,
): StudySpot[] {
  const query = tokenizeSearchText(filters.searchQuery);
  return spots.filter((spot) => {
    if (!matchesSearch(spot, query)) return false;

    if (!matchesVibe(spot, filters.vibe, filters.includeUnknown)) return false;

    if (
      filters.campusArea !== "all" &&
      spot.campusArea !== filters.campusArea &&
      !(filters.includeUnknown && spot.campusArea === "Other / Unknown")
    ) {
      return false;
    }

    if (
      !matchesExactOrUnknown(filters.spotType, spot.spotType, filters.includeUnknown)
    ) {
      return false;
    }

    if (
      !matchesExactOrUnknown(filters.noise, spot.typicalNoise, filters.includeUnknown)
    ) {
      return false;
    }

    if (
      !matchesExactOrUnknown(filters.privacy, spot.privacy, filters.includeUnknown)
    ) {
      return false;
    }

    if (
      !matchesExactOrUnknown(
        filters.groupSuitability,
        spot.groupSuitability,
        filters.includeUnknown,
      )
    ) {
      return false;
    }

    if (
      !matchesOccupancy(
        filters.occupancy,
        conditionsById.get(spot.id),
        filters.includeUnknown,
      )
    ) {
      return false;
    }

    if (filters.hoursFilter !== "all") {
      const schedule = schedulesById.get(spot.id);
      const status = schedule?.status ?? "unknown";
      const minimum = filters.hoursFilter === "hour" ? 60 : filters.hoursFilter === "two_hours" ? 120 : 0;
      const matches = minimum
        ? status === "open" && (schedule?.studyMinutes ?? 0) >= minimum
        : status === filters.hoursFilter;
      if (!matches && !(filters.includeUnknown && status === "unknown")) return false;
    }

    if (
      !matchesTriStateFilter(
        filters.stepFreeEntranceOnly,
        spot.accessibility.stepFreeEntrance,
        filters.includeUnknown,
      )
    ) {
      return false;
    }

    if (
      !matchesTriStateFilter(
        filters.stepFreeRouteOnly,
        spot.accessibility.stepFreeRoute,
        filters.includeUnknown,
      )
    ) {
      return false;
    }

    if (
      !matchesTriStateFilter(
        filters.accessibleSeatingOnly,
        spot.accessibility.accessibleSeating,
        filters.includeUnknown,
      )
    ) {
      return false;
    }

    return true;
  });
}

export function countActiveFilters(filters: SpotFilters): number {
  let count = 0;
  if (filters.vibe !== "all") count += 1;
  if (filters.campusArea !== "all") count += 1;
  if (filters.spotType !== "all") count += 1;
  if (filters.noise !== "all") count += 1;
  if (filters.privacy !== "all") count += 1;
  if (filters.groupSuitability !== "all") count += 1;
  if (filters.occupancy !== "any") count += 1;
  if (filters.hoursFilter !== "all") count += 1;
  if (filters.stepFreeEntranceOnly) count += 1;
  if (filters.stepFreeRouteOnly) count += 1;
  if (filters.accessibleSeatingOnly) count += 1;
  if (filters.includeUnknown) count += 1;
  return count;
}
