import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createSampleObservations, defineStudySpot, studyspots } from "../../../data/spots";
import { DEFAULT_FILTERS } from "../constants";
import { buildingFloors, floorName, groupSpots } from "../buildings";
import { countActiveFilters, filterSpots } from "../filters";
import { getActiveFilterChips, searchFilterOptions } from "../filterOptions";
import { createObservationEvent, deriveCurrentCondition } from "../observations";
import { getDisplayPhotos, hasPhotoReference, selectPrimaryPhoto } from "../photos";
import { evaluateSpotSchedule, getSpotHoursBreakdown } from "../schedule";
import type { CurrentConditionSummary, ObservationEvent, ScheduleEvaluation } from "../types";

describe("building discovery", () => {
  it("keeps pins fixed and totals intact when filters hide the first spot", () => {
    const first = { ...studyspots[0], buildingId: "test", floorLabel: "2nd floor (West Wing)" };
    const second = { ...first, id: "second", floorLabel: "2nd floor (East Wing)" };
    const hidden = { ...first, id: "hidden", buildingId: "other" };
    const groups = groupSpots([first, second, hidden], [second]);
    assert.equal(groups.length, 1);
    assert.equal(groups[0].anchor, first);
    assert.deepEqual(groups[0].matches, [second]);
    assert.deepEqual(groups[0].spots, [first, second]);
    assert.equal(floorName(first), floorName(second));
    assert.deepEqual(
      buildingFloors([
        { ...studyspots[0], floorLabel: "3rd floor (B-Wing atrium)" },
        { ...studyspots[0], floorLabel: "2nd floor" },
        { ...studyspots[0], floorLabel: "2nd floor (East Wing)" },
      ]),
      ["2nd floor", "3rd floor"],
    );
    assert.deepEqual(
      buildingFloors([
        { ...studyspots[0], floorLabel: "2nd floor" },
        { ...studyspots[0], floorLabel: "Ground floor" },
        { ...studyspots[0], floorLabel: "1st floor (East Wing)" },
        { ...studyspots[0], floorLabel: "Lower level" },
      ]),
      ["Lower level", "Ground floor", "1st floor", "2nd floor"],
    );
  });

  it("keeps outdoor spots separate even with a shared building ID", () => {
    const lawn = { ...studyspots[0], spotType: "outdoor" as const };
    const catalog = [lawn, { ...lawn, id: "patio" }];
    assert.equal(groupSpots(catalog, catalog).length, 2);
    assert.deepEqual(groupSpots(catalog, []), []);
  });
});

describe("data/spots seed catalog", () => {
  it("provides unique IDs and safe unknown defaults via defineStudySpot", () => {
    const ids = new Set(studyspots.map((spot) => spot.id));
    assert.equal(ids.size, studyspots.length);
    assert.ok(studyspots.length >= 6);

    const minimal = defineStudySpot({
      id: "minimal-test",
      name: "Minimal Spot",
      buildingName: "Test Hall",
      lngLat: [-84.48, 42.73],
    });

    assert.equal(minimal.typicalNoise, "unknown");
    assert.equal(minimal.privacy, "unknown");
    assert.equal(minimal.hours.status, "unknown");
    assert.equal(minimal.accessibility.stepFreeEntrance, "unknown");
    assert.equal(minimal.verificationStatus, "sample_unverified");
    assert.equal(minimal.isSampleData, true);
    assert.equal(minimal.bookingUrl, null);
  });

  it("includes Minskoff Pavilion Study Rooms grouped with 2nd Floor Atrium Tables", () => {
    const atrium = studyspots.find((spot) => spot.id === "minskoff-2f-tables");
    const rooms = studyspots.find((spot) => spot.id === "minskoff-ground-study-rooms");
    assert.ok(atrium);
    assert.ok(rooms);
    assert.equal(atrium.buildingId, rooms.buildingId);
    assert.deepEqual(atrium.lngLat, rooms.lngLat);
    assert.deepEqual(atrium.hours, rooms.hours);
    assert.equal(rooms.spotType, "study_room");
    assert.equal(rooms.floorLabel, "Ground floor");
    assert.equal(rooms.typicalNoise, "conversational");
    assert.equal(rooms.privacy, "private");
    assert.equal(
      rooms.bookingUrl,
      "https://bookings.cloud.microsoft/book/MinskoffPavilion@msu.edu/",
    );
    assert.equal(selectPrimaryPhoto(atrium).asset, "minskoff-2f-atrium");
    assert.equal(selectPrimaryPhoto(rooms).asset, "minskoff-ground-study-rooms");
  });
});

