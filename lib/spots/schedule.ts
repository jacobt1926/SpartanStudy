import { DEFAULT_TIMEZONE } from "./constants";
import type {
  HoursInterval,
  ScheduleEvaluation,
  SpotHours,
  StudySpot,
  Weekday,
} from "./types";

type LocalDateParts = {
  dateStr: string;
  weekday: Weekday;
  minutesSinceMidnight: number;
};

type ParsedInterval = {
  openMinutes: number;
  closeMinutes: number;
  openTimeLabel: string;
  closeTimeLabel: string;
};

type EffectiveDaySchedule =
  | { kind: "closed"; reason?: string; isException: boolean }
  | { kind: "unknown"; reason?: string; isException: boolean }
  | { kind: "conflicting"; reason?: string; isException: boolean }
  | {
      kind: "intervals";
      intervals: ParsedInterval[];
      reason?: string;
      isException: boolean;
    };

export type DailyHoursEntry = {
  weekday: Weekday;
  dayName: string;
  hoursText: string;
  isClosed: boolean;
  closedReason?: string;
};

export type SpotHoursBreakdown =
  | {
      hasSchedule: false;
      todaySummary: string;
      restOfWeek: [];
    }
  | {
      hasSchedule: true;
      today: DailyHoursEntry;
      restOfWeek: DailyHoursEntry[];
    };

const WEEKDAY_NAMES: readonly string[] = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

const WEEKDAY_MAP: Record<string, Weekday> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

function parseHHMM(value: string): number | null {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours === 24 && minutes === 0) return 1440;
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
  return hours * 60 + minutes;
}

export function formatTime12h(hhmm: string): string {
  const total = parseHHMM(hhmm);
  if (total === null) return hhmm;
  if (total === 1440 || total === 0) return "12:00 AM";
  const hours24 = Math.floor(total / 60);
  const mins = total % 60;
  const suffix = hours24 >= 12 ? "PM" : "AM";
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  return `${hours12}:${String(mins).padStart(2, "0")} ${suffix}`;
}

const formatters = new Map<string, Intl.DateTimeFormat>();

export function getLocalDateParts(nowMs: number, timeZone: string): LocalDateParts {
  const formatter = formatters.get(timeZone) ?? new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });

  formatters.set(timeZone, formatter);
  const parts = formatter.formatToParts(new Date(nowMs));
  const lookup = Object.fromEntries(parts.map((part) => [part.type, part.value]));

  const weekday = WEEKDAY_MAP[lookup.weekday] ?? 0;
  const dateStr = `${lookup.year}-${lookup.month}-${lookup.day}`;
  const hour = Number(lookup.hour) % 24;
  const minute = Number(lookup.minute);

  return {
    dateStr,
    weekday,
    minutesSinceMidnight: hour * 60 + minute,
  };
}

function getOffsetDateStr(dateStr: string, offsetDays: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const shifted = new Date(Date.UTC(y, m - 1, d + offsetDays));
  return shifted.toISOString().slice(0, 10);
}

function isFullDayInterval(interval: ParsedInterval): boolean {
  return interval.openMinutes === 0 && interval.closeMinutes === 1440;
}

function isOvernightInterval(interval: ParsedInterval): boolean {
  return interval.closeMinutes <= interval.openMinutes && !isFullDayInterval(interval);
}

function sortIntervals(intervals: ParsedInterval[]): ParsedInterval[] {
  return [...intervals].sort(
    (a, b) => a.openMinutes - b.openMinutes || a.closeMinutes - b.closeMinutes,
  );
}

function formatIntervalsText(intervals: ParsedInterval[]): string {
  return sortIntervals(intervals)
    .map((interval) =>
      isFullDayInterval(interval)
        ? "Open 24 hours"
        : `${interval.openTimeLabel}–${interval.closeTimeLabel}`,
    )
    .join(", ");
}

function toParsedIntervals(
  intervals: HoursInterval[],
): { intervals: ParsedInterval[]; hasInvalid: boolean } {
  const parsed: ParsedInterval[] = [];
  let hasInvalid = false;
  for (const interval of intervals) {
    const openMinutes = parseHHMM(interval.openTime);
    const parsedCloseMinutes = parseHHMM(interval.closeTime);
    if (openMinutes === null || parsedCloseMinutes === null || openMinutes === 1440) {
      hasInvalid = true;
      continue;
    }
    const closeMinutes =
      openMinutes === 0 && parsedCloseMinutes === 0 ? 1440 : parsedCloseMinutes;
    parsed.push({
      openMinutes,
      closeMinutes,
      openTimeLabel: formatTime12h(interval.openTime),
      closeTimeLabel: formatTime12h(interval.closeTime),
    });
  }
  return { intervals: parsed, hasInvalid };
}

