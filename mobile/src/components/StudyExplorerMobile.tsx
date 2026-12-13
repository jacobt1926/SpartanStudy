import React, { useEffect, useMemo, useRef, useState } from "react";
import { Animated, StyleSheet, View } from "react-native";
import { DEFAULT_FILTERS } from "@/lib/spots/constants";
import { countActiveFilters, filterSpots } from "@/lib/spots/filters";
import { deriveCurrentCondition } from "@/lib/spots/observations";
import { spotRepository } from "@/lib/spots/repository";
import { evaluateSpotSchedule } from "@/lib/spots/schedule";
import type {
  CurrentConditionSummary,
  ObservationEvent,
  ScheduleEvaluation,
  SpotFilters,
} from "@/lib/spots/types";
import { useCampusClock } from "../hooks/useCampusClock";
import { COLORS } from "../theme";
import { CampusMapView } from "./CampusMapView";
import { DiscoveryHeader, type DiscoveryViewMode } from "./DiscoveryHeader";
import { FilterModal } from "./FilterModal";
import {
  SHEET_DISMISSED_HEIGHT,
  SpotBottomSheet,
} from "./SpotBottomSheet";
import { SpotDetailModal } from "./SpotDetailModal";
import { SpotListView } from "./SpotListView";

export function StudyExplorerMobile() {
  const nowMs = useCampusClock();
  const initialSpots = useMemo(() => spotRepository.getAllSpots(), []);

  const [viewMode, setViewMode] = useState<DiscoveryViewMode>("map");
  const [filters, setFilters] = useState<SpotFilters>(DEFAULT_FILTERS);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [selectedSpotId, setSelectedSpotId] = useState<string | null>(null);
  const [detailSpotId, setDetailSpotId] = useState<string | null>(null);
  const [recordedObservations, setRecordedObservations] = useState<
    ObservationEvent[]
  >([]);
  const sheetVisibleHeight = useRef(
    new Animated.Value(SHEET_DISMISSED_HEIGHT),
  ).current;

  useEffect(() => {
    if (viewMode !== "map") {
      sheetVisibleHeight.stopAnimation();
      sheetVisibleHeight.setValue(SHEET_DISMISSED_HEIGHT);
    }
  }, [viewMode, sheetVisibleHeight]);

  const sampleObservations = useMemo(
    () => spotRepository.getSampleObservations(nowMs),
    [nowMs],
  );

  const allObservations = useMemo(
    () => [...recordedObservations, ...sampleObservations],
    [recordedObservations, sampleObservations],
  );

  const conditionsById = useMemo(() => {
    const map = new Map<string, CurrentConditionSummary>();
    for (const spot of initialSpots) {
      map.set(spot.id, deriveCurrentCondition(spot, allObservations, nowMs));
    }
    return map;
  }, [initialSpots, allObservations, nowMs]);

  const schedulesById = useMemo(() => {
    const map = new Map<string, ScheduleEvaluation>();
    for (const spot of initialSpots) {
      map.set(spot.id, evaluateSpotSchedule(spot, nowMs));
    }
    return map;
  }, [initialSpots, nowMs]);

  const filteredSpots = useMemo(
    () => filterSpots(initialSpots, conditionsById, schedulesById, filters),
    [initialSpots, conditionsById, schedulesById, filters],
  );

  const activeFilterCount = useMemo(
    () => countActiveFilters(filters),
    [filters],
  );

  const visibleSelectedSpotId = filteredSpots.some(
    (spot) => spot.id === selectedSpotId,
  )
    ? selectedSpotId
    : null;

  const selectedSpot =
    filteredSpots.find((spot) => spot.id === visibleSelectedSpotId) ?? null;
  const selectedCondition = selectedSpot
    ? conditionsById.get(selectedSpot.id)
    : undefined;
  const selectedSchedule = selectedSpot
    ? schedulesById.get(selectedSpot.id)
    : undefined;

  const detailSpot =
    initialSpots.find((spot) => spot.id === detailSpotId) ?? null;
  const detailCondition = detailSpot
    ? conditionsById.get(detailSpot.id)
    : undefined;
  const detailSchedule = detailSpot
    ? schedulesById.get(detailSpot.id)
    : undefined;

  const handleAddObservation = (event: ObservationEvent) => {
    setRecordedObservations((prev) => [event, ...prev]);
  };

  const handleShowOnMap = (spotId: string) => {
    setDetailSpotId(null);
    setSelectedSpotId(spotId);
    setViewMode("map");
  };

  return (
    <View style={styles.shell}>
      <DiscoveryHeader
        searchQuery={filters.searchQuery}
        onSearchChange={(searchQuery) =>
          setFilters((prev) => ({ ...prev, searchQuery }))
        }
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        activeFilterCount={activeFilterCount}
        onOpenFilters={() => setIsFilterOpen(true)}
      />

      {viewMode === "map" ? (
        <CampusMapView
          spots={filteredSpots}
          selectedSpotId={visibleSelectedSpotId}
          sheetVisibleHeight={sheetVisibleHeight}
          onSelectSpot={setSelectedSpotId}
        />
      ) : (
        <SpotListView
          spots={filteredSpots}
          selectedSpotId={visibleSelectedSpotId}
          conditionsById={conditionsById}
          schedulesById={schedulesById}
          includeUnknown={filters.includeUnknown}
          onSelectAndOpenDetails={(spotId) => {
            setSelectedSpotId(spotId);
            setDetailSpotId(spotId);
          }}
          onShowOnMap={handleShowOnMap}
          onEnableUnknown={() =>
            setFilters((prev) => ({ ...prev, includeUnknown: true }))
          }
          onResetFilters={() => setFilters(DEFAULT_FILTERS)}
        />
      )}

      {viewMode === "map" && (
        <SpotBottomSheet
          spot={selectedSpot}
          condition={selectedCondition}
          schedule={selectedSchedule}
          sheetVisibleHeight={sheetVisibleHeight}
          onAddObservation={handleAddObservation}
          onClose={() => setSelectedSpotId(null)}
        />
      )}

      <FilterModal
        isOpen={isFilterOpen}
        filters={filters}
        matchCount={filteredSpots.length}
        onChange={setFilters}
        onClose={() => setIsFilterOpen(false)}
      />

      <SpotDetailModal
        spot={detailSpot}
        condition={detailCondition}
        schedule={detailSchedule}
        showOnMapButton={viewMode === "list"}
        onClose={() => setDetailSpotId(null)}
        onShowOnMap={() => {
          if (detailSpot) {
            handleShowOnMap(detailSpot.id);
          }
        }}
        onAddObservation={handleAddObservation}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  shell: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
});