describe("schedule evaluation", () => {
  const overnightSpot = defineStudySpot({
    id: "overnight-spot",
    name: "Overnight Library",
    buildingName: "Main Library",
    lngLat: [-84.4828, 42.7309],
    hours: {
      timezone: "America/Detroit",
      status: "scheduled",
      weekly: [
        // Monday (1): 07:30 -> 02:00 Tuesday
        { days: [1], openTime: "07:30", closeTime: "02:00" },
        // Tuesday (2): 07:30 -> 20:00
        { days: [2], openTime: "07:30", closeTime: "20:00" },
      ],
      exceptions: [
        {
          date: "2026-12-25",
          status: "closed",
          reason: "Winter holiday closure",
        },
      ],
      displaySummary: "Mon 7:30 AM–2:00 AM",
      source: "Test",
    },
  });

  it("never reports unknown or conflicting schedules as open", () => {
    const unknownSpot = defineStudySpot({
      id: "unknown-hours",
      name: "Unknown Hours Spot",
      buildingName: "Test Hall",
      lngLat: [-84.48, 42.73],
    });
    const res = evaluateSpotSchedule(unknownSpot, Date.parse("2026-12-14T15:00:00-05:00"));
    assert.equal(res.status, "unknown");

    const conflictingSpot = defineStudySpot({
      id: "conflict-hours",
      name: "Conflicting Hours Spot",
      buildingName: "Test Hall",
      lngLat: [-84.48, 42.73],
      hours: { status: "conflicting", displaySummary: "Conflicting sources" },
    });
    assert.equal(
      evaluateSpotSchedule(conflictingSpot, Date.parse("2026-12-14T15:00:00-05:00")).status,
      "unknown",
    );
  });

  it("handles overnight hours after midnight and holiday closures in America/Detroit", () => {
    // Monday 2026-12-14 at 23:30 EST -> open
    assert.equal(
      evaluateSpotSchedule(overnightSpot, Date.parse("2026-12-14T23:30:00-05:00")).status,
      "open",
    );
    // Tuesday 2026-12-15 at 01:15 EST (still Monday's overnight shift until 02:00) -> open
    assert.equal(
      evaluateSpotSchedule(overnightSpot, Date.parse("2026-12-15T01:15:00-05:00")).status,
      "open",
    );
    // Tuesday 2026-12-15 at 03:00 EST -> closed
    assert.equal(
      evaluateSpotSchedule(overnightSpot, Date.parse("2026-12-15T03:00:00-05:00")).status,
      "closed",
    );
    // Exception closure date
    const holiday = evaluateSpotSchedule(
      overnightSpot,
      Date.parse("2026-12-25T14:00:00-05:00"),
    );
    assert.equal(holiday.status, "closed");
    assert.equal(holiday.detail, "Winter holiday closure");
  });

  it("returns today's hours and the remaining 6 days in order for scheduled spots", () => {
    const wells = studyspots.find((spot) => spot.id === "wells-hall-b-alcove");
    assert.ok(wells);

    // Monday 2026-12-14 00:31 EST
    const mondayBreakdown = getSpotHoursBreakdown(
      wells,
      Date.parse("2026-12-14T00:31:00-05:00"),
    );
    assert.equal(mondayBreakdown.hasSchedule, true);
    assert.equal(mondayBreakdown.today.dayName, "Monday");
    assert.equal(mondayBreakdown.today.hoursText, "8:00 AM–1:00 PM");
    assert.equal(mondayBreakdown.today.isClosed, false);
    assert.deepEqual(
      mondayBreakdown.restOfWeek.map((entry) => [entry.dayName, entry.hoursText]),
      [
        ["Tuesday", "8:00 AM–1:00 PM"],
        ["Wednesday", "8:00 AM–1:00 PM"],
        ["Thursday", "8:00 AM–1:00 PM"],
        ["Friday", "8:00 AM–5:00 PM"],
        ["Saturday", "9:30 AM–5:30 PM"],
        ["Sunday", "11:30 AM–1:00 PM"],
      ],
    );

    // Friday 2026-12-18 14:00 EST
    const fridayBreakdown = getSpotHoursBreakdown(
      wells,
      Date.parse("2026-12-18T14:00:00-05:00"),
    );
    assert.equal(fridayBreakdown.hasSchedule, true);
    assert.equal(fridayBreakdown.today.dayName, "Friday");
    assert.equal(fridayBreakdown.today.hoursText, "8:00 AM–5:00 PM");
    assert.equal(fridayBreakdown.restOfWeek[0].dayName, "Saturday");
    assert.equal(fridayBreakdown.restOfWeek[0].hoursText, "9:30 AM–5:30 PM");
  });

  it("reflects holiday closures and unknown/conflicting schedules in hours breakdown", () => {
    // 2026-12-23 (Wednesday) -> 2026-12-25 (Friday) is in restOfWeek
    const preHoliday = getSpotHoursBreakdown(
      overnightSpot,
      Date.parse("2026-12-23T10:00:00-05:00"),
    );
    assert.equal(preHoliday.hasSchedule, true);
    assert.equal(preHoliday.today.dayName, "Wednesday");
    assert.equal(preHoliday.today.isClosed, true);
    const friday = preHoliday.restOfWeek.find((entry) => entry.dayName === "Friday");
    assert.ok(friday);
    assert.equal(friday.isClosed, true);
    assert.equal(friday.closedReason, "Winter holiday closure");

    const unknownSpot = defineStudySpot({
      id: "unknown-breakdown",
      name: "Unknown Spot",
      buildingName: "Test Hall",
      lngLat: [-84.48, 42.73],
    });
    const unknownBreakdown = getSpotHoursBreakdown(
      unknownSpot,
      Date.parse("2026-12-14T15:00:00-05:00"),
    );
    assert.equal(unknownBreakdown.hasSchedule, false);
    assert.equal(unknownBreakdown.restOfWeek.length, 0);
  });
});

