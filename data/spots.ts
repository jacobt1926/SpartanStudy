import { DIGITAL_LAB_HOURS, MAIN_LIBRARY_HOURS } from "./libraryHours";
import { DEFAULT_TIMEZONE } from "@/lib/spots/constants";
import { createPlaceholderPhoto } from "@/lib/spots/photos";
import { CATEGORY_SCHEMA_VERSION, type ObservationEvent, type StudySpot } from "@/lib/spots/types";

/**
 * HOW TO ADD A NEW STUDY SPOT
 * ---------------------------
 * Add an entry to `studyspots` using `defineStudySpot({ ... })`.
 * Only `id`, `name`, `buildingName`, and `lngLat` ([longitude, latitude]) are required.
 * Any attribute you omit safely defaults to "unknown" per DEV_SPEC.md (never guessed).
 *
 * Example:
 *   defineStudySpot({
 *     id: "chem-3f-lounge",
 *     name: "Chemistry Building — 3rd Floor Alcove",
 *     buildingName: "Chemistry Building",
 *     campusArea: "Central Campus",
 *     floorLabel: "3rd floor",
 *     spotType: "lounge",
 *     lngLat: [-84.477, 42.725],
 *     typicalNoise: "quiet",
 *     privacy: "semi_private",
 *   })
 */

export type StudySpotInput = {
  id: string;
  name: string;
  buildingName: string;
  lngLat: [number, number];
  revision?: number;
  description?: string;
  campus?: string;
  campusArea?: StudySpot["campusArea"];
  buildingId?: string;
  floorLabel?: string;
  roomOrArea?: string;
  spotType?: StudySpot["spotType"];
  coordinateAccuracy?: StudySpot["coordinateAccuracy"];
  entranceNote?: string;
  indoorDirections?: string;
  typicalNoise?: StudySpot["typicalNoise"];
  postedQuietRule?: StudySpot["postedQuietRule"];
  privacy?: StudySpot["privacy"];
  capacity?: Partial<StudySpot["capacity"]>;
  groupSuitability?: StudySpot["groupSuitability"];
  maxGroupSize?: number | null;
  access?: StudySpot["access"];
  accessDetails?: string;
  bookingUrl?: string | null;
  accessibility?: Partial<StudySpot["accessibility"]>;
  hours?: Partial<StudySpot["hours"]>;
  photos?: StudySpot["photos"];
  amenitiesNote?: string | null;
  verificationStatus?: StudySpot["verificationStatus"];
  verificationSource?: string;
  lastVerifiedAt?: string | null;
  isSampleData?: boolean;
};

export function defineStudySpot(input: StudySpotInput): StudySpot {
  const buildingId =
    input.buildingId ??
    input.buildingName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

  return {
    id: input.id,
    revision: input.revision ?? 1,
    name: input.name,
    description:
      input.description ??
      "Sample study spot entry. Update this description after on-site verification.",
    campus: input.campus ?? "Michigan State University",
    campusArea: input.campusArea ?? "Other / Unknown",
    buildingId,
    buildingName: input.buildingName,
    floorLabel: input.floorLabel ?? "Floor unknown",
    roomOrArea: input.roomOrArea ?? "Area not yet specified",
    spotType: input.spotType ?? "unknown",
    lngLat: input.lngLat,
    coordinateAccuracy: input.coordinateAccuracy ?? "approximate",
    entranceNote:
      input.entranceNote ?? "Entrance details not yet verified on site.",
    indoorDirections:
      input.indoorDirections ?? "Indoor directions not yet verified.",
    typicalNoise: input.typicalNoise ?? "unknown",
    postedQuietRule: input.postedQuietRule ?? "unknown",
    privacy: input.privacy ?? "unknown",
    capacity: {
      seats: input.capacity?.seats ?? null,
      range: input.capacity?.range ?? null,
      status: input.capacity?.status ?? "unknown",
      boundaryNote:
        input.capacity?.boundaryNote ??
        "Observation boundary and seat count not yet verified.",
    },
    groupSuitability: input.groupSuitability ?? "unknown",
    maxGroupSize: input.maxGroupSize ?? null,
    access: input.access ?? ["unknown"],
    accessDetails:
      input.accessDetails ?? "Access rules have not been confirmed yet.",
    bookingUrl: input.bookingUrl ?? null,
    accessibility: {
      stepFreeEntrance: input.accessibility?.stepFreeEntrance ?? "unknown",
      stepFreeRoute: input.accessibility?.stepFreeRoute ?? "unknown",
      elevatorNeeded: input.accessibility?.elevatorNeeded ?? "unknown",
      elevatorAvailable: input.accessibility?.elevatorAvailable ?? "unknown",
      accessibleSeating: input.accessibility?.accessibleSeating ?? "unknown",
      accessibleRestroomNearby:
        input.accessibility?.accessibleRestroomNearby ?? "unknown",
      sensoryNotes: input.accessibility?.sensoryNotes ?? null,
      details:
        input.accessibility?.details ??
        "Accessibility features have not been verified on site yet.",
    },
    hours: {
      timezone: input.hours?.timezone ?? DEFAULT_TIMEZONE,
      status: input.hours?.status ?? "unknown",
      weekly: input.hours?.weekly ?? [],
      exceptions: input.hours?.exceptions ?? [],
      displaySummary: input.hours?.displaySummary ?? "Hours unknown",
      source: input.hours?.source ?? "Unverified sample placeholder",
      lastVerifiedAt: input.hours?.lastVerifiedAt ?? null,
    },
    photos: input.photos ?? [createPlaceholderPhoto(input.name)],
    amenitiesNote: input.amenitiesNote ?? null,
    verificationStatus: input.verificationStatus ?? "sample_unverified",
    verificationSource:
      input.verificationSource ?? "Prototype sample dataset (unverified)",
    lastVerifiedAt: input.lastVerifiedAt ?? null,
    isSampleData: input.isSampleData ?? true,
  };
}

