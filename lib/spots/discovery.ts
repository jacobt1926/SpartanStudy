import { ACCESS_LABELS } from "./constants";
import type { ScheduleEvaluation, StudySpot } from "./types";

export type Origin = { latitude: number; longitude: number };

// Campus-scale straight-line estimate. Never imply a routed or accessible path.
export function distanceMetres(origin: Origin, spot: StudySpot) {
  const [lng, lat] = spot.lngLat;
  return 111320 * Math.hypot(
    lat - origin.latitude,
    (lng - origin.longitude) * Math.cos(lat * Math.PI / 180),
  );
}

export function walkMinutes(metres: number) {
  return metres < 5000 ? Math.max(1, Math.round(metres / 80)) : null;
}

export function orderSpots(
  matches: StudySpot[],
  schedules: Map<string, ScheduleEvaluation>,
  origin?: Origin,
) {
  const rank = { open: 0, unknown: 1, closed: 2 };
  const score = (spot: StudySpot) => origin
    ? distanceMetres(origin, spot)
    : rank[schedules.get(spot.id)?.status ?? "unknown"];
  // Stable ties preserve the curated catalog order. Never mutate the map's anchors.
  return [...matches].sort((a, b) => score(a) - score(b));
}

export function readSavedIds(json: string, catalog: StudySpot[]): string[] {
  const ids: unknown = JSON.parse(json);
  if (!Array.isArray(ids)) throw new Error("Invalid saved spots");
  const valid = new Set(catalog.map(spot => spot.id));
  return [...new Set(ids.filter((id): id is string => typeof id === "string" && valid.has(id)))];
}

/** Only public catalog fields belong in a share message. */
export function spotShareMessage(spot: StudySpot) {
  const [lng, lat] = spot.lngLat;
  const restricted = spot.access.filter(rule => rule !== "public").map(rule => ACCESS_LABELS[rule]);
  return [
    spot.name,
    [spot.buildingName, spot.floorLabel, spot.campus].join(" · "),
    ...restricted,
    spot.isSampleData ? "Sample location. Confirm hours and access before you go." : spot.accessDetails,
    spot.bookingUrl ?? "",
    `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`,
  ].filter(Boolean).join("\n");
}

export function scheduleHeadline(schedule: ScheduleEvaluation) {
  if (schedule.status !== "open") return schedule.label;
  if (schedule.studyWindowUncertain) return schedule.detail;
  if (schedule.studyMinutes !== undefined && schedule.studyMinutes < 30) {
    return schedule.studyMinutes === 0 ? "Closes in under 1 min" : `Closes in ${schedule.studyMinutes} min`;
  }
  return /^(Open until|Closes at|Open for)/.test(schedule.detail) ? schedule.detail : schedule.label;
}
