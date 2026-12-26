import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { defineStudySpot } from "../../../data/spots";
import {
  evaluateSpotSchedule,
  formatTime12h,
  getLocalDateParts,
  getSpotHoursBreakdown,
} from "../schedule";

function makeScheduledSpot(
  overrides: NonNullable<Parameters<typeof defineStudySpot>[0]["hours"]>,
) {
  return defineStudySpot({
    id: "schedule-edge-test",
    name: "Test Study Space",
    buildingName: "Test Hall",
    lngLat: [-84.48, 42.73],
    hours: {
      timezone: "America/Detroit",
      status: "scheduled",
      weekly: [{ days: [0, 1, 2, 3, 4, 5, 6], openTime: "07:00", closeTime: "22:00" }],
      exceptions: [],
      displaySummary: "Daily 7:00 AM–10:00 PM",
      source: "Unit test",
      ...overrides,
    },
  });
}

describe("schedule exceptions", () => {
  it("uses modified exception hours and reason when outside modified window", () => {
    const spot = makeScheduledSpot({
      exceptions: [
        {
          date: "2026-12-24",
          status: "modified",
          openTime: "08:00",
          closeTime: "14:00",
          reason: "Shortened holiday hours",
        },
      ],
    });

    const during = evaluateSpotSchedule(spot, Date.parse("2026-12-24T10:00:00-05:00"));
    assert.deepEqual(during, {
      status: "open",
      label: "Open now",
      detail: "Closes at 2:00 PM",
    });

    const after = evaluateSpotSchedule(spot, Date.parse("2026-12-24T15:00:00-05:00"));
    assert.deepEqual(after, {
      status: "closed",
      label: "Closed now",
      detail: "Shortened holiday hours",
    });

    const breakdown = getSpotHoursBreakdown(spot, Date.parse("2026-12-24T15:00:00-05:00"));
    assert.equal(breakdown.hasSchedule, true);
    assert.equal(breakdown.today.hoursText, "8:00 AM–2:00 PM");
    assert.equal(breakdown.today.isClosed, false);
  });

  it("falls back to formatted modified hours when modified exception reason is blank", () => {
    const spot = makeScheduledSpot({
      exceptions: [
        {
          date: "2026-12-24",
          status: "modified",
          openTime: "09:00",
          closeTime: "12:00",
          reason: "   ",
        },
      ],
    });

    const after = evaluateSpotSchedule(spot, Date.parse("2026-12-24T15:00:00-05:00"));
    assert.deepEqual(after, {
      status: "closed",
      label: "Closed now",
      detail: "9:00 AM–12:00 PM",
    });
  });

  it("treats modified exceptions with missing or invalid times as unknown", () => {
    const missingTimes = makeScheduledSpot({
      exceptions: [
        {
          date: "2026-12-24",
          status: "modified",
          reason: "Hours TBD",
        },
      ],
    });

    assert.deepEqual(
      evaluateSpotSchedule(missingTimes, Date.parse("2026-12-24T10:00:00-05:00")),
      { status: "unknown", label: "Hours unknown", detail: "Hours TBD" },
    );
    const missingBreakdown = getSpotHoursBreakdown(
      missingTimes,
      Date.parse("2026-12-24T10:00:00-05:00"),
    );
    assert.equal(missingBreakdown.hasSchedule, true);
    assert.equal(missingBreakdown.today.isClosed, false);
    assert.equal(missingBreakdown.today.hoursText, "Hours unknown (Hours TBD)");

    for (const [openTime, closeTime] of [
      ["9:00", "17:00"],
      ["25:00", "17:00"],
      ["24:00", "02:00"],
    ] as const) {
      const invalidTimes = makeScheduledSpot({
        exceptions: [
          {
            date: "2026-12-24",
            status: "modified",
            openTime,
            closeTime,
            reason: "Malformed update",
          },
        ],
      });
      assert.equal(
        evaluateSpotSchedule(invalidTimes, Date.parse("2026-12-24T10:00:00-05:00")).status,
        "unknown",
      );
      const breakdown = getSpotHoursBreakdown(
        invalidTimes,
        Date.parse("2026-12-24T10:00:00-05:00"),
      );
      assert.equal(breakdown.hasSchedule, true);
      assert.equal(breakdown.today.isClosed, false);
      assert.equal(breakdown.today.hoursText, "Hours unknown (Malformed update)");
    }
  });

  it("handles 24-hour modified exceptions with exception detail", () => {
    const spot = makeScheduledSpot({
      exceptions: [
        {
          date: "2026-12-14",
          status: "modified",
          openTime: "00:00",
          closeTime: "24:00",
          reason: "Extended finals opening",
        },
      ],
    });

    assert.deepEqual(evaluateSpotSchedule(spot, Date.parse("2026-12-14T03:00:00-05:00")), {
      status: "open",
      label: "Open 24 hours",
      detail: "Extended finals opening",
    });
    const breakdown = getSpotHoursBreakdown(spot, Date.parse("2026-12-14T03:00:00-05:00"));
    assert.equal(breakdown.hasSchedule, true);
    assert.equal(breakdown.today.hoursText, "Open 24 hours");
  });

  it("reports Closed today even when closed exception reason is blank", () => {
    const spot = makeScheduledSpot({
      exceptions: [
        {
          date: "2026-12-25",
          status: "closed",
          reason: "   ",
        },
      ],
    });

    assert.deepEqual(evaluateSpotSchedule(spot, Date.parse("2026-12-25T10:00:00-05:00")), {
      status: "closed",
      label: "Closed today",
      detail: "Closed today",
    });

    const breakdown = getSpotHoursBreakdown(spot, Date.parse("2026-12-25T10:00:00-05:00"));
    assert.equal(breakdown.hasSchedule, true);
    assert.equal(breakdown.today.isClosed, true);
    assert.equal(breakdown.today.hoursText, "Closed");
    assert.equal(breakdown.today.closedReason, undefined);
  });

  it("treats conflicting closed and modified exceptions on the same date as unknown", () => {
    const spot = makeScheduledSpot({
      exceptions: [
        {
          date: "2026-12-25",
          status: "modified",
          openTime: "10:00",
          closeTime: "14:00",
          reason: "Conflicting notice",
        },
        {
          date: "2026-12-25",
          status: "closed",
          reason: "Holiday closure",
        },
      ],
    });

    assert.deepEqual(evaluateSpotSchedule(spot, Date.parse("2026-12-25T11:00:00-05:00")), {
      status: "unknown",
      label: "Hours conflicting",
      detail: "Conflicting notice",
    });
    const breakdown = getSpotHoursBreakdown(spot, Date.parse("2026-12-25T11:00:00-05:00"));
    assert.equal(breakdown.hasSchedule, true);
    assert.equal(breakdown.today.isClosed, false);
    assert.equal(breakdown.today.hoursText, "Hours conflicting (Conflicting notice)");
  });

  it("supports multiple valid modified exceptions on the same date in chronological order", () => {
    const spot = makeScheduledSpot({
      exceptions: [
        {
          date: "2026-12-14",
          status: "modified",
          openTime: "13:00",
          closeTime: "17:00",
          reason: "Split schedule",
        },
        {
          date: "2026-12-14",
          status: "modified",
          openTime: "08:00",
          closeTime: "11:00",
          reason: "Split schedule",
        },
      ],
    });

    assert.equal(
      evaluateSpotSchedule(spot, Date.parse("2026-12-14T09:00:00-05:00")).status,
      "open",
    );
    assert.equal(
      evaluateSpotSchedule(spot, Date.parse("2026-12-14T12:00:00-05:00")).status,
      "closed",
    );
    assert.equal(
      evaluateSpotSchedule(spot, Date.parse("2026-12-14T14:00:00-05:00")).status,
      "open",
    );

    const breakdown = getSpotHoursBreakdown(spot, Date.parse("2026-12-14T09:00:00-05:00"));
    assert.equal(breakdown.hasSchedule, true);
    assert.equal(breakdown.today.hoursText, "8:00 AM–11:00 AM, 1:00 PM–5:00 PM");
  });

  it("surfaces exceptions when weekly schedule is empty and marks other days unknown", () => {
    const spot = makeScheduledSpot({
      weekly: [],
      displaySummary: "Special hours only",
      exceptions: [
        {
          date: "2026-12-25",
          status: "closed",
          reason: "Holiday closure",
        },
      ],
    });

    assert.deepEqual(evaluateSpotSchedule(spot, Date.parse("2026-12-25T10:00:00-05:00")), {
      status: "closed",
      label: "Closed today",
      detail: "Holiday closure",
    });
    assert.equal(
      evaluateSpotSchedule(spot, Date.parse("2026-12-26T10:00:00-05:00")).status,
      "unknown",
    );

    const breakdown = getSpotHoursBreakdown(spot, Date.parse("2026-12-25T10:00:00-05:00"));
    assert.equal(breakdown.hasSchedule, true);
    assert.equal(breakdown.today.isClosed, true);
    assert.equal(breakdown.today.closedReason, "Holiday closure");
    assert.equal(breakdown.restOfWeek[0].isClosed, false);
    assert.equal(breakdown.restOfWeek[0].hoursText, "Hours unknown");
  });
});