const MINSKOFF_PAVILION_HOURS: StudySpotInput["hours"] = {
  status: "scheduled",
  weekly: [
    { days: [1, 2, 3, 4, 5], openTime: "07:00", closeTime: "21:30" },
    { days: [0, 6], openTime: "10:00", closeTime: "18:00" },
  ],
  displaySummary: "Mon–Fri 7:00 AM–9:30 PM · Sat–Sun 10:00 AM–6:00 PM (sample)",
  source: "Sample schedule placeholder (verify before publishing)",
};

function libraryRoom(code: string, capacity: number, bookingId: number): StudySpot {
  const isLab = code.startsWith("W201");
  const hasMonitor = code === "W201K" || code === "W201L";
  const desk = isLab ? "Digital Scholarship Lab desk on 2 West" : "Circulation Desk on the first floor";
  const bookingUrl = `https://bookings.lib.msu.edu/space/${bookingId}`;
  return defineStudySpot({
    id: `msu-library-${code.toLowerCase()}`,
    name: `Main Library — Study Room ${code}`,
    buildingName: "Main Library",
    campusArea: "Central Campus",
    floorLabel: isLab ? "2nd floor (West Wing)" : "1st floor (East Wing)",
    roomOrArea: isLab ? `Digital Scholarship Lab (DSL) · ${code}` : `1 East · ${code}`,
    spotType: "study_room",
    lngLat: isLab ? [-84.4828, 42.7309] : [-84.4821, 42.7307],
    coordinateAccuracy: "building_centroid",
    description: hasMonitor
      ? "Share a screen for a group project using the AirMedia monitor in the Digital Scholarship Lab."
      : isLab ? "A reservable group study space inside the Digital Scholarship Lab."
      : "A reservable room for larger study groups on 1 East. Reservations are canceled if you arrive more than 15 minutes late.",
    entranceNote: "Main Library, 366 W. Circle Drive. The map pin marks the building.",
    indoorDirections: `Check in at the ${desk} before heading to ${code}.`,
    maxGroupSize: capacity,
    groupSuitability: capacity >= 5 ? "larger_group_friendly" : "small_group_friendly",
    access: ["reservation_required", "msu_affiliation_required"],
    accessDetails: `Show your MSU ID at the ${desk}. Limit of two hours per person per day. Leave when your reservation ends.`,
    bookingUrl,
    accessibility: {
      accessibleSeating: "yes",
      details: "MSU lists an accessible seat or space. Confirm the route with the check-in desk.",
    },
    hours: isLab ? DIGITAL_LAB_HOURS : MAIN_LIBRARY_HOURS,
    amenitiesNote: "Power available.",
    verificationStatus: "source_checked",
    verificationSource: bookingUrl,
    lastVerifiedAt: "2026-12-25",
    isSampleData: false,
  });
}