function getEffectiveDaySchedule(
  hours: SpotHours,
  dateStr: string,
  weekday: Weekday,
): EffectiveDaySchedule {
  const exceptions = hours.exceptions.filter((ex) => ex.date === dateStr);
  if (exceptions.length > 0) {
    const closedExceptions = exceptions.filter((ex) => ex.status === "closed");
    const modifiedExceptions = exceptions.filter((ex) => ex.status === "modified");
    const firstReason = exceptions.map((ex) => ex.reason.trim()).find(Boolean);

    if (closedExceptions.length > 0 && modifiedExceptions.length > 0) {
      return { kind: "conflicting", reason: firstReason, isException: true };
    }

    if (closedExceptions.length > 0) {
      return { kind: "closed", reason: firstReason, isException: true };
    }

    const modifiedIntervals: HoursInterval[] = [];
    for (const ex of modifiedExceptions) {
      if (!ex.openTime || !ex.closeTime) {
        return { kind: "unknown", reason: firstReason, isException: true };
      }
      modifiedIntervals.push({
        days: [weekday],
        openTime: ex.openTime,
        closeTime: ex.closeTime,
      });
    }

    const parsed = toParsedIntervals(modifiedIntervals);
    if (parsed.hasInvalid || parsed.intervals.length === 0) {
      return { kind: "unknown", reason: firstReason, isException: true };
    }

    return {
      kind: "intervals",
      intervals: parsed.intervals,
      reason: firstReason,
      isException: true,
    };
  }

  if (hours.weekly.length === 0) {
    return { kind: "unknown", isException: false };
  }

  const matching = hours.weekly.filter((item) => item.days.includes(weekday));
  if (matching.length === 0) {
    return { kind: "closed", isException: false };
  }

  const parsed = toParsedIntervals(matching);
  if (parsed.hasInvalid) {
    return { kind: "unknown", isException: false };
  }

  return { kind: "intervals", intervals: parsed.intervals, isException: false };
}

function getActiveYesterdayCarryover(
  hours: SpotHours,
  yesterdayDate: string,
  yesterdayWeekday: Weekday,
  minutesSinceMidnight: number,
): { interval: ParsedInterval | null; isUncertain: boolean; reason?: string } {
  const yesterdayEffective = getEffectiveDaySchedule(
    hours,
    yesterdayDate,
    yesterdayWeekday,
  );
  if (yesterdayEffective.kind === "unknown" || yesterdayEffective.kind === "conflicting") {
    return {
      interval: null,
      isUncertain: true,
      reason: yesterdayEffective.reason,
    };
  }
  if (yesterdayEffective.kind !== "intervals") {
    return { interval: null, isUncertain: false };
  }

  let latest: ParsedInterval | null = null;
  for (const interval of yesterdayEffective.intervals) {
    if (isOvernightInterval(interval) && minutesSinceMidnight < interval.closeMinutes) {
      if (!latest || interval.closeMinutes > latest.closeMinutes) {
        latest = interval;
      }
    }
  }
  return { interval: latest, isUncertain: false };
}

/**
 * Evaluates whether a spot is open, closed, or unknown at `nowMs` in the spot's local timezone.
 * Unknown or conflicting schedules never evaluate to "open" (DEV_SPEC.md section 4.3 & FR-04).
 */
