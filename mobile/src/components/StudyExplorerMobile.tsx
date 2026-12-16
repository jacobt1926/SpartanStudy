import React, { useEffect, useMemo, useRef, useState } from "react";
import { Animated, StyleSheet, View } from "react-native";
import { DEFAULT_FILTERS } from "@/lib/spots/constants";
import {
  buildingFloors,
  floorName,
  groupId,
  groupSpots,
  type SpotGroup,
} from "@/lib/spots/buildings";
import { countActiveFilters, filterSpots } from "@/lib/spots/filters";
import { deriveCurrentCondition } from "@/lib/spots/observations";
import { spotRepository } from "@/lib/spots/repository";
import { evaluateSpotSchedule } from "@/lib/spots/schedule";
import type {
  CurrentConditionSummary,
  ObservationEvent,
  ScheduleEvaluation,
  SpotFilters,
  StudySpot,
} from "@/lib/spots/types";
import { useCampusClock } from "../hooks/useCampusClock";
import { COLORS } from "../theme";
import { BuildingMapOverlay } from "./BuildingModel";
import {
  getBuildingFloorIdForSpotFloor,
  getBuildingModelForSpot,
  getBuildingModelForSpots,
} from "./buildingModels";
import type { BuildingModelSpec } from "./buildingScene";
import { CampusMapView } from "./CampusMapView";
import { DiscoveryHeader, type DiscoveryViewMode } from "./DiscoveryHeader";
import { FilterModal } from "./FilterModal";
import {
  SHEET_DISMISSED_HEIGHT,
  SpotBottomSheet,
  type SheetDetent,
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
  const [sheetDetent, setSheetDetent] = useState<SheetDetent>("peek");
  const [headerBottom, setHeaderBottom] = useState<number | null>(null);
  const [buildingFloor, setBuildingFloor] = useState<string | null>(null);
  const [showAllBuildingSpots, setShowAllBuildingSpots] = useState(false);
  const [spotModelFloorId, setSpotModelFloorId] = useState<string | null>(null);
  const [dismissingOverlay, setDismissingOverlay] = useState<{
    spot: StudySpot;
    model: BuildingModelSpec;
    spotIds: string[];
    floorId: string | null;
    hideFloorControls: boolean;
  } | null>(null);
  const [dismissedModelFromFull, setDismissedModelFromFull] = useState(false);
  const [recordedObservations, setRecordedObservations] = useState<
    ObservationEvent[]
  >([]);
  const mapBlurTargetRef = useRef<React.ComponentRef<typeof View> | null>(null);
  const prevIsModelActiveRef = useRef(false);
  const lastModelDetentRef = useRef<SheetDetent>("peek");
  const sheetVisibleHeight = useRef(
    new Animated.Value(SHEET_DISMISSED_HEIGHT),
  ).current;

  useEffect(() => {
    if (viewMode !== "map") {
      sheetVisibleHeight.stopAnimation();
      sheetVisibleHeight.setValue(SHEET_DISMISSED_HEIGHT);
      setDismissingOverlay(null);
      setDismissedModelFromFull(false);
      prevIsModelActiveRef.current = false;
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
    if (!building) {
      setBuildingId(null);
      setBuildingFloor(null);
      setShowAllBuildingSpots(false);
    }
  }, [building]);
  const selectGroup = (group: SpotGroup | null) => {
    setBuildingId(group && group.spots.length > 1 ? group.id : null);
    setSelectedSpotId(group?.spots.length === 1 ? group.anchor.id : null);
    setBuildingFloor(null);
    setShowAllBuildingSpots(false);
    setSpotModelFloorId(null);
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

  const buildingSpot =
    building && selectedSpotId
      ? building.spots.find((spot) => spot.id === selectedSpotId) ?? null
      : null;

  const selectedSpot =
    buildingSpot ??
    building?.matches[0] ??
    filteredSpots.find((spot) => spot.id === visibleSelectedSpotId) ??
    null;
  const selectedCondition = selectedSpot
    ? conditionsById.get(selectedSpot.id)
    : undefined;
  const selectedSchedule = selectedSpot
    ? schedulesById.get(selectedSpot.id)
    : undefined;

  const isBuildingMenu = Boolean(building && !buildingSpot);
  const selectedModel =
    getBuildingModelForSpot(selectedSpot?.id) ??
    (building
      ? getBuildingModelForSpots(building.spots.map((spot) => spot.id))
      : undefined);
  const isModelActive = viewMode === "map" && Boolean(selectedModel);

  const buildingSpotsList = building
    ? showAllBuildingSpots
      ? building.spots
      : building.matches
    : [];
  const availableBuildingFloors = buildingFloors(buildingSpotsList);
  const effectiveBuildingFloor =
    buildingFloor && availableBuildingFloors.includes(buildingFloor)
      ? buildingFloor
      : null;
  const visibleBuildingSpotIds = buildingSpotsList
    .filter(
      (spot) =>
        !effectiveBuildingFloor || floorName(spot) === effectiveBuildingFloor,
    )
    .map((spot) => spot.id);

  const activeOverlaySpotIds = isBuildingMenu
    ? visibleBuildingSpotIds
    : selectedSpot
      ? [selectedSpot.id]
      : [];
  const activeOverlaySpotIdsKey = activeOverlaySpotIds.join("|");
  const activeOverlayFloorId = isBuildingMenu
    ? getBuildingFloorIdForSpotFloor(selectedModel, effectiveBuildingFloor)
    : spotModelFloorId;

  useEffect(() => {
    if (isModelActive) {
      lastModelDetentRef.current = sheetDetent;
    }
  }, [isModelActive, sheetDetent]);

  useEffect(() => {
    if (isModelActive && selectedSpot && selectedModel) {
      setDismissingOverlay({
        spot: selectedSpot,
        model: selectedModel,
        spotIds: activeOverlaySpotIds,
        floorId: activeOverlayFloorId,
        hideFloorControls: isBuildingMenu,
      });
      setDismissedModelFromFull(false);
      prevIsModelActiveRef.current = true;
      return;
    }
    if (prevIsModelActiveRef.current) {
      prevIsModelActiveRef.current = false;
      if (selectedSpot !== null) {
        setDismissingOverlay(null);
        setDismissedModelFromFull(false);
      } else if (lastModelDetentRef.current === "full") {
        setDismissedModelFromFull(true);
      }
    }
  }, [
    isModelActive,
    selectedSpot,
    selectedModel,
    isBuildingMenu,
    activeOverlayFloorId,
    activeOverlaySpotIdsKey,
  ]);

  const overlaySpot = isModelActive
    ? selectedSpot
    : selectedSpot === null
      ? dismissingOverlay?.spot ?? null
      : null;
  const overlayModel = isModelActive
    ? selectedModel
    : selectedSpot === null
      ? dismissingOverlay?.model
      : undefined;
  const overlaySpotIds = isModelActive
    ? activeOverlaySpotIds
    : selectedSpot === null
      ? dismissingOverlay?.spotIds
      : undefined;
  const overlayFloorId = isModelActive
    ? activeOverlayFloorId
    : selectedSpot === null
      ? dismissingOverlay?.floorId ?? null
      : null;
  const overlayHideFloorControls = isModelActive
    ? isBuildingMenu
    : selectedSpot === null
      ? dismissingOverlay?.hideFloorControls ?? false
      : false;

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
    setBuildingFloor(null);
    setShowAllBuildingSpots(false);
    setSpotModelFloorId(null);
    setDetailSpotId(null);
    setSelectedSpotId(spotId);
    setViewMode("map");
  };

  const handleOpenBuildingSpot = (spotId: string) => {
    setSpotModelFloorId(
      getBuildingFloorIdForSpotFloor(selectedModel, effectiveBuildingFloor),
    );
    setSelectedSpotId(spotId);
  };

  const handleCloseSheet = () => {
    if (isModelActive && sheetDetent === "full") {
      setDismissedModelFromFull(true);
    }
    selectGroup(null);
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
        onHeaderBottomChange={setHeaderBottom}
      />

      {viewMode === "map" ? (
        <CampusMapView
          groups={groups}
          selectedGroupId={selectedSpot ? groupId(selectedSpot) : null}
          sheetVisibleHeight={sheetVisibleHeight}
          sheetPeekHeight={sheetPeekHeight}
          blurTargetRef={mapBlurTargetRef}
          hideMapControls={Boolean(overlaySpot)}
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
          hoursFilter={filters.hoursFilter}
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

      {viewMode === "map" && overlaySpot && overlayModel && (
        <BuildingMapOverlay
          key={overlayModel.key}
          model={overlayModel}
          spotId={overlaySpot.id}
          spotIds={overlaySpotIds}
          floorId={overlayFloorId}
          onFloorChange={setSpotModelFloorId}
          hideFloorControls={overlayHideFloorControls}
          interactive={isModelActive && sheetDetent !== "full"}
          hidden={isModelActive ? sheetDetent === "full" : dismissedModelFromFull}
          hideModelDuringDismiss={!isModelActive && dismissedModelFromFull}
          headerBottom={headerBottom}
          sheetPeekHeight={sheetPeekHeight}
          sheetVisibleHeight={sheetVisibleHeight}
          blurTargetRef={mapBlurTargetRef}
        />
      )}

      {viewMode === "map" && (
        <SpotBottomSheet
          building={buildingSpot ? undefined : building}
          buildingFloor={effectiveBuildingFloor}
          onBuildingFloorChange={setBuildingFloor}
          showAllBuildingSpots={showAllBuildingSpots}
          onShowAllBuildingSpotsChange={setShowAllBuildingSpots}
          schedules={schedulesById}
          nowMs={nowMs}
          onOpenSpot={handleOpenBuildingSpot}
          onBack={buildingSpot ? () => setSelectedSpotId(null) : undefined}
          spot={selectedSpot}
          condition={selectedCondition}
          schedule={selectedSchedule}
          sheetVisibleHeight={sheetVisibleHeight}
          hasExpandedMapOverlay={Boolean(overlaySpot)}
          onPeekHeightChange={setSheetPeekHeight}
          onDetentChange={setSheetDetent}
          onDismissComplete={() => {
            setDismissingOverlay(null);
            setDismissedModelFromFull(false);
          }}
          onAddObservation={handleAddObservation}
          onClose={handleCloseSheet}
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