// Source-checked entries use public MSU information. Sample profiles remain
// explicitly marked, even when a building calendar has been checked.
export const studyspots: StudySpot[] = [
  defineStudySpot({
    id: "msu-library-2w-quiet",
    name: "Main Library — 2nd Floor West Quiet Zone",
    buildingName: "Main Library",
    campusArea: "Central Campus",
    floorLabel: "2nd floor (West Wing)",
    roomOrArea: "West reading carrels & long tables",
    spotType: "library_floor",
    lngLat: [-84.4828, 42.7309],
    coordinateAccuracy: "building_centroid",
    description:
      "Individual study carrels and quiet tables suited for focused solo work.",
    entranceNote: "Enter via the north Circle Drive doors or south Red Cedar doors.",
    indoorDirections:
      "Take the West Wing stairs or elevators to the 2nd floor and turn west toward the carrel rows.",
    typicalNoise: "quiet",
    postedQuietRule: "quiet_zone",
    privacy: "semi_private",
    capacity: {
      range: [40, 60],
      status: "estimated",
      boundaryNote: "Includes west carrels and outer window tables only.",
    },
    groupSuitability: "individual_only",
    maxGroupSize: 1,
    access: ["public"],
    accessDetails: "Open to visitors during regular daytime hours; Spartan ID may be required late night.",
    accessibility: {
      stepFreeEntrance: "yes",
      stepFreeRoute: "yes",
      elevatorNeeded: "yes",
      elevatorAvailable: "yes",
      accessibleSeating: "yes",
      accessibleRestroomNearby: "yes",
      sensoryNotes: "Low background hum from HVAC; steady overhead lighting.",
      details: "Sample profile: elevator access from main lobby to 2nd floor.",
    },
    hours: MAIN_LIBRARY_HOURS,
    amenitiesNote: "Nearby water refill station and restrooms by the West Wing elevators.",
  }),

  defineStudySpot({
    id: "msu-library-1e-collab",
    name: "Main Library — 1st Floor Collaborative Commons",
    buildingName: "Main Library",
    campusArea: "Central Campus",
    floorLabel: "1st floor (East Wing)",
    roomOrArea: "Open booth & group table area",
    spotType: "lounge",
    lngLat: [-84.4821, 42.7307],
    coordinateAccuracy: "building_centroid",
    description:
      "Open group tables and booths near coffee and printers for collaborative sessions.",
    entranceNote: "Use the main north or south library entrance.",
    indoorDirections: "Keep straight past the service desk into the East Commons.",
    typicalNoise: "conversational",
    postedQuietRule: "conversation_allowed",
    privacy: "open",
    capacity: {
      range: [50, 80],
      status: "estimated",
      boundaryNote: "Open commons seating east of the main service desk.",
    },
    groupSuitability: "mixed",
    maxGroupSize: 6,
    access: ["public"],
    accessDetails: "Open seating without reservation; late-night ID policy unverified.",
    accessibility: {
      stepFreeEntrance: "yes",
      stepFreeRoute: "yes",
      elevatorNeeded: "no",
      elevatorAvailable: "yes",
      accessibleSeating: "yes",
      accessibleRestroomNearby: "yes",
      sensoryNotes: "Moderate foot traffic and cafe sound.",
      details: "Ground-level access from the main lobby.",
    },
    hours: MAIN_LIBRARY_HOURS,
    amenitiesNote: "Sparty's cafe and campus printers nearby.",
  }),

  defineStudySpot({
    id: "stem-2f-atrium",
    name: "STEM Teaching & Learning Facility — 2nd Floor Lounge",
    buildingName: "STEM Teaching & Learning Facility",
    campusArea: "Central Campus",
    floorLabel: "2nd floor",
    roomOrArea: "North window lounge & whiteboard tables",
    spotType: "lounge",
    lngLat: [-84.48284, 42.72622],
    coordinateAccuracy: "building_centroid",
    description:
      "Bright open tables overlooking Shaw Lane with whiteboards and power strips.",
    entranceNote: "Main entrance on the north side off Red Cedar Road / Shaw Lane.",
    indoorDirections:
      "Use the central grand staircase or west elevators up to the 2nd floor landing.",
    typicalNoise: "conversational",
    postedQuietRule: "none",
    privacy: "shared",
    capacity: {
      seats: 36,
      status: "estimated",
      boundaryNote: "Open lounge tables along the 2nd floor north overlook.",
    },
    groupSuitability: "small_group_friendly",
    maxGroupSize: 4,
    access: ["msu_affiliation_required"],
    accessDetails: "Open academic building during class hours; evening access may require MSU ID.",
    accessibility: {
      stepFreeEntrance: "yes",
      stepFreeRoute: "yes",
      elevatorNeeded: "yes",
      elevatorAvailable: "yes",
      accessibleSeating: "yes",
      accessibleRestroomNearby: "yes",
      sensoryNotes: "Natural daylight; echoey atrium acoustics between classes.",
      details: "Step-free atrium entrance and passenger elevators.",
    },
    hours: {
      status: "scheduled",
      weekly: [
        { days: [1, 2, 3, 4, 5], openTime: "07:00", closeTime: "22:00" },
        { days: [0, 6], openTime: "09:00", closeTime: "20:00" },
      ],
      displaySummary: "Mon–Fri 7:00 AM–10:00 PM · Sat–Sun 9:00 AM–8:00 PM (sample)",
      source: "Sample schedule placeholder (verify before publishing)",
    },
    amenitiesNote: "Mobile whiteboards and natural light.",
  }),

  defineStudySpot({
    id: "wells-hall-b-alcove",
    name: "Wells Hall — B-Wing Study Alcove",
    buildingName: "Wells Hall",
    campusArea: "Central Campus",
    floorLabel: "2nd floor",
    roomOrArea: "B-Wing hallway bench & alcove tables",
    spotType: "lounge",
    lngLat: [-84.48193, 42.72771],
    coordinateAccuracy: "building_centroid",
    description:
      "Compact nook convenient between lectures in Wells Hall; building hours need verification.",
    entranceNote: "Enter from Red Cedar Road near the B-Wing bridge.",
    indoorDirections: "Head up one level in B-Wing toward the central corridor overlook.",
    typicalNoise: "quiet",
    postedQuietRule: "none",
    privacy: "semi_private",
    groupSuitability: "small_group_friendly",
    maxGroupSize: 3,
    access: ["public"],
    accessDetails: "Academic building; quiet between class changeovers.",
    accessibility: {
      stepFreeEntrance: "yes",
      stepFreeRoute: "yes",
      elevatorNeeded: "yes",
      elevatorAvailable: "yes",
      accessibleSeating: "unknown",
      accessibleRestroomNearby: "yes",
      details: "Elevator reaches 2nd floor; table clearance not yet measured.",
    },
    hours: {
      status: "scheduled",
      weekly: [
        { days: [0], openTime: "11:30", closeTime: "13:00" },
        { days: [1, 2, 3, 4], openTime: "08:00", closeTime: "13:00" },
        { days: [5], openTime: "08:00", closeTime: "17:00" },
        { days: [6], openTime: "09:30", closeTime: "17:30" },
      ],
      displaySummary:
        "Sun 11:30 AM–1:00 PM · Mon–Thu 8:00 AM–1:00 PM · Fri 8:00 AM–5:00 PM · Sat 9:30 AM–5:30 PM",
      source: "Apple Maps (Wells Hall)",
    },
  }),

  defineStudySpot({
    id: "wells-hall-discombobulator",
    name: "Wells Hall Discombobulator",
    buildingName: "Wells Hall",
    campusArea: "Central Campus",
    floorLabel: "3rd floor (B-Wing atrium)",
    roomOrArea: "Atrium balcony table overlooking the hanging sculpture",
    spotType: "lounge",
    lngLat: [-84.48204, 42.72753],
    coordinateAccuracy: "verified_spot",
    description:
      "Open atrium overlook seating in the Wells Hall B-Wing addition beside Alice Aycock's suspended blue-and-white sculpture, with a multi-story glass curtain wall and natural daylight.",
    entranceNote:
      "Enter Wells Hall (619 Red Cedar Rd) through the B-Wing glass atrium entrance off Red Cedar Road.",
    indoorDirections:
      "From the B-Wing atrium lobby, take the stairs or elevator up to the 3rd floor atrium balcony railing facing the suspended sculpture.",
    typicalNoise: "conversational",
    postedQuietRule: "unknown",
    privacy: "open",
    capacity: {
      status: "unknown",
      boundaryNote:
        "Round atrium balcony tables beside the glass railing; total seating count not yet verified.",
    },
    groupSuitability: "small_group_friendly",
    access: ["public"],
    accessDetails:
      "Open academic building during standard daytime hours (typically weekdays); evening and weekend entry may require an MSU ID.",
    accessibility: {
      stepFreeEntrance: "yes",
      stepFreeRoute: "yes",
      elevatorNeeded: "yes",
      elevatorAvailable: "yes",
      accessibleSeating: "unknown",
      accessibleRestroomNearby: "yes",
      sensoryNotes:
        "Bright natural daylight from the multi-story glass curtain wall; open atrium acoustics between classes.",
      details:
        "Wells Hall provides barrier-free entrances and B-Wing elevators to upper atrium levels; table clearance not yet measured.",
    },
    hours: {
      status: "scheduled",
      weekly: [
        { days: [0], openTime: "11:30", closeTime: "13:00" },
        { days: [1, 2, 3, 4], openTime: "08:00", closeTime: "13:00" },
        { days: [5], openTime: "08:00", closeTime: "17:00" },
        { days: [6], openTime: "09:30", closeTime: "17:30" },
      ],
      displaySummary:
        "Sun 11:30 AM–1:00 PM · Mon–Thu 8:00 AM–1:00 PM · Fri 8:00 AM–5:00 PM · Sat 9:30 AM–5:30 PM",
      source: "Apple Maps (Wells Hall)",
    },
    photos: [
      {
        asset: "wells-hall-discombobulator",
        alt: "Round wood-top study table and mesh-back chairs on the Wells Hall B-Wing upper atrium balcony facing the suspended blue-and-white sculpture and tall glass windows",
        caption:
          "Wells Hall B-Wing atrium overlook by the hanging sculpture (42.72753° N, 84.48204° W).",
        status: "verified",
      },
    ],
    amenitiesNote:
      "Natural daylight, rolling mesh-back chairs, and nearby Wells Hall B-Wing restrooms and elevators.",
  }),

  defineStudySpot({
    id: "minskoff-2f-tables",
    name: "Minskoff Pavilion — 2nd Floor Atrium Tables",
    buildingName: "Edward J. Minskoff Pavilion",
    campusArea: "North Campus",
    floorLabel: "2nd floor",
    roomOrArea: "Overlook tables outside classrooms",
    spotType: "lounge",
    lngLat: [-84.47351, 42.72696],
    coordinateAccuracy: "building_centroid",
    description:
      "Modern study tables overlooking the Minskoff atrium; lively before/after business classes.",
    entranceNote: "Enter via Bogue Street or the Shaw Lane plaza doors.",
    indoorDirections: "Take the atrium stairs or east elevator to the 2nd floor.",
    typicalNoise: "conversational",
    postedQuietRule: "none",
    privacy: "open",
    capacity: {
      range: [25, 35],
      status: "estimated",
      boundaryNote: "2nd floor open atrium tables only (excludes reservable team rooms).",
    },
    groupSuitability: "mixed",
    maxGroupSize: 4,
    access: ["public"],
    accessDetails: "Public access during business building hours; team rooms require reservation.",
    accessibility: {
      stepFreeEntrance: "yes",
      stepFreeRoute: "yes",
      elevatorNeeded: "yes",
      elevatorAvailable: "yes",
      accessibleSeating: "yes",
      accessibleRestroomNearby: "yes",
      details: "Step-free atrium access with wide circulation paths.",
    },
    hours: MINSKOFF_PAVILION_HOURS,
    photos: [
      {
        asset: "minskoff-2f-atrium",
        alt: "Interior atrium of the Edward J. Minskoff Pavilion showing wood-slat ceiling, tiered wooden seating stairs, and 2nd floor study alcove",
        caption: "Edward J. Minskoff Pavilion atrium and 2nd floor overlook.",
        status: "verified",
      },
    ],
    amenitiesNote: "Panera / café counter on ground floor during daytime.",
  }),

  defineStudySpot({
    id: "minskoff-ground-study-rooms",
    name: "Minskoff Pavilion Study Rooms",
    buildingName: "Edward J. Minskoff Pavilion",
    campusArea: "North Campus",
    floorLabel: "Ground floor",
    roomOrArea: "Rooms are located across ground floor.",
    spotType: "study_room",
    lngLat: [-84.47351, 42.72696],
    coordinateAccuracy: "building_centroid",
    description: "Reservable study rooms in the Minskoff Pavilion",
    entranceNote: "Enter via Shaw Lane plaza doors.",
    indoorDirections: "Go directly down the stairs to the ground floor.",
    typicalNoise: "conversational",
    privacy: "private",
    access: ["reservation_required"],
    accessDetails: "Reserve a room via MSU Bookings.",
    bookingUrl:
      "https://bookings.cloud.microsoft/book/MinskoffPavilion@msu.edu/",
    hours: MINSKOFF_PAVILION_HOURS,
    photos: [
      {
        asset: "minskoff-ground-study-rooms",
        alt: "Minskoff Pavilion ground floor study room with white collaborative tables, rolling mesh chairs, wall-mounted monitors, and whiteboards",
        caption: "Minskoff Pavilion ground-floor reservable study room.",
        status: "verified",
      },
    ],
  }),

  defineStudySpot({
    id: "union-heritage-lounge",
    name: "MSU Union — 2nd Floor Lounge",
    buildingName: "MSU Union",
    campusArea: "North Campus",
    floorLabel: "2nd floor",
    roomOrArea: "Lounge seating overlooking Grand River Ave",
    spotType: "lounge",
    lngLat: [-84.48283, 42.73418],
    coordinateAccuracy: "building_centroid",
    description:
      "Comfortable lounge armchairs and shared study tables near campus dining.",
    entranceNote: "Enter from Grand River Avenue or the Abbot Road plaza.",
    indoorDirections: "Take the central staircase or elevator near the food court to the 2nd floor.",
    typicalNoise: "quiet",
    postedQuietRule: "none",
    privacy: "shared",
    groupSuitability: "mixed",
    access: ["public"],
    accessDetails: "Open to students and guests during Union operating hours.",
    accessibility: {
      stepFreeEntrance: "yes",
      stepFreeRoute: "yes",
      elevatorNeeded: "yes",
      elevatorAvailable: "yes",
      accessibleSeating: "unknown",
      accessibleRestroomNearby: "yes",
      details: "Main elevator serves 2nd floor; seating layout varies.",
    },
    hours: {
      status: "scheduled",
      weekly: [
        { days: [0, 1, 2, 3, 4, 5, 6], openTime: "07:00", closeTime: "23:00" },
      ],
      displaySummary: "Daily 7:00 AM–11:00 PM (sample)",
      source: "Sample schedule placeholder (verify before publishing)",
    },
  }),

  defineStudySpot({
    id: "comm-arts-atrium",
    name: "Communication Arts & Sciences — Atrium Nook",
    buildingName: "Communication Arts & Sciences",
    campusArea: "South Campus",
    floorLabel: "Ground floor",
    roomOrArea: "Central atrium seating pods",
    spotType: "cafe_area",
    lngLat: [-84.48161, 42.72227],
    coordinateAccuracy: "building_centroid",
    description:
      "Ground-floor tables in South Campus with quick food access nearby.",
    entranceNote: "Enter from Wilson Road or Trowbridge Road side.",
    indoorDirections: "Tables sit immediately inside the main central atrium.",
    typicalNoise: "conversational",
    postedQuietRule: "conversation_allowed",
    privacy: "open",
    groupSuitability: "small_group_friendly",
    maxGroupSize: 4,
    access: ["public"],
    accessDetails: "Open during academic building hours.",
    accessibility: {
      stepFreeEntrance: "yes",
      stepFreeRoute: "yes",
      elevatorNeeded: "no",
      elevatorAvailable: "yes",
      accessibleSeating: "yes",
      accessibleRestroomNearby: "yes",
      details: "Ground-floor entry directly into the atrium.",
    },
    hours: {
      status: "scheduled",
      weekly: [
        { days: [1, 2, 3, 4, 5], openTime: "07:30", closeTime: "21:00" },
      ],
      displaySummary: "Mon–Fri 7:30 AM–9:00 PM · Weekends unknown (sample)",
      source: "Sample schedule placeholder (verify before publishing)",
    },
  }),

  defineStudySpot({
    id: "brody-lower-study",
    name: "Brody Hall — Lower Level Study Room",
    buildingName: "Brody Hall",
    campusArea: "West Campus",
    floorLabel: "Lower level",
    roomOrArea: "Quiet enclosed study room",
    spotType: "study_room",
    lngLat: [-84.4962, 42.7318],
    coordinateAccuracy: "building_centroid",
    description:
      "Enclosed quiet study space in Brody Neighborhood away from the main dining floor.",
    entranceNote: "Main Brody Hall courtyard entrance.",
    indoorDirections: "Take the main elevator or stairs down one level past the dining entrance.",
    typicalNoise: "silent",
    postedQuietRule: "silent_zone",
    privacy: "private",
    capacity: {
      seats: 12,
      status: "estimated",
      boundaryNote: "Single enclosed study room on the lower level.",
    },
    groupSuitability: "individual_only",
    maxGroupSize: 2,
    access: ["building_restricted", "msu_affiliation_required"],
    accessDetails: "MSU student / resident access may apply during evening hours.",
    accessibility: {
      stepFreeEntrance: "yes",
      stepFreeRoute: "yes",
      elevatorNeeded: "yes",
      elevatorAvailable: "yes",
      accessibleSeating: "yes",
      accessibleRestroomNearby: "yes",
      details: "Lower level reachable via central passenger elevator.",
    },
    hours: {
      status: "scheduled",
      weekly: [
        { days: [0, 1, 2, 3, 4, 5, 6], openTime: "07:00", closeTime: "23:30" },
      ],
      displaySummary: "Daily 7:00 AM–11:30 PM (sample)",
      source: "Sample schedule placeholder (verify before publishing)",
    },
  }),
  libraryRoom("W201I", 6, 118515),
  libraryRoom("W201K", 3, 20663),
  libraryRoom("W201L", 5, 20668),
  libraryRoom("E102", 10, 158821),
  defineStudySpot({
    id: "union-quiet-lounge",
    name: "MSU Union — Quiet Study Lounge",
    buildingName: "MSU Union",
    campusArea: "North Campus",
    floorLabel: "1st floor",
    roomOrArea: "Quiet Study Lounge",
    spotType: "lounge",
    lngLat: [-84.48283, 42.73418],
    coordinateAccuracy: "building_centroid",
    description: "Comfortable seating for quiet, individual study in the southeast corner of the Union.",
    entranceNote: "Use the west entrance on Abbot Road. The ramp is to the right of the main doors.",
    indoorDirections: "On the first floor, head to the southeast corner, separate from the Main Lounge.",
    typicalNoise: "quiet",
    groupSuitability: "individual_only",
    access: ["public"],
    accessDetails: "During the academic year, the Union requires MSU ID from 6 PM until closing.",
    accessibility: {
      stepFreeEntrance: "yes",
      elevatorAvailable: "yes",
      details: "The west entrance has a ramp and an elevator just inside on the left. Confirm the route to the lounge on site.",
    },
    hours: {
      status: "unknown",
      displaySummary: "Academic year building hours are Mon–Sat 7 AM–11 PM and Sun 9 AM–11 PM. Check for holiday and summer changes.",
      source: "https://union.msu.edu/about/buildinginfo",
      lastVerifiedAt: "2026-12-25",
    },
    verificationStatus: "source_checked",
    verificationSource: "https://union.msu.edu/study_spaces",
    lastVerifiedAt: "2026-12-25",
    isSampleData: false,
  }),
];

