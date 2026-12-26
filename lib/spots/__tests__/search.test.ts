import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { defineStudySpot, studyspots } from "../../../data/spots";
import { DEFAULT_FILTERS } from "../constants";
import { countActiveFilters, filterSpots } from "../filters";
import type { CurrentConditionSummary, ScheduleEvaluation, StudySpot } from "../types";

const emptyConditions = new Map<string, CurrentConditionSummary>();
const emptySchedules = new Map<string, ScheduleEvaluation>();

const DSL_STUDY_ROOM_IDS = [
  "msu-library-w201i",
  "msu-library-w201k",
  "msu-library-w201l",
];
const LIBRARY_2W_IDS = ["msu-library-2w-quiet", ...DSL_STUDY_ROOM_IDS];
const LIBRARY_1E_IDS = ["msu-library-1e-collab", "msu-library-e102"];
const LIBRARY_IDS = [
  "msu-library-2w-quiet",
  "msu-library-1e-collab",
  ...DSL_STUDY_ROOM_IDS,
  "msu-library-e102",
];
const UNION_IDS = ["union-heritage-lounge", "union-quiet-lounge"];
const FIRST_FLOOR_IDS = [...LIBRARY_1E_IDS, "union-quiet-lounge"];
const STUDY_ROOM_IDS = [
  "minskoff-ground-study-rooms",
  "brody-lower-study",
  ...DSL_STUDY_ROOM_IDS,
  "msu-library-e102",
];
const LOUNGE_IDS = [
  "msu-library-1e-collab",
  "stem-2f-atrium",
  "wells-hall-b-alcove",
  "wells-hall-discombobulator",
  "minskoff-2f-tables",
  ...UNION_IDS,
];

function searchIds(query: string, catalog: StudySpot[] = studyspots): string[] {
  return filterSpots(catalog, emptyConditions, emptySchedules, {
    ...DEFAULT_FILTERS,
    searchQuery: query,
  }).map((spot) => spot.id);
}

