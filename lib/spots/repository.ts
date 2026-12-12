import { createSampleObservations, studyspots } from "@/data/spots";
import type { ObservationEvent, StudySpot } from "./types";

/**
 * Repository boundary separating UI components from the backing store.
 * Swap this local implementation for Supabase/PostGIS queries in later phases without touching UI code.
 */
export interface SpotRepository {
  getAllSpots(): StudySpot[];
  getSampleObservations(referenceTimeMs: number): ObservationEvent[];
}

class LocalSampleSpotRepository implements SpotRepository {
  getAllSpots(): StudySpot[] {
    return studyspots;
  }

  getSampleObservations(referenceTimeMs: number): ObservationEvent[] {
    return createSampleObservations(referenceTimeMs);
  }
}

export const spotRepository: SpotRepository = new LocalSampleSpotRepository();
