import { SPOT_TYPE_LABELS } from "./constants";
import type {
  CurrentConditionSummary,
  ScheduleEvaluation,
  SpotFilters,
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

function matchesSearch(spot: StudySpot, rawQuery: string): boolean {
  const query = rawQuery.trim().toLowerCase();
  if (!query) return true;

  const haystack = [
    spot.name,
    spot.buildingName,
    spot.campusArea,
    spot.floorLabel,
    spot.roomOrArea,
    spot.description,
    SPOT_TYPE_LABELS[spot.spotType],
  ]
    .join(" ")
    .toLowerCase();

  return haystack.includes(query);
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
  return spots.filter((spot) => {
    if (!matchesSearch(spot, filters.searchQuery)) return false;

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
      if (
        status !== filters.hoursFilter &&
        !(filters.includeUnknown && status === "unknown")
      ) {
        return false;
      }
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
