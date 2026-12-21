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

/** Maps a normalized floor label to a sortable vertical rank (lower levels < ground < numbered floors). */
function floorRank(label: string): number {
  const normalized = label.trim().toLowerCase();
  if (normalized.includes("lower") || normalized.includes("basement")) return -1;
  if (normalized === "ground" || normalized.startsWith("ground ")) return 0;
  const match = normalized.match(/^(\d+)(?:st|nd|rd|th)?\b/);
  if (match) return Number(match[1]);
  return Number.POSITIVE_INFINITY;
}

export function buildingFloors(spots: readonly StudySpot[]) {
  return [...new Set(spots.map(floorName))].sort((left, right) => {
    const leftRank = floorRank(left);
    const rightRank = floorRank(right);
    if (leftRank !== rightRank) return leftRank - rightRank;
    return left.localeCompare(right, undefined, { numeric: true });
  });
}
