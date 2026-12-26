import React, { useEffect, useMemo, useRef, useState } from "react";
import { Animated, BackHandler, Keyboard, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { DEFAULT_FILTERS } from "@/lib/spots/constants";
import {
  buildingFloors,
  floorName,
  groupId,
  groupSpots,
  type SpotGroup,
} from "@/lib/spots/buildings";
import { countActiveFilters, filterSpots } from "@/lib/spots/filters";
import { getExplorerCondition } from "@/lib/spots/observations";
import { spotRepository } from "@/lib/spots/repository";
import { evaluateStudyWindow } from "@/lib/spots/schedule";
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
import { CampusMapView, type CampusMapViewHandle } from "./CampusMapView";
import { DiscoveryHeader, type DiscoveryViewMode } from "./DiscoveryHeader";
import { FilterModal } from "./FilterModal";
import {
  SHEET_DISMISSED_HEIGHT,
  SpotBottomSheet,
  type SheetDetent,
} from "./SpotBottomSheet";
import { SpotDetailModal } from "./SpotDetailModal";
import { SpotListView } from "./SpotListView";
import {
  getWelcomeMinimizedVisibleHeight,
  WelcomeCard,
} from "./WelcomeCard";

import { useSavedSpots } from "../hooks/useSavedSpots";
import { orderSpots } from "@/lib/spots/discovery";
import { updateDeck, type DeckPosition } from "@/lib/spots/deck";
import { Shortlist } from "./RecommendationDeck";

import { openDirectionsToSpot } from "../utils/spotFormatting";

type Deck = DeckPosition & {
  spots: StudySpot[];
};

export function StudyExplorerMobile() {
  const insets = useSafeAreaInsets();
  const nowMs = useCampusClock();
  const initialSpots = useMemo(() => spotRepository.getAllSpots(), []);

  const [deck, setDeck] = useState<Deck | null>(null);
  const saves = useSavedSpots(initialSpots);
  const { savedIds, toggleSaved } = saves;
  const savedSpots = useMemo(() => {
    const catalog = new Map(initialSpots.map(spot => [spot.id, spot]));
    return savedIds.slice().reverse().flatMap(id => catalog.get(id) ?? []);
  }, [initialSpots, savedIds]);
  const [reviewing, setReviewing] = useState(false);
  const deckSpot = deck?.spots[deck.index];
  const finished = Boolean(deck && !deckSpot);
  const [viewMode, setViewMode] = useState<DiscoveryViewMode>("map");
  const [filters, setFilters] = useState<SpotFilters>(DEFAULT_FILTERS);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [selectedSpotId, setSelectedSpotId] = useState<string | null>(null);
  const [buildingId, setBuildingId] = useState<string | null>(null);
  const [detailSpotId, setDetailSpotId] = useState<string | null>(null);
  const [sheetPeekHeight, setSheetPeekHeight] = useState<number | null>(null);
  const [sheetDetent, setSheetDetent] = useState<SheetDetent>("peek");
  const [welcomePeekHeight, setWelcomePeekHeight] = useState<number | null>(null);
  const [isWelcomeExpanded, setIsWelcomeExpanded] = useState(false);
  const [welcomeCollapseSignal, setWelcomeCollapseSignal] = useState(0);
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
  const campusMapRef = useRef<CampusMapViewHandle | null>(null);
  const prevIsModelActiveRef = useRef(false);
  const lastModelDetentRef = useRef<SheetDetent>("peek");
  const sheetVisibleHeight = useRef(
    new Animated.Value(SHEET_DISMISSED_HEIGHT),
  ).current;
  const welcomeVisibleHeight = useRef(
    new Animated.Value(getWelcomeMinimizedVisibleHeight(insets.bottom)),
  ).current;

  useEffect(() => {
    if (viewMode !== "map") {
      sheetVisibleHeight.stopAnimation();
      sheetVisibleHeight.setValue(SHEET_DISMISSED_HEIGHT);
      setDismissingOverlay(null);
      setDismissedModelFromFull(false);
      setIsSpotSheetDismissing(false);
      setIsWelcomeExpanded(false);
      prevIsModelActiveRef.current = false;
    }
  }, [viewMode, sheetVisibleHeight]);

  const sampleObservations = useMemo(
    () => spotRepository.getSampleObservations(nowMs),
    [nowMs],
  );

  const conditionsById = useMemo(() => {
    const map = new Map<string, CurrentConditionSummary>();
    for (const spot of initialSpots) {
      map.set(spot.id, getExplorerCondition(spot, recordedObservations, sampleObservations, nowMs));
    }
    return map;
  }, [initialSpots, recordedObservations, sampleObservations, nowMs]);

  const schedulesById = useMemo(() => {
    const map = new Map<string, ScheduleEvaluation>();
    for (const spot of initialSpots) {
      map.set(spot.id, evaluateStudyWindow(spot, nowMs));
    }
    return map;
  }, [initialSpots, nowMs]);

  const filteredSpots = useMemo(
    () => filterSpots(initialSpots, conditionsById, schedulesById, filters),
    [initialSpots, conditionsById, schedulesById, filters],
  );

  const countMatches = (draft: SpotFilters) =>
    filterSpots(initialSpots, conditionsById, schedulesById, draft).length;

  // Keep the open sheet and its pin stable when hours or a check-in change
  // the results. The list and the filter counts always use actual matches.
  const inspectedId = viewMode === "map" ? deckSpot?.id ?? selectedSpotId : null;
  const mapSpots = useMemo(() => {
    const extra = initialSpots.find(spot => spot.id === inspectedId);
    return extra && !filteredSpots.includes(extra) ? [...filteredSpots, extra] : filteredSpots;
  }, [initialSpots, filteredSpots, inspectedId]);
  const groups = useMemo(() => groupSpots(initialSpots, mapSpots), [initialSpots, mapSpots]);
  const building = groups.find((group) => group.id === buildingId);
  useEffect(() => {
    if (!building) {
      setBuildingId(null);
      setBuildingFloor(null);
      setShowAllBuildingSpots(false);
    }
  }, [building]);
  const resolveSpotModelFloorId = (
    spot: StudySpot | null | undefined,
    fallbackModel?: BuildingModelSpec,
  ) => {
    if (!spot) return null;
    const model = getBuildingModelForSpot(spot.id) ?? fallbackModel;
    return getBuildingFloorIdForSpotFloor(model, floorName(spot));
  };
  const selectGroup = (group: SpotGroup | null) => {
    if (group && group.matches.some(spot => spot.id === inspectedId && !filteredSpots.includes(spot))) {
      return;
    }
    setDeck(null);
    const singleSpot = group?.spots.length === 1 ? group.anchor : null;
    setBuildingId(group && group.spots.length > 1 ? group.id : null);
    setSelectedSpotId(singleSpot ? singleSpot.id : null);
    setBuildingFloor(null);
    setShowAllBuildingSpots(false);
    setSpotModelFloorId(resolveSpotModelFloorId(singleSpot));
  };

  const activeFilterCount = useMemo(
    () => countActiveFilters(filters),
    [filters],
  );

  const buildingSpot =
    building && selectedSpotId
      ? building.spots.find((spot) => spot.id === selectedSpotId) ?? null
      : null;

  const selectedSpot =
    deckSpot ??
    buildingSpot ??
    building?.matches[0] ??
    mapSpots.find((spot) => spot.id === selectedSpotId) ??
    null;
  const selectedCondition = selectedSpot
    ? conditionsById.get(selectedSpot.id)
    : undefined;
  const selectedSchedule = selectedSpot
    ? schedulesById.get(selectedSpot.id)
    : undefined;

  const hasActiveSpotEntry = Boolean(
    selectedSpot && selectedCondition && selectedSchedule,
  );
  const [wasSpotEntryActive, setWasSpotEntryActive] =
    useState(hasActiveSpotEntry);
  const [isSpotSheetDismissing, setIsSpotSheetDismissing] = useState(false);

  if (hasActiveSpotEntry !== wasSpotEntryActive) {
    setWasSpotEntryActive(hasActiveSpotEntry);
    if (hasActiveSpotEntry) {
      setIsSpotSheetDismissing(false);
    } else if (viewMode === "map") {
      setIsSpotSheetDismissing(true);
    }
  }

  const showWelcomeCard =
    viewMode === "map" && !hasActiveSpotEntry && !isSpotSheetDismissing;

  useEffect(() => {
    if (!showWelcomeCard) {
      setIsWelcomeExpanded(false);
    }
  }, [showWelcomeCard]);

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
    setDeck(null);
    setReviewing(false);
    const spot = initialSpots.find((entry) => entry.id === spotId);
    setBuildingId(null);
    setBuildingFloor(null);
    setShowAllBuildingSpots(false);
    setSpotModelFloorId(resolveSpotModelFloorId(spot));
    setDetailSpotId(null);
    setSelectedSpotId(spotId);
    setViewMode("map");
  };

  const handleOpenBuildingSpot = (spotId: string) => {
    const spot =
      building?.spots.find((entry) => entry.id === spotId) ??
      initialSpots.find((entry) => entry.id === spotId);
    setSpotModelFloorId(resolveSpotModelFloorId(spot, selectedModel));
    setSelectedSpotId(spotId);
  };

  const startDeck = (overrideFilters?: SpotFilters) => {
    const targetSpots = overrideFilters
      ? filterSpots(initialSpots, conditionsById, schedulesById, overrideFilters)
      : filteredSpots;
    if (!targetSpots.length) return;
    selectGroup(null);
    const ordered = orderSpots(targetSpots, schedulesById);
    setDeck({ spots: ordered, index: 0, navigating: false });
    setSpotModelFloorId(resolveSpotModelFloorId(ordered[0]));
  };

  const moveDeck = (action: "go" | "skip" | "undo") => {
    if (!deck) return;
    const next = updateDeck(deck, action);
    setDeck({ ...deck, ...next });
    setSpotModelFloorId(resolveSpotModelFloorId(deck.spots[next.index]));
    if (action === "go" && deckSpot) void openDirectionsToSpot(deckSpot);
  };

  const undoSwipe = () => moveDeck("undo");

  const handleCloseSheet = () => {
    if (isModelActive && sheetDetent === "full") {
      setDismissedModelFromFull(true);
    }
    selectGroup(null);
  };

  useEffect(() => {
    const listener = BackHandler.addEventListener("hardwareBackPress", () => {
      if (viewMode === "list") {
        setViewMode("map");
      } else if (buildingSpot) {
        setSelectedSpotId(null);
        setSpotModelFloorId(null);
      } else if (hasActiveSpotEntry) {
        handleCloseSheet();
      } else if (isWelcomeExpanded) {
        setWelcomeCollapseSignal(n => n + 1);
      } else {
        return false;
      }
      return true;
    });
    return () => listener.remove();
  });

  return (
    <View style={styles.shell}>
      <DiscoveryHeader
        savedCount={savedIds.length}
        onReview={() => {
          Keyboard.dismiss();
          setReviewing(true);
        }}
        viewMode={viewMode}
        onViewModeChange={(mode) => {
          Keyboard.dismiss();
          if (mode !== "map") {
            selectGroup(null);
          }
          setViewMode(mode);
        }}
        onHeaderBottomChange={setHeaderBottom}
        onLogoPress={
          viewMode === "map"
            ? () => campusMapRef.current?.resetCampus()
            : undefined
        }
      />

      {viewMode === "map" ? (
        <CampusMapView
          ref={campusMapRef}
          groups={groups}
          selectedGroupId={selectedSpot ? groupId(selectedSpot) : null}
          sheetVisibleHeight={
            showWelcomeCard ? welcomeVisibleHeight : sheetVisibleHeight
          }
          sheetPeekHeight={
            showWelcomeCard
              ? (welcomePeekHeight ??
                getWelcomeMinimizedVisibleHeight(insets.bottom))
              : sheetPeekHeight
          }
          blurTargetRef={mapBlurTargetRef}
          hideMapControls={Boolean(overlaySpot)}
          onSelectGroup={selectGroup}
          onMapPress={() => {
            if (showWelcomeCard && isWelcomeExpanded) {
              setWelcomeCollapseSignal((n) => n + 1);
            }
          }}
        />
      ) : (
        <SpotListView
          groups={groups}
          onOpenGroup={(group) => {
            selectGroup(group);
            setViewMode("map");
          }}
          spots={filteredSpots}
          schedules={schedulesById}
          saves={saves}
          filters={filters}
          onChangeFilters={setFilters}
          onOpenFilters={() => setIsFilterOpen(true)}
          onSelectAndOpenDetails={(spotId) => {
            setDetailSpotId(spotId);
          }}
          onShowOnMap={handleShowOnMap}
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
          saves={saves}
          deck={deck && deckSpot ? {
            index: deck.index,
            total: deck.spots.length,
            bookmarked: savedIds.includes(deckSpot.id),
            navigating: deck.navigating,
            onBookmark: () => toggleSaved(deckSpot.id),
            onChoose: go => moveDeck(go ? "go" : "skip"),
            onUndo: undoSwipe,
          } : undefined}
          building={buildingSpot ? undefined : building}
          buildingFloor={effectiveBuildingFloor}
          onBuildingFloorChange={setBuildingFloor}
          showAllBuildingSpots={showAllBuildingSpots}
          onShowAllBuildingSpotsChange={setShowAllBuildingSpots}
          schedules={schedulesById}
          nowMs={nowMs}
          onOpenSpot={handleOpenBuildingSpot}
          onBack={
            buildingSpot
              ? () => {
                  setSelectedSpotId(null);
                  setSpotModelFloorId(null);
                }
              : undefined
          }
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
            setIsSpotSheetDismissing(false);
          }}
          onAddObservation={handleAddObservation}
          onClose={handleCloseSheet}
        />
      )}

      {showWelcomeCard && (
        <WelcomeCard
          filters={filters}
          matches={filteredSpots}
          schedules={schedulesById}
          countMatches={countMatches}
          onOpenSpot={handleShowOnMap}
          activeFilterCount={activeFilterCount}
          headerBottom={headerBottom}
          visibleHeight={welcomeVisibleHeight}
          collapseSignal={welcomeCollapseSignal}
          onChangeFilters={setFilters}
          onOpenAllFilters={() => setIsFilterOpen(true)}
          onStartDeck={startDeck}
          onPeekHeightChange={setWelcomePeekHeight}
          onExpandedChange={setIsWelcomeExpanded}
        />
      )}

      {(reviewing || finished) && (
        <Shortlist
          spots={savedSpots}
          saves={saves}
          schedules={schedulesById}
          canRestart={filteredSpots.length > 0}
          finished={finished}
          onOpen={handleShowOnMap}
          onRestart={() => startDeck()}
          onFilters={() => {
            setDeck(null);
            setIsFilterOpen(true);
          }}
          onUndo={undoSwipe}
          onClose={() => {
            setReviewing(false);
            if (finished) setDeck(null);
          }}
        />
      )}

      <FilterModal
        isOpen={isFilterOpen}
        filters={filters}
        countMatches={countMatches}
        onChange={setFilters}
        onClose={() => setIsFilterOpen(false)}
      />

      <SpotDetailModal
        saves={saves}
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