describe("observation trust contract", () => {
  const spot = studyspots[0];
  const baseNow = Date.parse("2026-12-12T15:00:00Z");

  function makeObs(
    id: string,
    minutesAgo: number,
    contributorRef: string,
    occupancy: ObservationEvent["occupancy"],
  ): ObservationEvent {
    const res = createObservationEvent({
      spot,
      occupancy,
      noise: "quiet",
      contributorRef,
      observedAtMs: baseNow - minutesAgo * 60_000,
      nowMs: baseNow,
    });
    assert.equal(res.ok, true);
    return { ...res.event, id };
  }

  it("tracks recent, aging, and expired states while preserving last reported age", () => {
    const recent = deriveCurrentCondition(spot, [makeObs("1", 5, "c1", "low")], baseNow);
    assert.equal(recent.evidenceType, "reported");
    assert.equal(recent.freshness, "recent");
    assert.equal(recent.confidence, "low");
    assert.equal(recent.occupancy, "low");

    const aging = deriveCurrentCondition(spot, [makeObs("2", 18, "c1", "moderate")], baseNow);
    assert.equal(aging.evidenceType, "reported");
    assert.equal(aging.freshness, "aging");

    const expired = deriveCurrentCondition(spot, [makeObs("3", 40, "c1", "low")], baseNow);
    assert.equal(expired.evidenceType, "unknown");
    assert.equal(expired.occupancy, "unknown");
    assert.equal(expired.freshness, "expired");
    assert.equal(expired.lastReportedAgeMinutes, 40);
  });

  it("prevents self-corroboration and exposes substantial disagreement", () => {
    const sameContributor = deriveCurrentCondition(
      spot,
      [makeObs("a", 3, "same-user", "low"), makeObs("b", 7, "same-user", "low")],
      baseNow,
    );
    assert.equal(sameContributor.contributorCount, 1);
    assert.equal(sameContributor.confidence, "low");

    const independentAgree = deriveCurrentCondition(
      spot,
      [makeObs("c", 3, "user-1", "low"), makeObs("d", 7, "user-2", "low")],
      baseNow,
    );
    assert.equal(independentAgree.contributorCount, 2);
    assert.equal(independentAgree.confidence, "medium");

    const disputed = deriveCurrentCondition(
      spot,
      [makeObs("e", 3, "user-1", "low"), makeObs("f", 6, "user-2", "high")],
      baseNow,
    );
    assert.equal(disputed.hasDisagreement, true);
    assert.equal(disputed.evidenceType, "unknown");
    assert.equal(disputed.occupancy, "unknown");
  });

  it("rejects invalid observation timestamps and empty measurements", () => {
    const empty = createObservationEvent({
      spot,
      occupancy: null,
      noise: null,
      nowMs: baseNow,
    });
    assert.equal(empty.ok, false);

    const future = createObservationEvent({
      spot,
      occupancy: "low",
      noise: null,
      observedAtMs: baseNow + 5 * 60_000,
      nowMs: baseNow,
    });
    assert.equal(future.ok, false);

    const stalePublic = createObservationEvent({
      spot,
      occupancy: "low",
      noise: null,
      sourceClass: "student_report",
      observedAtMs: baseNow - 20 * 60_000,
      nowMs: baseNow,
    });
    assert.equal(stalePublic.ok, false);
  });
});

