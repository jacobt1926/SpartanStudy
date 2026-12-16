import type { StudySpot } from "./types";

export type SpotGroup = {
  id: string;
  anchor: StudySpot;
  spots: StudySpot[];
  matches: StudySpot[];
};

export function groupId(spot: StudySpot) {
  return spot.spotType === "outdoor" || !spot.buildingId
    ? `spot:${spot.id}`
    : `building:${spot.buildingId}`;
}

export function groupSpots(catalog: StudySpot[], filtered: StudySpot[]) {
  const groups = new Map<string, SpotGroup>();
  for (const spot of catalog) {
    const id = groupId(spot);
    if (!groups.has(id)) {
      groups.set(id, { id, anchor: spot, spots: [], matches: [] });
    }
    groups.get(id)!.spots.push(spot);
  }
  for (const spot of filtered) groups.get(groupId(spot))?.matches.push(spot);
  return [...groups.values()].filter((group) => group.matches.length > 0);
}

export function floorName(spot: StudySpot) {
  return spot.floorLabel.replace(/\s+\([^)]*\)$/, "");
}

export function buildingFloors(spots: readonly StudySpot[]) {
  return [...new Set(spots.map(floorName))].sort((left, right) =>
    left.localeCompare(right, undefined, { numeric: true }),
  );
}