export function evaluateSpotSchedule(
  spot: StudySpot,
  nowMs: number | null,
): ScheduleEvaluation {
  const { hours } = spot;

  if (hours.status === "conflicting") {
    return {
      status: "unknown",
      label: "Hours conflicting",
      detail: hours.displaySummary,
    };
  }

  if (hours.status === "unknown") {
    return {
      status: "unknown",
      label: "Hours unknown",
      detail: hours.displaySummary,
    };
  }

  if (hours.weekly.length === 0 && hours.exceptions.length === 0) {
    return {
      status: "unknown",
      label: "Hours unknown",
      detail: hours.displaySummary,
    };
  }

  if (nowMs === null || !Number.isFinite(nowMs)) {
    return {
      status: "unknown",
      label: "Hours scheduled",
      detail: hours.displaySummary,
    };
  }

  const tz = hours.timezone || DEFAULT_TIMEZONE;
  const localNow = getLocalDateParts(nowMs, tz);
  const yesterdayDate = getOffsetDateStr(localNow.dateStr, -1);
  const yesterdayWeekday = ((localNow.weekday + 6) % 7) as Weekday;

  const todayEffective = getEffectiveDaySchedule(
    hours,
    localNow.dateStr,
    localNow.weekday,
  );

  // Today's explicit exception/conflict/unknown status takes precedence over yesterday's carryover.
  if (todayEffective.kind === "conflicting") {
    return {
      status: "unknown",
      label: "Hours conflicting",
      detail: todayEffective.reason || hours.displaySummary,
    };
  }

  if (todayEffective.kind === "unknown") {
    return {
      status: "unknown",
      label: "Hours unknown",
      detail: todayEffective.reason || hours.displaySummary,
    };
  }

  if (todayEffective.kind === "closed" && todayEffective.isException) {
    return {
      status: "closed",
      label: "Closed today",
      detail: todayEffective.reason || "Closed today",
    };
  }

  // Check if yesterday's overnight shift extends past midnight into right now.
  const carryover = todayEffective.isException
    ? { interval: null, isUncertain: false, reason: undefined }
    : getActiveYesterdayCarryover(hours, yesterdayDate, yesterdayWeekday, localNow.minutesSinceMidnight);

  if (todayEffective.kind === "intervals") {
    const fullDay = todayEffective.intervals.find(isFullDayInterval);
    if (fullDay) {
      return {
        status: "open",
        label: "Open 24 hours",
        detail: todayEffective.isException
          ? todayEffective.reason || "Open 24 hours"
          : hours.displaySummary,
      };
    }
  }

  let bestToday: { closeEffective: number; detail: string } | null = null;
  if (todayEffective.kind === "intervals") {
    for (const interval of todayEffective.intervals) {
      if (isOvernightInterval(interval)) {
        if (localNow.minutesSinceMidnight >= interval.openMinutes) {
          const closeEffective = 1440 + interval.closeMinutes;
          if (!bestToday || closeEffective > bestToday.closeEffective) {
            bestToday = {
              closeEffective,
              detail: `Open until ${interval.closeTimeLabel}`,
            };
          }
        }
      } else if (
        localNow.minutesSinceMidnight >= interval.openMinutes &&
        localNow.minutesSinceMidnight < interval.closeMinutes
      ) {
        if (!bestToday || interval.closeMinutes > bestToday.closeEffective) {
          bestToday = {
            closeEffective: interval.closeMinutes,
            detail: `Closes at ${interval.closeTimeLabel}`,
          };
        }
      }
    }
  }

  if (bestToday && carryover.interval && carryover.interval.closeMinutes > bestToday.closeEffective) {
    return {
      status: "open",
      label: "Open now",
      detail: `Open until ${carryover.interval.closeTimeLabel}`,
    };
  }

  if (bestToday) {
    return {
      status: "open",
      label: "Open now",
      detail: bestToday.detail,
    };
  }

  if (carryover.interval) {
    return {
      status: "open",
      label: "Open now",
      detail: `Open until ${carryover.interval.closeTimeLabel}`,
    };
  }

  if (carryover.isUncertain) {
    return {
      status: "unknown",
      label: "Hours unknown",
      detail: carryover.reason || hours.displaySummary,
    };
  }

  if (todayEffective.kind === "intervals" && todayEffective.isException) {
    return {
      status: "closed",
      label: "Closed now",
      detail: todayEffective.reason || formatIntervalsText(todayEffective.intervals),
    };
  }

  return {
    status: "closed",
    label: "Closed now",
    detail: hours.displaySummary,
  };
}

const STUDY_HORIZON = 120;
const MINUTE_MS = 60_000;

/**
 * Check each possible interruption, not just the end of the study session.
 * Weekly hours and exceptions have minute precision. An open interval can
 * end at a closing time, midnight, or a change of local UTC offset.
 */
export function evaluateStudyWindow(spot: StudySpot, nowMs: number): ScheduleEvaluation {
  const current = evaluateSpotSchedule(spot, nowMs);
  if (current.status !== "open") return current;

  const tz = spot.hours.timezone || DEFAULT_TIMEZONE;
  const start = getLocalDateParts(nowMs, tz).minutesSinceMidnight;
  const end = getLocalDateParts(nowMs + STUDY_HORIZON * MINUTE_MS, tz).minutesSinceMidnight;
  const clockChanges = end !== (start + STUDY_HORIZON) % 1440;
  const boundaries = new Set([0]);
  for (const entry of [...spot.hours.weekly, ...spot.hours.exceptions]) {
    if (!entry.closeTime) continue;
    const close = parseHHMM(entry.closeTime);
    if (close !== null) boundaries.add(close % 1440);
  }

  const minuteStart = Math.floor(nowMs / MINUTE_MS) * MINUTE_MS;
  let latest = current;
  for (let step = 1; step <= STUDY_HORIZON; step++) {
    if (!clockChanges && !boundaries.has((start + step) % 1440)) continue;
    const at = minuteStart + step * MINUTE_MS;
    latest = evaluateSpotSchedule(spot, at);
    if (latest.status !== "open") {
      const studyMinutes = Math.floor((at - nowMs) / MINUTE_MS);
      const close = getLocalDateParts(at, tz).minutesSinceMidnight;
      const hhmm = [Math.floor(close / 60), close % 60].map(n => String(n).padStart(2, "0")).join(":");
      if (latest.status === "unknown") {
        return {
          ...current, studyMinutes, studyWindowUncertain: true,
          detail: `Hours unconfirmed after ${formatTime12h(hhmm)}`,
        };
      }
      return { ...current, studyMinutes, detail: `Open until ${formatTime12h(hhmm)}` };
    }
  }
  // A continuous shift can outlast the interval we started in. Keep the
  // current day's label, but don't advertise an obsolete closing time.
  const detail = latest.label === "Open 24 hours" && current.label !== latest.label
    ? "Open for 2+ hours"
    : latest.detail;
  return { ...current, detail, studyMinutes: STUDY_HORIZON };
}