/**
 * Generates clearly labeled sample observations relative to `referenceTimeMs`
 * so recent, aging, expired, and disputed condition states can be explored in the prototype.
 */
export function createSampleObservations(
  referenceTimeMs: number,
): ObservationEvent[] {
  const minutesAgoIso = (minutes: number) =>
    new Date(referenceTimeMs - minutes * 60_000).toISOString();

  return [
    {
      id: "sample-obs-lib-2w-1",
      schemaVersion: CATEGORY_SCHEMA_VERSION,
      idempotencyKey: "sample-lib-2w-1",
      spotId: "msu-library-2w-quiet",
      spotRevision: 1,
      kind: "both",
      occupancy: "low",
      noise: "quiet",
      approximateCount: null,
      countMethod: null,
      observedAt: minutesAgoIso(6),
      receivedAt: minutesAgoIso(6),
      timezone: DEFAULT_TIMEZONE,
      sourceClass: "trained_verifier",
      collectionMethod: "sample_seed",
      contributorRef: "sample-verifier-1",
      validationResult: "valid",
      qualityFlags: ["sample_data"],
      isSampleData: true,
    },
    {
      id: "sample-obs-stem-1",
      schemaVersion: CATEGORY_SCHEMA_VERSION,
      idempotencyKey: "sample-stem-1",
      spotId: "stem-2f-atrium",
      spotRevision: 1,
      kind: "both",
      occupancy: "moderate",
      noise: "conversational",
      approximateCount: null,
      countMethod: null,
      observedAt: minutesAgoIso(4),
      receivedAt: minutesAgoIso(4),
      timezone: DEFAULT_TIMEZONE,
      sourceClass: "trained_verifier",
      collectionMethod: "sample_seed",
      contributorRef: "sample-verifier-1",
      validationResult: "valid",
      qualityFlags: ["sample_data"],
      isSampleData: true,
    },
    {
      id: "sample-obs-stem-2",
      schemaVersion: CATEGORY_SCHEMA_VERSION,
      idempotencyKey: "sample-stem-2",
      spotId: "stem-2f-atrium",
      spotRevision: 1,
      kind: "occupancy",
      occupancy: "moderate",
      noise: null,
      approximateCount: null,
      countMethod: null,
      observedAt: minutesAgoIso(9),
      receivedAt: minutesAgoIso(9),
      timezone: DEFAULT_TIMEZONE,
      sourceClass: "trained_verifier",
      collectionMethod: "sample_seed",
      contributorRef: "sample-verifier-2",
      validationResult: "valid",
      qualityFlags: ["sample_data"],
      isSampleData: true,
    },
    {
      id: "sample-obs-minskoff-1",
      schemaVersion: CATEGORY_SCHEMA_VERSION,
      idempotencyKey: "sample-minskoff-1",
      spotId: "minskoff-2f-tables",
      spotRevision: 1,
      kind: "both",
      occupancy: "high",
      noise: "conversational",
      approximateCount: null,
      countMethod: null,
      observedAt: minutesAgoIso(19),
      receivedAt: minutesAgoIso(19),
      timezone: DEFAULT_TIMEZONE,
      sourceClass: "student_report",
      collectionMethod: "sample_seed",
      contributorRef: "sample-contributor-1",
      validationResult: "valid",
      qualityFlags: ["sample_data"],
      isSampleData: true,
    },
    {
      id: "sample-obs-lib-1e-1",
      schemaVersion: CATEGORY_SCHEMA_VERSION,
      idempotencyKey: "sample-lib-1e-1",
      spotId: "msu-library-1e-collab",
      spotRevision: 1,
      kind: "occupancy",
      occupancy: "low",
      noise: null,
      approximateCount: null,
      countMethod: null,
      observedAt: minutesAgoIso(5),
      receivedAt: minutesAgoIso(5),
      timezone: DEFAULT_TIMEZONE,
      sourceClass: "student_report",
      collectionMethod: "sample_seed",
      contributorRef: "sample-contributor-2",
      validationResult: "valid",
      qualityFlags: ["sample_data"],
      isSampleData: true,
    },
    {
      id: "sample-obs-lib-1e-2",
      schemaVersion: CATEGORY_SCHEMA_VERSION,
      idempotencyKey: "sample-lib-1e-2",
      spotId: "msu-library-1e-collab",
      spotRevision: 1,
      kind: "occupancy",
      occupancy: "high",
      noise: null,
      approximateCount: null,
      countMethod: null,
      observedAt: minutesAgoIso(8),
      receivedAt: minutesAgoIso(8),
      timezone: DEFAULT_TIMEZONE,
      sourceClass: "student_report",
      collectionMethod: "sample_seed",
      contributorRef: "sample-contributor-3",
      validationResult: "valid",
      qualityFlags: ["sample_data"],
      isSampleData: true,
    },
    {
      id: "sample-obs-union-expired",
      schemaVersion: CATEGORY_SCHEMA_VERSION,
      idempotencyKey: "sample-union-expired",
      spotId: "union-heritage-lounge",
      spotRevision: 1,
      kind: "both",
      occupancy: "low",
      noise: "quiet",
      approximateCount: null,
      countMethod: null,
      observedAt: minutesAgoIso(45),
      receivedAt: minutesAgoIso(45),
      timezone: DEFAULT_TIMEZONE,
      sourceClass: "trained_verifier",
      collectionMethod: "sample_seed",
      contributorRef: "sample-verifier-1",
      validationResult: "valid",
      qualityFlags: ["sample_data"],
      isSampleData: true,
    },
  ];
}