describe("filters", () => {
  it("excludes unknown values on hard filters unless includeUnknown is true", () => {
    const nowMs = Date.parse("2026-12-14T15:00:00-05:00"); // Monday 3 PM EST
    const observations = createSampleObservations(nowMs);
    const conditions = new Map<string, CurrentConditionSummary>();
    const schedules = new Map<string, ScheduleEvaluation>();

    for (const spot of studyspots) {
      conditions.set(spot.id, deriveCurrentCondition(spot, observations, nowMs));
      schedules.set(spot.id, evaluateSpotSchedule(spot, nowMs));
    }

    const strictAccessible = filterSpots(studyspots, conditions, schedules, {
      ...DEFAULT_FILTERS,
      accessibleSeatingOnly: true,
      includeUnknown: false,
    });
    assert.equal(
      strictAccessible.some((spot) => spot.id === "wells-hall-b-alcove"),
      false,
    );

    const withUnknown = filterSpots(studyspots, conditions, schedules, {
      ...DEFAULT_FILTERS,
      accessibleSeatingOnly: true,
      includeUnknown: true,
    });
    assert.equal(
      withUnknown.some((spot) => spot.id === "wells-hall-b-alcove"),
      true,
    );

    assert.equal(
      countActiveFilters({ ...DEFAULT_FILTERS, hoursFilter: "open", noise: "quiet" }),
      2,
    );
    assert.equal(
      countActiveFilters({ ...DEFAULT_FILTERS, hoursFilter: "closed" }),
      1,
    );

    const openOnly = filterSpots(studyspots, conditions, schedules, {
      ...DEFAULT_FILTERS,
      hoursFilter: "open",
    });
    assert.equal(
      openOnly.every((spot) => schedules.get(spot.id)?.status === "open"),
      true,
    );

    const closedOnly = filterSpots(studyspots, conditions, schedules, {
      ...DEFAULT_FILTERS,
      hoursFilter: "closed",
    });
    assert.equal(
      closedOnly.every((spot) => schedules.get(spot.id)?.status === "closed"),
      true,
    );
  });

  it("filters spots by study vibe and respects includeUnknown", () => {
    const nowMs = Date.parse("2026-12-14T15:00:00-05:00");
    const observations = createSampleObservations(nowMs);
    const conditions = new Map<string, CurrentConditionSummary>();
    const schedules = new Map<string, ScheduleEvaluation>();

    for (const spot of studyspots) {
      conditions.set(spot.id, deriveCurrentCondition(spot, observations, nowMs));
      schedules.set(spot.id, evaluateSpotSchedule(spot, nowMs));
    }

    const lockIn = filterSpots(studyspots, conditions, schedules, {
      ...DEFAULT_FILTERS,
      vibe: "lock_in",
    }).map((spot) => spot.id);
    assert.deepEqual(lockIn, [
      "msu-library-2w-quiet",
      "wells-hall-b-alcove",
      "brody-lower-study",
      "union-quiet-lounge",
    ]);

    const casual = filterSpots(studyspots, conditions, schedules, {
      ...DEFAULT_FILTERS,
      vibe: "casual_study",
    }).map((spot) => spot.id);
    assert.equal(casual.includes("comm-arts-atrium"), true);
    assert.equal(casual.includes("union-heritage-lounge"), true);
    assert.equal(casual.includes("brody-lower-study"), false);

    const groupWork = filterSpots(studyspots, conditions, schedules, {
      ...DEFAULT_FILTERS,
      vibe: "group_work",
    }).map((spot) => spot.id);
    assert.equal(groupWork.includes("stem-2f-atrium"), true);
    assert.equal(groupWork.includes("minskoff-ground-study-rooms"), true);
    assert.equal(groupWork.includes("msu-library-2w-quiet"), false);
    assert.equal(groupWork.includes("brody-lower-study"), false);

    const somewhereNew = filterSpots(studyspots, conditions, schedules, {
      ...DEFAULT_FILTERS,
      vibe: "somewhere_new",
    }).map((spot) => spot.id);
    assert.equal(somewhereNew.includes("msu-library-2w-quiet"), false);
    assert.equal(somewhereNew.includes("union-heritage-lounge"), false);
    assert.equal(somewhereNew.includes("wells-hall-discombobulator"), true);
    assert.equal(somewhereNew.includes("brody-lower-study"), true);

    const outdoorLibrary = defineStudySpot({
      id: "lib-outdoor-patio",
      name: "Main Library — Outdoor Patio",
      buildingName: "Main Library",
      buildingId: "main-library",
      spotType: "outdoor",
      lngLat: [-84.4828, 42.7309],
    });
    const minimalUnknown = defineStudySpot({
      id: "minimal-unknown",
      name: "Minimal Spot",
      buildingName: "Test Hall",
      lngLat: [-84.48, 42.73],
    });

    assert.equal(
      filterSpots([outdoorLibrary], conditions, schedules, {
        ...DEFAULT_FILTERS,
        vibe: "somewhere_new",
      }).length,
      1,
    );
    assert.equal(
      filterSpots([minimalUnknown], conditions, schedules, {
        ...DEFAULT_FILTERS,
        vibe: "lock_in",
        includeUnknown: false,
      }).length,
      0,
    );
    assert.equal(
      filterSpots([minimalUnknown], conditions, schedules, {
        ...DEFAULT_FILTERS,
        vibe: "lock_in",
        includeUnknown: true,
      }).length,
      1,
    );
    assert.equal(
      countActiveFilters({ ...DEFAULT_FILTERS, vibe: "lock_in" }),
      1,
    );
  });

  it("searches filter options and toggles active filter chips", () => {
    const quietResults = searchFilterOptions("quiet");
    assert.ok(quietResults.length > 0);
    assert.equal(quietResults[0].id, "noise:quiet");

    const cafeResults = searchFilterOptions("cafe");
    assert.equal(cafeResults.some((item) => item.id === "spotType:cafe_area"), true);

    const stepFreeResults = searchFilterOptions("step free");
    assert.equal(
      stepFreeResults.some((item) => item.id === "accessibility:stepFreeEntranceOnly"),
      true,
    );

    const lockInResults = searchFilterOptions("lock in");
    assert.equal(lockInResults[0].id, "vibe:lock_in");

    let next = lockInResults[0].toggle(DEFAULT_FILTERS);
    next = quietResults[0].toggle(next);
    assert.equal(next.vibe, "lock_in");
    assert.equal(next.noise, "quiet");

    const activeChips = getActiveFilterChips(next);
    assert.deepEqual(
      activeChips.map((chip) => chip.id),
      ["vibe:lock_in", "noise:quiet"],
    );

    next = lockInResults[0].toggle(next);
    assert.equal(next.vibe, "all");
  });
});

