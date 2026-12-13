"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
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
  StudySpot,
} from "@/lib/spots/types";
import { DiscoveryHeader, type DiscoveryViewMode } from "./DiscoveryHeader";
import { FilterDrawer } from "./FilterDrawer";
import MapComponent from "./map";
import { SpotDetailDrawer } from "./SpotDetailDrawer";
import { SpotListView } from "./SpotListView";
import { Summary } from "./summary";

type StudyExplorerProps = {
  initialSpots: StudySpot[];
};

let currentClientNowMs: number | null = null;
const clockListeners = new Set<() => void>();
let clockTimer: number | null = null;

function subscribeClock(listener: () => void): () => void {
  if (currentClientNowMs === null) {
    currentClientNowMs = Date.now();
  }
  clockListeners.add(listener);

  if (clockTimer === null) {
    clockTimer = window.setInterval(() => {
      currentClientNowMs = Date.now();
      clockListeners.forEach((cb) => cb());
    }, 30_000);
  }

  return () => {
    clockListeners.delete(listener);
    if (clockListeners.size === 0 && clockTimer !== null) {
      window.clearInterval(clockTimer);
      clockTimer = null;
    }
  };
}

function getClientClockSnapshot(): number {
  if (currentClientNowMs === null) {
    currentClientNowMs = Date.now();
  }
  return currentClientNowMs;
}

function getServerClockSnapshot(): number | null {
  return null;
}

export function StudyExplorer({ initialSpots }: StudyExplorerProps) {
  const nowMs = useSyncExternalStore(
    subscribeClock,
    getClientClockSnapshot,
    getServerClockSnapshot,
  );

  const [viewMode, setViewMode] = useState<DiscoveryViewMode>("map");
  const [filters, setFilters] = useState<SpotFilters>(DEFAULT_FILTERS);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [selectedSpotId, setSelectedSpotId] = useState<string | null>(null);
  const [detailSpotId, setDetailSpotId] = useState<string | null>(null);
  const [recordedObservations, setRecordedObservations] = useState<
    ObservationEvent[]
  >([]);

  const sampleObservations = useMemo(
    () => (nowMs === null ? [] : spotRepository.getSampleObservations(nowMs)),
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
  const hasSpotSheet =
    viewMode === "map" &&
    Boolean(selectedSpot && selectedCondition && selectedSchedule);

  const detailSpot =
    initialSpots.find((spot) => spot.id === detailSpotId) ?? null;
  const detailCondition = detailSpot
    ? conditionsById.get(detailSpot.id)
    : undefined;
  const detailSchedule = detailSpot
    ? schedulesById.get(detailSpot.id)
    : undefined;

  const isMapScrollLocked =
    hasSpotSheet || isFilterOpen || Boolean(detailSpot);

  const handleShowOnMap = (spotId: string) => {
    setDetailSpotId(null);
    setSelectedSpotId(spotId);
    setViewMode("map");
  };

  return (
    <div className="explorer-shell">
      <DiscoveryHeader
        searchQuery={filters.searchQuery}
        onSearchChange={(searchQuery) =>
          setFilters((prev) => ({ ...prev, searchQuery }))
        }
        viewMode={viewMode}
        onViewModeChange={(mode) => {
          setViewMode(mode);
        }}
        activeFilterCount={activeFilterCount}
        onOpenFilters={() => setIsFilterOpen(true)}
        resultCount={filteredSpots.length}
        totalCount={initialSpots.length}
      />

      {viewMode === "map" ? (
        <div className="main-map">
          <MapComponent
            spots={filteredSpots}
            selectedSpotId={visibleSelectedSpotId}
            isInteractionLocked={isMapScrollLocked}
            onSelectSpot={setSelectedSpotId}
            onSwitchToList={() => setViewMode("list")}
          />
        </div>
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

      {hasSpotSheet && selectedSpot && selectedCondition && selectedSchedule && (
        <Summary
          key={selectedSpot.id}
          spot={selectedSpot}
          condition={selectedCondition}
          schedule={selectedSchedule}
          isModalBlocking={isFilterOpen || Boolean(detailSpot)}
          onAddObservation={(event) =>
            setRecordedObservations((prev) => [event, ...prev])
          }
          onClose={() => setSelectedSpotId(null)}
        />
      )}

      <FilterDrawer
        isOpen={isFilterOpen}
        filters={filters}
        matchCount={filteredSpots.length}
        onChange={setFilters}
        onClose={() => setIsFilterOpen(false)}
      />

      {detailSpot && detailCondition && detailSchedule && (
        <SpotDetailDrawer
          spot={detailSpot}
          condition={detailCondition}
          schedule={detailSchedule}
          showOnMapButton={viewMode === "list"}
          onClose={() => setDetailSpotId(null)}
          onShowOnMap={() => handleShowOnMap(detailSpot.id)}
          onAddObservation={(event) =>
            setRecordedObservations((prev) => [event, ...prev])
          }
        />
      )}
    </div>
  );
}