function formatEffectiveDayHours(
  hours: SpotHours,
  dateStr: string,
  weekday: Weekday,
  activeCarryover: ParsedInterval | null = null,
): DailyHoursEntry {
  const dayName = WEEKDAY_NAMES[weekday];
  const effective = getEffectiveDaySchedule(hours, dateStr, weekday);

  if (effective.kind === "conflicting") {
    return {
      weekday,
      dayName,
      hoursText: effective.reason
        ? `Hours conflicting (${effective.reason})`
        : "Hours conflicting",
      isClosed: false,
    };
  }

  if (effective.kind === "unknown") {
    return {
      weekday,
      dayName,
      hoursText: effective.reason
        ? `Hours unknown (${effective.reason})`
        : "Hours unknown",
      isClosed: false,
    };
  }

  if (effective.kind === "closed") {
    if (activeCarryover && !effective.isException) {
      return {
        weekday,
        dayName,
        hoursText: `12:00 AM–${activeCarryover.closeTimeLabel}`,
        isClosed: false,
      };
    }

    return {
      weekday,
      dayName,
      hoursText: "Closed",
      isClosed: true,
      closedReason: effective.reason,
    };
  }

  if (effective.intervals.some(isFullDayInterval)) {
    return {
      weekday,
      dayName,
      hoursText: "Open 24 hours",
      isClosed: false,
    };
  }

  if (effective.isException) activeCarryover = null;
  const carryoverCovered =
    activeCarryover !== null &&
    effective.intervals.some(
      (interval) =>
        interval.openMinutes === 0 &&
        (isOvernightInterval(interval) || interval.closeMinutes >= activeCarryover.closeMinutes),
    );
  const intervals =
    activeCarryover && !carryoverCovered
      ? [
          {
            openMinutes: 0,
            closeMinutes: activeCarryover.closeMinutes,
            openTimeLabel: "12:00 AM",
            closeTimeLabel: activeCarryover.closeTimeLabel,
          },
          ...effective.intervals,
        ]
      : effective.intervals;

  return {
    weekday,
    dayName,
    hoursText: formatIntervalsText(intervals),
    isClosed: false,
  };
}

/**
 * Returns today's hours and the remaining 6 days of the week in the spot's local timezone.
 */
export function getSpotHoursBreakdown(
  spot: StudySpot,
  nowMs: number | null,
): SpotHoursBreakdown {
  const { hours } = spot;

  if (hours.status === "conflicting") {
    return {
      hasSchedule: false,
      todaySummary: hours.displaySummary || "Hours conflicting",
      restOfWeek: [],
    };
  }

  if (
    hours.status === "unknown" ||
    (hours.weekly.length === 0 && hours.exceptions.length === 0)
  ) {
    return {
      hasSchedule: false,
      todaySummary: hours.displaySummary || "Hours unknown",
      restOfWeek: [],
    };
  }

  if (nowMs === null || !Number.isFinite(nowMs)) {
    return {
      hasSchedule: false,
      todaySummary: hours.displaySummary,
      restOfWeek: [],
    };
  }

  const tz = hours.timezone || DEFAULT_TIMEZONE;
  const localNow = getLocalDateParts(nowMs, tz);
  const yesterdayDate = getOffsetDateStr(localNow.dateStr, -1);
  const yesterdayWeekday = ((localNow.weekday + 6) % 7) as Weekday;
  const carryover = getActiveYesterdayCarryover(
    hours,
    yesterdayDate,
    yesterdayWeekday,
    localNow.minutesSinceMidnight,
  );
  const today = formatEffectiveDayHours(
    hours,
    localNow.dateStr,
    localNow.weekday,
    carryover.interval,
  );
  const restOfWeek: DailyHoursEntry[] = [];

  for (let offset = 1; offset <= 6; offset += 1) {
    const nextWeekday = ((localNow.weekday + offset) % 7) as Weekday;
    const nextDateStr = getOffsetDateStr(localNow.dateStr, offset);
    restOfWeek.push(formatEffectiveDayHours(hours, nextDateStr, nextWeekday));
  }

  return {
    hasSchedule: true,
    today,
    restOfWeek,
  };
}