describe("spot photos", () => {
  it("recognizes URL and local asset references while ignoring blank entries", () => {
    assert.equal(
      hasPhotoReference({
        url: "https://example.com/spot.jpg",
        alt: "Remote photo",
        caption: "Main entrance",
        status: "verified",
      }),
      true,
    );
    assert.equal(
      hasPhotoReference({
        asset: "msu-library-2w-quiet",
        alt: "Bundled key photo",
        caption: "West carrels",
        status: "verified",
      }),
      true,
    );
    assert.equal(
      hasPhotoReference({
        asset: 42,
        alt: "Numeric asset ID",
        caption: "Atrium",
        status: "verified",
      }),
      true,
    );
    assert.equal(
      hasPhotoReference({
        url: "   ",
        alt: "Empty URL",
        caption: "Placeholder",
        status: "placeholder",
      }),
      false,
    );
  });

  it("drops placeholders when media exists and prefers verified photos first", () => {
    const spotWithMixedPhotos = defineStudySpot({
      id: "photo-spot",
      name: "Photo Spot",
      buildingName: "Test Hall",
      lngLat: [-84.48, 42.73],
      photos: [
        {
          alt: "Placeholder",
          caption: "Pending",
          status: "placeholder",
        },
        {
          url: "https://example.com/unverified.jpg",
          alt: "Unverified photo",
          caption: "Draft",
          status: "placeholder",
        },
        {
          asset: "test-hall-interior",
          alt: "Verified interior",
          caption: "Quiet seating area",
          status: "verified",
        },
      ],
    });

    const display = getDisplayPhotos(spotWithMixedPhotos);
    assert.equal(display.length, 2);
    assert.equal(display[0].status, "verified");
    assert.equal(display[0].asset, "test-hall-interior");
    assert.equal(selectPrimaryPhoto(spotWithMixedPhotos).asset, "test-hall-interior");
  });

  it("synthesizes a fallback placeholder when a spot has an empty photos array", () => {
    const emptyPhotosSpot = defineStudySpot({
      id: "empty-photos",
      name: "Empty Photos Spot",
      buildingName: "Test Hall",
      lngLat: [-84.48, 42.73],
      photos: [],
    });

    const display = getDisplayPhotos(emptyPhotosSpot);
    assert.equal(display.length, 1);
    assert.equal(display[0].status, "placeholder");
    assert.equal(selectPrimaryPhoto(emptyPhotosSpot).alt, "Empty Photos Spot placeholder image");
  });
});