describe("campus catalog search", () => {
  it("returns all spots for empty, whitespace, or punctuation-only queries", () => {
    const allIds = studyspots.map((spot) => spot.id);
    assert.deepEqual(searchIds(""), allIds);
    assert.deepEqual(searchIds("   "), allIds);
    assert.deepEqual(searchIds("--- !!!"), allIds);
  });

  it("matches multiword queries regardless of word order", () => {
    assert.deepEqual(searchIds("quiet west library"), ["msu-library-2w-quiet"]);
    assert.deepEqual(searchIds("tables minskoff 2nd"), ["minskoff-2f-tables"]);
    assert.deepEqual(searchIds("rooms study minskoff"), ["minskoff-ground-study-rooms"]);
    assert.deepEqual(searchIds("room quiet brody"), ["brody-lower-study"]);
    assert.deepEqual(searchIds("discombobulator wells"), ["wells-hall-discombobulator"]);
    assert.deepEqual(searchIds("whiteboard stem"), ["stem-2f-atrium"]);
  });

  it("handles punctuation, ampersands, apostrophes, and diacritics", () => {
    assert.deepEqual(searchIds("Café area"), ["comm-arts-atrium"]);
    assert.deepEqual(searchIds("cafe area"), ["comm-arts-atrium"]);
    assert.deepEqual(searchIds("Communication Arts & Sciences"), ["comm-arts-atrium"]);
    assert.deepEqual(searchIds("communication arts and sciences"), ["comm-arts-atrium"]);
    assert.deepEqual(searchIds("MSU-Union, 2nd floor!"), ["union-heritage-lounge"]);
    assert.deepEqual(searchIds("B-Wing"), [
      "wells-hall-b-alcove",
      "wells-hall-discombobulator",
    ]);
    assert.deepEqual(searchIds("b wing"), [
      "wells-hall-b-alcove",
      "wells-hall-discombobulator",
    ]);
    assert.deepEqual(searchIds("Aycock's sculpture"), ["wells-hall-discombobulator"]);
    assert.deepEqual(searchIds("aycocks sculpture"), ["wells-hall-discombobulator"]);
  });

  it("supports common MSU campus aliases and abbreviations", () => {
    assert.deepEqual(searchIds("lib"), LIBRARY_IDS);
    assert.deepEqual(searchIds("msu lib quiet"), ["msu-library-2w-quiet"]);
    assert.deepEqual(searchIds("2w"), LIBRARY_2W_IDS);
    assert.deepEqual(searchIds("1e"), LIBRARY_1E_IDS);
    assert.deepEqual(searchIds("cas"), ["comm-arts-atrium"]);
    assert.deepEqual(searchIds("comm arts"), ["comm-arts-atrium"]);
    assert.deepEqual(searchIds("commarts"), ["comm-arts-atrium"]);
    assert.deepEqual(searchIds("comarts"), ["comm-arts-atrium"]);
    assert.deepEqual(searchIds("broad"), [
      "minskoff-2f-tables",
      "minskoff-ground-study-rooms",
    ]);
    assert.deepEqual(searchIds("broad study rooms"), ["minskoff-ground-study-rooms"]);
    assert.deepEqual(searchIds("student union"), UNION_IDS);
    assert.deepEqual(searchIds("stem building"), ["stem-2f-atrium"]);
    assert.deepEqual(searchIds("wells"), [
      "wells-hall-b-alcove",
      "wells-hall-discombobulator",
    ]);
  });

  it("matches floor variants across numbered, ground, and lower levels", () => {
    assert.deepEqual(searchIds("1f"), FIRST_FLOOR_IDS);
    assert.deepEqual(searchIds("first floor"), FIRST_FLOOR_IDS);
    assert.deepEqual(searchIds("floor 1 library"), LIBRARY_1E_IDS);

    assert.deepEqual(searchIds("2f library"), LIBRARY_2W_IDS);
    assert.deepEqual(searchIds("second floor union"), ["union-heritage-lounge"]);
    assert.deepEqual(searchIds("level 2 wells"), ["wells-hall-b-alcove"]);
    assert.deepEqual(searchIds("2nd fl minskoff"), ["minskoff-2f-tables"]);

    assert.deepEqual(searchIds("3f"), ["wells-hall-discombobulator"]);
    assert.deepEqual(searchIds("third floor"), ["wells-hall-discombobulator"]);
    assert.deepEqual(searchIds("floor 3 wells"), ["wells-hall-discombobulator"]);

    assert.deepEqual(searchIds("gf"), [
      "minskoff-ground-study-rooms",
      "comm-arts-atrium",
    ]);
    assert.deepEqual(searchIds("ground floor"), [
      "minskoff-ground-study-rooms",
      "comm-arts-atrium",
    ]);

    assert.deepEqual(searchIds("ll"), ["brody-lower-study"]);
    assert.deepEqual(searchIds("basement"), ["brody-lower-study"]);
    assert.deepEqual(searchIds("brody lower level"), ["brody-lower-study"]);
  });

  it("matches category labels, singular/plural forms, and cafe synonyms", () => {
    assert.deepEqual(searchIds("library floor"), LIBRARY_IDS);
    assert.deepEqual(searchIds("library floors"), LIBRARY_IDS);
    assert.deepEqual(searchIds("study room"), STUDY_ROOM_IDS);
    assert.deepEqual(searchIds("study rooms"), STUDY_ROOM_IDS);
    assert.deepEqual(searchIds("cafe"), ["comm-arts-atrium"]);
    assert.deepEqual(searchIds("cafes"), ["comm-arts-atrium"]);
    assert.deepEqual(searchIds("coffee"), [
      "msu-library-1e-collab",
      "comm-arts-atrium",
    ]);
    assert.deepEqual(searchIds("lounges"), LOUNGE_IDS);

    const syntheticLibraryFloor = defineStudySpot({
      id: "test-lib-floor",
      name: "Quiet Annex",
      buildingName: "Annex Hall",
      spotType: "library_floor",
      lngLat: [-84.48, 42.73],
    });
    assert.deepEqual(searchIds("library floor", [syntheticLibraryFloor]), [
      "test-lib-floor",
    ]);
    assert.deepEqual(searchIds("libraries", [syntheticLibraryFloor]), [
      "test-lib-floor",
    ]);

    const outdoorSpot = defineStudySpot({
      id: "test-outdoor-lawn",
      name: "Beaumont Tower Lawn",
      buildingName: "Beaumont Tower",
      spotType: "outdoor",
      lngLat: [-84.48, 42.73],
    });
    assert.deepEqual(searchIds("outside", [outdoorSpot]), ["test-outdoor-lawn"]);
    assert.deepEqual(searchIds("outdoors", [outdoorSpot]), ["test-outdoor-lawn"]);
  });

  it("finds library room codes, DSL rooms, and MSU Union spots", () => {
    assert.deepEqual(searchIds("W201I"), ["msu-library-w201i"]);
    assert.deepEqual(searchIds("w201i"), ["msu-library-w201i"]);
    assert.deepEqual(searchIds("W201K"), ["msu-library-w201k"]);
    assert.deepEqual(searchIds("W201L"), ["msu-library-w201l"]);
    assert.deepEqual(searchIds("E102"), ["msu-library-e102"]);
    assert.deepEqual(searchIds("e102"), ["msu-library-e102"]);
    assert.deepEqual(searchIds("library e102"), ["msu-library-e102"]);

    assert.deepEqual(searchIds("DSL"), DSL_STUDY_ROOM_IDS);
    assert.deepEqual(searchIds("dsl"), DSL_STUDY_ROOM_IDS);
    assert.deepEqual(searchIds("Digital Scholarship Lab"), DSL_STUDY_ROOM_IDS);
    assert.deepEqual(searchIds("dsl w201k"), ["msu-library-w201k"]);

    assert.deepEqual(searchIds("union"), UNION_IDS);
    assert.deepEqual(searchIds("msu union quiet"), UNION_IDS);
    assert.deepEqual(searchIds("union 1f"), ["union-quiet-lounge"]);
    assert.deepEqual(searchIds("first floor union"), ["union-quiet-lounge"]);
  });

  it("shows live results for incomplete names without matching unrelated prose", () => {
    assert.deepEqual(searchIds("li"), searchIds("lib"));
    assert.ok(searchIds("we").includes("wells-hall-discombobulator"));
    assert.deepEqual(searchIds("mi"), searchIds("minskoff"));
    assert.deepEqual(searchIds("minskoff st"), ["minskoff-ground-study-rooms"]);
    assert.deepEqual(searchIds("z"), ["msu-library-2w-quiet"]); // Quiet Zone
    assert.deepEqual(searchIds("zx"), []);
  });

  it("avoids misleading matches", () => {
    // Ground floor shouldn't match 1st floor or Minskoff 2F (whose amenitiesNote mentions ground floor)
    assert.equal(searchIds("1st floor").includes("comm-arts-atrium"), false);
    assert.equal(searchIds("1st floor").includes("minskoff-ground-study-rooms"), false);
    assert.equal(searchIds("ground floor").includes("minskoff-2f-tables"), false);

    // Multiword AND semantics reject mismatched combinations
    assert.deepEqual(searchIds("main library 3rd floor"), []);
    assert.deepEqual(searchIds("quiet minskoff study room"), []);
    assert.deepEqual(searchIds("2f brody"), []);
    assert.deepEqual(searchIds("xyznonexistent"), []);

    assert.deepEqual(searchIds("librarx"), []);
  });

  it("keeps search separate from countActiveFilters and composes with hard filters", () => {
    const withSearch = { ...DEFAULT_FILTERS, searchQuery: "quiet library" };
    assert.equal(countActiveFilters(withSearch), 0);

    const filtered = filterSpots(studyspots, emptyConditions, emptySchedules, {
      ...DEFAULT_FILTERS,
      searchQuery: "minskoff",
      spotType: "study_room",
    }).map((spot) => spot.id);
    assert.deepEqual(filtered, ["minskoff-ground-study-rooms"]);
  });
});
