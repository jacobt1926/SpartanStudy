import React, { useEffect, useMemo, useRef, useState } from "react";
import { Animated, StyleSheet, View } from "react-native";
import { DEFAULT_FILTERS } from "@/lib/spots/constants";
import { groupId, groupSpots, type SpotGroup } from "@/lib/spots/buildings";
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
  const [buildingId, setBuildingId] = useState<string | null>(null);
  const [detailSpotId, setDetailSpotId] = useState<string | null>(null);
  const [sheetPeekHeight, setSheetPeekHeight] = useState<number | null>(null);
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

  const groups = useMemo(() => groupSpots(initialSpots, filteredSpots), [initialSpots, filteredSpots]);
  const building = groups.find((group) => group.id === buildingId);
  useEffect(() => {
    if (!building) setBuildingId(null);
  }, [building]);
  const selectGroup = (group: SpotGroup | null) => {
    setBuildingId(group && group.spots.length > 1 ? group.id : null);
    setSelectedSpotId(group?.spots.length === 1 ? group.anchor.id : null);
  };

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
    building?.matches[0] ?? filteredSpots.find((spot) => spot.id === visibleSelectedSpotId) ?? null;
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
    setBuildingId(null);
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
          groups={groups}
          selectedGroupId={selectedSpot ? groupId(selectedSpot) : null}
          sheetVisibleHeight={sheetVisibleHeight}
          sheetPeekHeight={sheetPeekHeight}
          onSelectGroup={selectGroup}
        />
      ) : (
        <SpotListView
          groups={groups}
          onOpenGroup={(group) => {
            selectGroup(group);
            setViewMode("map");
          }}
          spots={filteredSpots}
          selectedSpotId={visibleSelectedSpotId}
          conditionsById={conditionsById}
          schedulesById={schedulesById}
          includeUnknown={filters.includeUnknown}
          onSelectAndOpenDetails={(spotId) => {
            setBuildingId(null);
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
          building={building}
          schedules={schedulesById}
          nowMs={nowMs}
          onOpenSpot={setDetailSpotId}
          spot={selectedSpot}
          condition={selectedCondition}
          schedule={selectedSchedule}
          sheetVisibleHeight={sheetVisibleHeight}
          onPeekHeightChange={setSheetPeekHeight}
          onAddObservation={handleAddObservation}
          onClose={() => selectGroup(null)}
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
        nowMs={nowMs}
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
