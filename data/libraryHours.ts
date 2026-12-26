import { DEFAULT_TIMEZONE } from "@/lib/spots/constants";
import type { HoursException, SpotHours } from "@/lib/spots/types";

// MSU Libraries' published calendar, Sunday first. Every range is finite.
// Keep weekly empty so dates outside the snapshot always have unknown hours.
type Day = [open: number, close: number] | null;
type Week = [Day, Day, Day, Day, Day, Day, Day];
const closed = null;
const allDay: Day = [0, 24];
const office: Day = [8, 17];
const lab: Day = [9, 17];
const evening: Day = [8, 22];
const late: Day = [9, 23];

const winter: Week = [closed, office, office, office, office, office, closed];
const labWinter: Week = [closed, lab, lab, lab, lab, lab, closed];
const breakWeek: Week = [closed, office, office, office, office, office, [12, 17]];
const shutdown: Week = [closed, closed, closed, closed, closed, closed, closed];
const term: Week = [[10, 24], allDay, allDay, allDay, allDay, [0, 22], [10, 18]];
const labTerm: Week = [[12, 23], late, late, late, late, lab, closed];

const periods: [sunday: string, weeks: number, main: Week, dsl: Week][] = [
  ["2026-12-20", 1, [closed, office, office, office, closed, closed, closed],
    [closed, lab, lab, lab, closed, closed, closed]],
  ["2026-12-27", 1, shutdown, shutdown],
  ["2027-01-03", 1, winter, labWinter],
  ["2027-01-10", 1, breakWeek, labWinter],
  ["2027-01-17", 1, [[12, 22], closed, evening, evening, evening, evening, [10, 18]],
    [closed, closed, [9, 22], [9, 22], [9, 22], lab, closed]],
  ["2027-01-24", 5, term, labTerm],
  ["2027-02-28", 1, [[10, 24], allDay, allDay, allDay, allDay, [0, 17], closed], labTerm],
  ["2027-03-07", 1, breakWeek, labWinter],
  ["2027-03-14", 6, term, labTerm],
  ["2027-04-25", 1, [[10, 24], allDay, allDay, allDay, allDay, allDay, allDay], labTerm],
  ["2027-05-02", 1, [allDay, allDay, allDay, allDay, allDay, [0, 17], closed], labTerm],
];

function clock(hour: number) {
  return `${String(hour).padStart(2, "0")}:00`;
}

function calendar(facility: "Main Library" | "Digital Scholarship Lab"): SpotHours {
  const exceptions: HoursException[] = [];
  for (const [sunday, weeks, main, dsl] of periods) {
    const week = facility === "Main Library" ? main : dsl;
    for (let offset = 0; offset < weeks * 7; offset++) {
      // Use UTC for calendar arithmetic only. Times below are local to campus.
      const date = new Date(Date.parse(sunday) + offset * 86400000).toISOString().slice(0, 10);
      const day = week[offset % 7];
      exceptions.push(day ? {
        date, status: "modified", openTime: clock(day[0]), closeTime: clock(day[1]), reason: "",
      } : { date, status: "closed", reason: "" });
    }
  }
  return {
    timezone: DEFAULT_TIMEZONE,
    status: "scheduled",
    weekly: [],
    exceptions,
    displaySummary: `Check the MSU calendar for ${facility} hours.`,
    source: "https://bookings.lib.msu.edu/hours",
    lastVerifiedAt: "2026-12-25",
  };
}

export const MAIN_LIBRARY_HOURS = calendar("Main Library");
export const DIGITAL_LAB_HOURS = calendar("Digital Scholarship Lab");
