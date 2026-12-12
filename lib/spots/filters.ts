import { SPOT_TYPE_LABELS } from "./constants";
import type {
  CurrentConditionSummary,
  ScheduleEvaluation,
  SpotFilters,
  StudySpot,
} from "./types";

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
      !matchesExactOrUnknown(filters.outlets, spot.outlets, filters.includeUnknown)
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

    if (filters.openNow) {
      const schedule = schedulesById.get(spot.id);
      const status = schedule?.status ?? "unknown";
      if (status !== "open" && !(filters.includeUnknown && status === "unknown")) {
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
  if (filters.campusArea !== "all") count += 1;
  if (filters.spotType !== "all") count += 1;
  if (filters.noise !== "all") count += 1;
  if (filters.privacy !== "all") count += 1;
  if (filters.outlets !== "all") count += 1;
  if (filters.groupSuitability !== "all") count += 1;
  if (filters.occupancy !== "any") count += 1;
  if (filters.openNow) count += 1;
  if (filters.stepFreeEntranceOnly) count += 1;
  if (filters.stepFreeRouteOnly) count += 1;
  if (filters.accessibleSeatingOnly) count += 1;
  if (filters.includeUnknown) count += 1;
  return count;
}
