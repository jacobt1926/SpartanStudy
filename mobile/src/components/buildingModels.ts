import brody01 from "../../assets/models/brody-01.json";
import brodySlab from "../../assets/models/brody-slab.json";
import stem02 from "../../assets/models/stem-02.json";
import stemSlab from "../../assets/models/stem-slab.json";
import minskoffG from "../../assets/models/minskoff-g.json";
import minskoff02 from "../../assets/models/minskoff-02.json";
import minskoffSlab from "../../assets/models/minskoff-slab.json";
import wells02 from "../../assets/models/wells-02.json";
import wells03 from "../../assets/models/wells-03.json";
import wellsSlab from "../../assets/models/wells-slab.json";
import type { BuildingModelSpec } from "./buildingScene";

export const BRODY_MODEL: BuildingModelSpec = {
  key: "brody",
  title: "Brody Hall",
  asset: require("../../assets/models/brody.glb"),
  poster: require("../../assets/models/brody.png"),
  markers: ["brody-lower-study"],
  cutaway: { slab: brodySlab, roofY: 21 },
  floors: [
    {
      id: "01",
      label: "First floor",
      spotFloor: "Lower level",
      floorName: "CAMPUS-0313-01",
      units: brody01,
      featuredRooms: ["140"],
      section: { y: 5.35, beacon: [-0.74, 6.45] },
    },
  ],
  baseHalfHeight: 76,
  targetY: 7,
  exteriorYaw: 0.437,
  exteriorElevation: 0.63,
  floorTarget: [0, 7, 0],
  floorZoom: 1.32,
  minZoom: 0.6,
  maxZoom: 6.0,
};

export const WELLS_MODEL: BuildingModelSpec = {
  key: "wells",
  title: "Wells Hall",
  asset: require("../../assets/models/wells.glb"),
  poster: require("../../assets/models/wells.png"),
  markers: ["wells-hall-b-alcove", "wells-hall-discombobulator"],
  hiddenExteriorPrefixes: ["Level 02", "Level 03"],
  cutaway: { slab: wellsSlab, roofY: 34 },
  floors: [
    {
      id: "02",
      label: "Second floor",
      spotFloor: "2nd floor",
      floorName: "CAMPUS-0050-02",
      units: wells02,
      featuredRooms: ["B235"],
      section: { y: 4.9, beacon: [9.75, 7.8] },
    },
    {
      id: "03",
      label: "Third floor",
      spotFloor: "3rd floor",
      floorName: "CAMPUS-0050-03",
      units: wells03,
      featuredRooms: ["B335"],
      section: { y: 9.1, beacon: [0.8, 6.9] },
    },
  ],
  baseHalfHeight: 124,
  targetY: 5,
  exteriorYaw: -0.574,
  exteriorElevation: 0.62,
  floorTarget: [3, 5, 6],
  floorZoom: 2.35,
  minZoom: 0.6,
  maxZoom: 6.0,
};

export const MINSKOFF_MODEL: BuildingModelSpec = {
  key: "minskoff",
  title: "Minskoff Pavilion",
  asset: require("../../assets/models/minskoff.glb"),
  poster: require("../../assets/models/minskoff.png"),
  markers: ["minskoff-ground-study-rooms", "minskoff-2f-tables"],
  cutaway: { slab: minskoffSlab, roofY: 19 },
  floors: [
    {
      id: "G",
      label: "Ground floor",
      floorName: "CAMPUS-0080-G",
      units: minskoffG,
      featuredRooms: [
        "M018", "M017", "EP5", "EP6", "M009", "M008", "M007", "M038",
        "M037", "M036", "M035", "M034", "M028", "M027", "M026", "M025",
      ],
      section: { y: 2.02, beacon: [-1, 16] },
    },
    {
      id: "02",
      label: "Second floor",
      spotFloor: "2nd floor",
      floorName: "CAMPUS-0080-02",
      units: minskoff02,
      featuredRooms: ["2HW12"],
      section: { y: 4.14, beacon: [-1, -13] },
    },
  ],
  baseHalfHeight: 60,
  targetY: 7,
  exteriorYaw: 1.178,
  exteriorElevation: 0.62,
  floorTarget: [2, 1, 0],
  floorZoom: 1.32,
  minZoom: 0.6,
  maxZoom: 6,
};

export const STEM_MODEL: BuildingModelSpec = {
  key: "stem",
  title: "STEM Teaching & Learning Facility",
  asset: require("../../assets/models/stem.glb"),
  poster: require("../../assets/models/stem.png"),
  markers: ["stem-2f-atrium"],
  cutaway: { slab: stemSlab, roofY: 23 },
  floors: [
    {
      id: "02",
      label: "Second floor",
      spotFloor: "2nd floor",
      floorName: "CAMPUS-0061-02",
      units: stem02,
      featuredRooms: ["2HW6"],
      section: { y: 4.572, beacon: [-15, -45] },
    },
  ],
  baseHalfHeight: 79,
  targetY: 8,
  exteriorYaw: -2.606,
  exteriorElevation: 0.63,
  floorTarget: [-4, 4.572, -20],
  floorZoom: 1.48,
  minZoom: 0.6,
  maxZoom: 6,
};

const MODELS_BY_SPOT_ID: Record<string, BuildingModelSpec> = {
  "stem-2f-atrium": STEM_MODEL,
  "minskoff-ground-study-rooms": MINSKOFF_MODEL,
  "minskoff-2f-tables": MINSKOFF_MODEL,
  "brody-lower-study": BRODY_MODEL,
  "wells-hall-b-alcove": WELLS_MODEL,
  "wells-hall-discombobulator": WELLS_MODEL,
};

export function getBuildingModelForSpot(
  spotId: string | null | undefined,
): BuildingModelSpec | undefined {
  return spotId ? MODELS_BY_SPOT_ID[spotId] : undefined;
}

export function getBuildingModelForSpots(
  spotIds: readonly (string | null | undefined)[],
): BuildingModelSpec | undefined {
  for (const spotId of spotIds) {
    const model = getBuildingModelForSpot(spotId);
    if (model) return model;
  }
  return undefined;
}

export function getBuildingFloorIdForSpotFloor(
  model: BuildingModelSpec | undefined,
  spotFloor: string | null | undefined,
): string | null {
  if (!model || !spotFloor) return null;
  const normalized = spotFloor.trim().toLowerCase();
  const direct = model.floors.find(
    (floor) =>
      floor.spotFloor?.toLowerCase() === normalized ||
      floor.label.toLowerCase() === normalized ||
      floor.id.toLowerCase() === normalized,
  );
  if (direct) return direct.id;
  const numberMatch = normalized.match(/\d+/);
  if (numberMatch) {
    const num = Number(numberMatch[0]);
    const numeric = model.floors.find((floor) => Number(floor.id) === num);
    if (numeric) return numeric.id;
  }
  return null;
}