describe("overnight hours and breakdown consistency", () => {
  it("reflects active overnight carryover when today has no daytime hours", () => {
    const spot = makeScheduledSpot({
      weekly: [{ days: [0], openTime: "19:00", closeTime: "02:00" }],
      displaySummary: "Sun 7:00 PM–2:00 AM",
    });

    const monday1am = Date.parse("2026-12-14T01:15:00-05:00");
    assert.deepEqual(evaluateSpotSchedule(spot, monday1am), {
      status: "open",
      label: "Open now",
      detail: "Open until 2:00 AM",
    });

    const duringCarryover = getSpotHoursBreakdown(spot, monday1am);
    assert.equal(duringCarryover.hasSchedule, true);
    assert.equal(duringCarryover.today.dayName, "Monday");
    assert.equal(duringCarryover.today.isClosed, false);
    assert.equal(duringCarryover.today.hoursText, "12:00 AM–2:00 AM");

    const afterCarryover = getSpotHoursBreakdown(
      spot,
      Date.parse("2026-12-14T03:00:00-05:00"),
    );
    assert.equal(afterCarryover.hasSchedule, true);
    assert.equal(afterCarryover.today.isClosed, true);
    assert.equal(afterCarryover.today.hoursText, "Closed");
  });

  it("prepends active overnight carryover when today also has daytime hours", () => {
    const spot = makeScheduledSpot({
      weekly: [{ days: [0, 1], openTime: "07:30", closeTime: "02:00" }],
      displaySummary: "Sun–Mon 7:30 AM–2:00 AM",
    });

    const duringCarryover = getSpotHoursBreakdown(
      spot,
      Date.parse("2026-12-14T01:15:00-05:00"),
    );
    assert.equal(duringCarryover.hasSchedule, true);
    assert.equal(duringCarryover.today.hoursText, "12:00 AM–2:00 AM, 7:30 AM–2:00 AM");

    const daytime = getSpotHoursBreakdown(spot, Date.parse("2026-12-14T15:00:00-05:00"));
    assert.equal(daytime.hasSchedule, true);
    assert.equal(daytime.today.hoursText, "7:30 AM–2:00 AM");
  });

  it("does not duplicate carryover when today already starts at midnight covering it", () => {
    const spot = makeScheduledSpot({
      weekly: [
        { days: [0], openTime: "20:00", closeTime: "02:00" },
        { days: [1], openTime: "00:00", closeTime: "03:00" },
      ],
    });

    const breakdown = getSpotHoursBreakdown(spot, Date.parse("2026-12-14T01:15:00-05:00"));
    assert.equal(breakdown.hasSchedule, true);
    assert.equal(breakdown.today.hoursText, "12:00 AM–3:00 AM");
  });

  it("lets today's closed exception override yesterday's regular overnight shift", () => {
    const spot = makeScheduledSpot({
      weekly: [{ days: [4, 5], openTime: "07:30", closeTime: "02:00" }],
      exceptions: [
        {
          date: "2026-12-25",
          status: "closed",
          reason: "Holiday closure",
        },
      ],
    });

    const christmas1am = Date.parse("2026-12-25T01:15:00-05:00");
    assert.deepEqual(evaluateSpotSchedule(spot, christmas1am), {
      status: "closed",
      label: "Closed today",
      detail: "Holiday closure",
    });

    const breakdown = getSpotHoursBreakdown(spot, christmas1am);
    assert.equal(breakdown.hasSchedule, true);
    assert.equal(breakdown.today.isClosed, true);
    assert.equal(breakdown.today.closedReason, "Holiday closure");
  });

  it("cancels overnight carryover when yesterday had an early-closing modified exception", () => {
    const spot = makeScheduledSpot({
      weekly: [{ days: [1, 2], openTime: "07:30", closeTime: "02:00" }],
      exceptions: [
        {
          date: "2026-12-14",
          status: "modified",
          openTime: "07:30",
          closeTime: "17:00",
          reason: "Maintenance",
        },
      ],
    });

    assert.equal(
      evaluateSpotSchedule(spot, Date.parse("2026-12-15T01:15:00-05:00")).status,
      "closed",
    );
  });

  it("keeps status unknown before today's hours if yesterday had an incomplete exception", () => {
    const spot = makeScheduledSpot({
      weekly: [{ days: [1, 2], openTime: "07:30", closeTime: "02:00" }],
      exceptions: [
        {
          date: "2026-12-14",
          status: "modified",
          reason: "Closing time TBD",
        },
      ],
    });

    assert.deepEqual(evaluateSpotSchedule(spot, Date.parse("2026-12-15T01:15:00-05:00")), {
      status: "unknown",
      label: "Hours unknown",
      detail: "Closing time TBD",
    });
    assert.equal(
      evaluateSpotSchedule(spot, Date.parse("2026-12-15T10:00:00-05:00")).status,
      "open",
    );
  });

  it("handles overnight shifts ending at midnight and picks the latest active close time", () => {
    const midnightClose = makeScheduledSpot({
      weekly: [{ days: [1], openTime: "22:00", closeTime: "00:00" }],
    });
    assert.deepEqual(
      evaluateSpotSchedule(midnightClose, Date.parse("2026-12-14T23:00:00-05:00")),
      { status: "open", label: "Open now", detail: "Open until 12:00 AM" },
    );
    assert.equal(
      evaluateSpotSchedule(midnightClose, Date.parse("2026-12-15T00:00:00-05:00")).status,
      "closed",
    );

    const overlapping = makeScheduledSpot({
      weekly: [
        { days: [0], openTime: "22:00", closeTime: "04:00" },
        { days: [1], openTime: "01:00", closeTime: "03:00" },
      ],
    });
    assert.deepEqual(
      evaluateSpotSchedule(overlapping, Date.parse("2026-12-14T01:30:00-05:00")),
      { status: "open", label: "Open now", detail: "Open until 4:00 AM" },
    );
  });
});

