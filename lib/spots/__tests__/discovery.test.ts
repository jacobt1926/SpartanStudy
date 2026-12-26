import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { studyspots } from "../../../data/spots";
import { DEFAULT_FILTERS } from "../constants";
import { distanceMetres, orderSpots, readSavedIds, scheduleHeadline, spotShareMessage, walkMinutes } from "../discovery";
import { getActiveFilterChips } from "../filterOptions";
import { filterSpots } from "../filters";
import { createObservationEvent, getExplorerCondition } from "../observations";
import { evaluateStudyWindow } from "../schedule";
import type { NoiseLevel, OccupancyLevel, ScheduleEvaluation, SpotHours } from "../types";

const [first, second, third] = studyspots;

describe("saved spots and ranking", () => {
  it("restores known bookmarks once and in order, ignoring stale IDs", () => {
    const raw = JSON.stringify([second.id, null, "removed", first.id, second.id, 4]);
    assert.deepEqual(readSavedIds(raw, studyspots), [second.id, first.id]);
    assert.throws(() => readSavedIds("{}", studyspots));
    assert.throws(() => readSavedIds("[", studyspots));
  });

  it("shares the public destination with access context and no device origin", () => {
    const message = spotShareMessage({ ...first, access: ["reservation_required"] });
    assert.ok(message.includes(first.name));
    assert.ok(message.includes(first.floorLabel));
    assert.ok(message.includes("Reservation required"));
    assert.ok(message.includes("Sample location"));
    assert.ok(message.endsWith(`query=${first.lngLat[1]},${first.lngLat[0]}`));
    assert.ok(!message.includes("origin="));
  });

  it("puts open spots first and sorts by distance only when requested", () => {
    const spots = [first, second, third];
    const schedules = new Map<string, ScheduleEvaluation>([
      [first.id, { status: "closed", label: "", detail: "" }],
      [third.id, { status: "open", label: "", detail: "" }],
    ]);
    assert.deepEqual(orderSpots(spots, schedules), [third, second, first]);
    const [longitude, latitude] = second.lngLat;
    const origin = { latitude, longitude };
    assert.equal(orderSpots(spots, schedules, origin)[0], second);
    assert.equal(distanceMetres(origin, second), 0);
    assert.equal(walkMinutes(0), 1);
    assert.equal(walkMinutes(320), 4);
    assert.equal(walkMinutes(5000), null);
    assert.deepEqual(spots, [first, second, third]);
  });
});

describe("personal check-ins", () => {
  const now = Date.parse("2026-12-14T12:00:00-05:00");
  function report(occupancy: OccupancyLevel | null, noise: NoiseLevel | null, age = 0) {
    const result = createObservationEvent({
      spot: first, occupancy, noise, sourceClass: "student_report",
      contributorRef: "me", nowMs: now - age * 60_000,
    });
    if (!result.ok) throw Error(result.error);
    return result.event;
  }

  it("never treats a demo report as corroborating or contradicting a real person", () => {
    const demo = { ...report("full", "loud"), contributorRef: "demo", isSampleData: true };
    assert.equal(getExplorerCondition(first, [], [demo], now).source, "sample");
    const result = getExplorerCondition(first, [report("low", null)], [demo], now);
    assert.equal(result.source, "personal");
    assert.equal(result.occupancy, "low");
    assert.equal(result.noise, "unknown");
    assert.equal(result.contributorCount, 1);
    assert.equal(result.hasDisagreement, false);
  });

  it("expires partial measurements independently, without refreshing an old seat count", () => {
    const events = [report(null, "quiet"), report("moderate", null, 30)];
    const current = getExplorerCondition(first, events, [], now);
    assert.equal(current.noise, "quiet");
    assert.equal(current.occupancy, "moderate");
    assert.equal(current.freshness, "aging");
    const later = getExplorerCondition(first, events, [], now + 1000);
    assert.equal(later.noise, "quiet");
    assert.equal(later.occupancy, "unknown");
    assert.equal(getExplorerCondition(first, events, [], now + 31 * 60_000).freshness, "expired");
  });
});

describe("study session length", () => {
  function at(time: string, weekly: SpotHours["weekly"], exceptions: SpotHours["exceptions"] = []) {
    const spot = { ...first, hours: { ...first.hours, weekly, exceptions } };
    return evaluateStudyWindow(spot, Date.parse(time));
  }
  const monday = "2026-12-14T";
  const shifts: SpotHours["weekly"] = [
    { days: [1], openTime: "09:00", closeTime: "12:00" },
    { days: [1], openTime: "12:01", closeTime: "14:00" },
  ];

  it("catches a one-minute gap, includes exact fits and excludes partial minutes", () => {
    const oneHour = at(monday + "11:00:00-05:00", shifts);
    assert.equal(oneHour.studyMinutes, 60);
    assert.equal(at(monday + "11:00:01-05:00", shifts).studyMinutes, 59);
    assert.equal(at(monday + "10:00:00-05:00", shifts).studyMinutes, 120);
    assert.equal(scheduleHeadline(at(monday + "11:50:00-05:00", shifts)), "Closes in 10 min");
    assert.equal(scheduleHeadline(at(monday + "11:59:05-05:00", shifts)), "Closes in under 1 min");
    const schedules = new Map([[first.id, oneHour]]);
    const filters = { ...DEFAULT_FILTERS, hoursFilter: "hour" as const };
    assert.equal(filterSpots([first], new Map(), schedules, filters).length, 1);
    assert.equal(filterSpots([first], new Map(), schedules, { ...filters, hoursFilter: "two_hours" }).length, 0);
    assert.deepEqual(getActiveFilterChips(filters)[0].toggle(filters), DEFAULT_FILTERS);
  });

  it("handles adjacent intervals, midnight closures and modified hours", () => {
    const adjacent = at(monday + "11:00:00-05:00", [
      shifts[0], { ...shifts[1], openTime: "12:00" },
    ]);
    assert.equal(adjacent.studyMinutes, 120);
    assert.equal(scheduleHeadline(adjacent), "Closes at 2:00 PM");
    const overnight: SpotHours["weekly"] = [{ days: [1], openTime: "20:00", closeTime: "02:00" }];
    const start = monday + "23:30:00-05:00";
    assert.equal(at(start, overnight).studyMinutes, 120);
    const continuation = at(start, [...overnight, { days: [2], openTime: "00:00", closeTime: "24:00" }]);
    assert.equal(scheduleHeadline(continuation), "Open for 2+ hours");
    const date = "2026-12-15";
    const uncertain = at(monday + "23:50:00-05:00", overnight, [
      { date, status: "modified", reason: "Closing time TBD" },
    ]);
    assert.equal(uncertain.studyMinutes, 10);
    assert.equal(scheduleHeadline(uncertain), "Hours unconfirmed after 12:00 AM");
    assert.equal(at(start, overnight, [{ date, status: "closed", reason: "Break" }]).studyMinutes, 30);
    assert.equal(at(start, overnight, [
      { date, status: "modified", openTime: "10:00", closeTime: "12:00", reason: "Late start" },
    ]).studyMinutes, 30);
  });

  it("uses elapsed time during daylight saving changes", () => {
    const overnight: SpotHours["weekly"] = [{ days: [6], openTime: "21:00", closeTime: "04:00" }];
    assert.equal(at("2026-03-08T01:30:00-05:00", overnight).studyMinutes, 90);
    assert.equal(at("2026-11-01T01:30:00-04:00", [{ ...overnight[0], closeTime: "02:00" }]).studyMinutes, 90);
  });
});
