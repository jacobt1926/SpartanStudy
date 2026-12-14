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

export function getLocalDateParts(nowMs: number, timeZone: string): LocalDateParts {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });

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

function toParsedIntervals(intervals: HoursInterval[]): ParsedInterval[] {
  const parsed: ParsedInterval[] = [];
  for (const interval of intervals) {
    const openMinutes = parseHHMM(interval.openTime);
    const closeMinutes = parseHHMM(interval.closeTime);
    if (openMinutes === null || closeMinutes === null) continue;
    parsed.push({
      openMinutes,
      closeMinutes,
      openTimeLabel: formatTime12h(interval.openTime),
      closeTimeLabel: formatTime12h(interval.closeTime),
    });
  }
  return parsed;
}

function getEffectiveIntervalsForDay(
  hours: SpotHours,
  dateStr: string,
  weekday: Weekday,
): { intervals: ParsedInterval[]; closedReason?: string } {
  const exception = hours.exceptions.find((ex) => ex.date === dateStr);
  if (exception) {
    if (exception.status === "closed") {
      return { intervals: [], closedReason: exception.reason };
    }
    if (exception.openTime && exception.closeTime) {
      return {
        intervals: toParsedIntervals([
          {
            days: [weekday],
            openTime: exception.openTime,
            closeTime: exception.closeTime,
          },
        ]),
      };
    }
  }

  const matching = hours.weekly.filter((item) => item.days.includes(weekday));
  return { intervals: toParsedIntervals(matching) };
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

  if (nowMs === null) {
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

  // Check if yesterday's overnight shift extends past midnight into right now.
  const yesterdayEffective = getEffectiveIntervalsForDay(
    hours,
    yesterdayDate,
    yesterdayWeekday,
  );
  for (const interval of yesterdayEffective.intervals) {
    const isOvernight =
      interval.closeMinutes <= interval.openMinutes &&
      !(interval.openMinutes === 0 && interval.closeMinutes === 1440);
    if (isOvernight && localNow.minutesSinceMidnight < interval.closeMinutes) {
      return {
        status: "open",
        label: "Open now",
        detail: `Open until ${interval.closeTimeLabel}`,
      };
    }
  }

  const todayEffective = getEffectiveIntervalsForDay(
    hours,
    localNow.dateStr,
    localNow.weekday,
  );

  for (const interval of todayEffective.intervals) {
    if (interval.openMinutes === 0 && interval.closeMinutes === 1440) {
      return {
        status: "open",
        label: "Open 24 hours",
        detail: hours.displaySummary,
      };
    }

    const isOvernight = interval.closeMinutes <= interval.openMinutes;
    if (isOvernight) {
      if (localNow.minutesSinceMidnight >= interval.openMinutes) {
        return {
          status: "open",
          label: "Open now",
          detail: `Open until ${interval.closeTimeLabel}`,
        };
      }
    } else if (
      localNow.minutesSinceMidnight >= interval.openMinutes &&
      localNow.minutesSinceMidnight < interval.closeMinutes
    ) {
      return {
        status: "open",
        label: "Open now",
        detail: `Closes at ${interval.closeTimeLabel}`,
      };
    }
  }

  if (todayEffective.closedReason) {
    return {
      status: "closed",
      label: "Closed today",
      detail: todayEffective.closedReason,
    };
  }

  return {
    status: "closed",
    label: "Closed now",
    detail: hours.displaySummary,
  };
}

function formatEffectiveDayHours(
  hours: SpotHours,
  dateStr: string,
  weekday: Weekday,
): DailyHoursEntry {
  const dayName = WEEKDAY_NAMES[weekday];
  const effective = getEffectiveIntervalsForDay(hours, dateStr, weekday);

  if (effective.intervals.length === 0) {
    return {
      weekday,
      dayName,
      hoursText: "Closed",
      isClosed: true,
      closedReason: effective.closedReason,
    };
  }

  const parts = effective.intervals.map((interval) =>
    interval.openMinutes === 0 && interval.closeMinutes === 1440
      ? "Open 24 hours"
      : `${interval.openTimeLabel}–${interval.closeTimeLabel}`,
  );

  return {
    weekday,
    dayName,
    hoursText: parts.join(", "),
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

  if (hours.status === "unknown" || hours.weekly.length === 0) {
    return {
      hasSchedule: false,
      todaySummary: hours.displaySummary || "Hours unknown",
      restOfWeek: [],
    };
  }

  if (nowMs === null) {
    return {
      hasSchedule: false,
      todaySummary: hours.displaySummary,
      restOfWeek: [],
    };
  }

  const tz = hours.timezone || DEFAULT_TIMEZONE;
  const localNow = getLocalDateParts(nowMs, tz);
  const today = formatEffectiveDayHours(hours, localNow.dateStr, localNow.weekday);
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