describe("24-hour, invalid, empty, and timezone edge cases", () => {
  it("normalizes 00:00–00:00 to Open 24 hours without leaking into the next day", () => {
    const spot = makeScheduledSpot({
      weekly: [{ days: [1], openTime: "00:00", closeTime: "00:00" }],
      displaySummary: "Mon 24 hours",
    });

    assert.deepEqual(evaluateSpotSchedule(spot, Date.parse("2026-12-14T12:00:00-05:00")), {
      status: "open",
      label: "Open 24 hours",
      detail: "Mon 24 hours",
    });
    assert.equal(
      evaluateSpotSchedule(spot, Date.parse("2026-12-15T00:00:00-05:00")).status,
      "closed",
    );

    const breakdown = getSpotHoursBreakdown(spot, Date.parse("2026-12-14T12:00:00-05:00"));
    assert.equal(breakdown.hasSchedule, true);
    assert.equal(breakdown.today.hoursText, "Open 24 hours");
  });

  it("returns unknown for empty schedules, invalid weekly times, and non-finite nowMs", () => {
    const empty = makeScheduledSpot({ weekly: [], exceptions: [], displaySummary: "TBD" });
    assert.equal(
      evaluateSpotSchedule(empty, Date.parse("2026-12-14T12:00:00-05:00")).status,
      "unknown",
    );
    assert.equal(
      getSpotHoursBreakdown(empty, Date.parse("2026-12-14T12:00:00-05:00")).hasSchedule,
      false,
    );

    const invalidWeekly = makeScheduledSpot({
      weekly: [{ days: [1], openTime: "9:00", closeTime: "17:00" }],
    });
    assert.equal(
      evaluateSpotSchedule(invalidWeekly, Date.parse("2026-12-14T12:00:00-05:00")).status,
      "unknown",
    );
    const invalidBreakdown = getSpotHoursBreakdown(
      invalidWeekly,
      Date.parse("2026-12-14T12:00:00-05:00"),
    );
    assert.equal(invalidBreakdown.hasSchedule, true);
    assert.equal(invalidBreakdown.today.isClosed, false);
    assert.equal(invalidBreakdown.today.hoursText, "Hours unknown");

    const normal = makeScheduledSpot({});
    assert.equal(evaluateSpotSchedule(normal, Number.NaN).status, "unknown");
    assert.equal(getSpotHoursBreakdown(normal, Number.POSITIVE_INFINITY).hasSchedule, false);
  });

  it("sorts multiple weekly intervals chronologically", () => {
    const spot = makeScheduledSpot({
      weekly: [
        { days: [1], openTime: "13:00", closeTime: "17:00" },
        { days: [1], openTime: "08:00", closeTime: "12:00" },
      ],
    });
    const breakdown = getSpotHoursBreakdown(spot, Date.parse("2026-12-14T10:00:00-05:00"));
    assert.equal(breakdown.hasSchedule, true);
    assert.equal(breakdown.today.hoursText, "8:00 AM–12:00 PM, 1:00 PM–5:00 PM");
  });

  it("handles DST transitions, UTC rollover, year boundaries, and formatTime12h", () => {
    assert.equal(formatTime12h("00:00"), "12:00 AM");
    assert.equal(formatTime12h("24:00"), "12:00 AM");
    assert.equal(formatTime12h("12:00"), "12:00 PM");
    assert.equal(formatTime12h("bad"), "bad");

    // 2026-12-15T01:30:00Z is Monday 2026-12-14 20:30 EST in America/Detroit
    assert.deepEqual(
      getLocalDateParts(Date.parse("2026-12-15T01:30:00Z"), "America/Detroit"),
      { dateStr: "2026-12-14", weekday: 1, minutesSinceMidnight: 20 * 60 + 30 },
    );

    const springSpot = makeScheduledSpot({
      weekly: [{ days: [6], openTime: "22:00", closeTime: "04:00" }],
    });
    // Spring forward 2026-03-08: 01:59 EST jumps to 03:00 EDT
    assert.equal(
      evaluateSpotSchedule(springSpot, Date.parse("2026-03-08T01:59:00-05:00")).status,
      "open",
    );
    assert.equal(
      evaluateSpotSchedule(springSpot, Date.parse("2026-03-08T03:00:00-04:00")).status,
      "open",
    );
    assert.equal(
      evaluateSpotSchedule(springSpot, Date.parse("2026-03-08T04:00:00-04:00")).status,
      "closed",
    );

    const fallSpot = makeScheduledSpot({
      weekly: [{ days: [6], openTime: "22:00", closeTime: "02:00" }],
    });
    // Fall back 2026-11-01: both 01:30 EDT and 01:30 EST are before 02:00 EST
    assert.equal(
      evaluateSpotSchedule(fallSpot, Date.parse("2026-11-01T01:30:00-04:00")).status,
      "open",
    );
    assert.equal(
      evaluateSpotSchedule(fallSpot, Date.parse("2026-11-01T01:30:00-05:00")).status,
      "open",
    );
    assert.equal(
      evaluateSpotSchedule(fallSpot, Date.parse("2026-11-01T02:00:00-05:00")).status,
      "closed",
    );

    const nyeSpot = makeScheduledSpot({
      weekly: [{ days: [4], openTime: "20:00", closeTime: "02:00" }],
    });
    // Thursday 2026-12-31 overnight into Friday 2027-01-01
    assert.equal(
      evaluateSpotSchedule(nyeSpot, Date.parse("2027-01-01T01:30:00-05:00")).status,
      "open",
    );
    const nyeBreakdown = getSpotHoursBreakdown(
      nyeSpot,
      Date.parse("2027-01-01T01:30:00-05:00"),
    );
    assert.equal(nyeBreakdown.hasSchedule, true);
    assert.equal(nyeBreakdown.today.dayName, "Friday");
    assert.equal(nyeBreakdown.today.hoursText, "12:00 AM–2:00 AM");
  });
});
