"use client";

import { useEffect, useRef, useState } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import type {
  CurrentConditionSummary,
  ObservationEvent,
  ScheduleEvaluation,
  StudySpot,
} from "@/lib/spots/types";
import { Summary } from "./summary";

type MapComponentProps = {
  spots: StudySpot[];
  selectedSpotId: string | null;
  conditionsById: Map<string, CurrentConditionSummary>;
  schedulesById: Map<string, ScheduleEvaluation>;
  onSelectSpot: (spotId: string | null) => void;
  onAddObservation: (event: ObservationEvent) => void;
  onSwitchToList: () => void;
};

type MarkerEntry = {
  spotId: string;
  marker: mapboxgl.Marker;
  element: HTMLButtonElement;
  cleanup: () => void;
};

const MAPBOX_TOKEN = process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN;
const MISSING_TOKEN_ERROR = MAPBOX_TOKEN
  ? null
  : "Mapbox access token is missing. You can still browse all spots in List view.";

if (MAPBOX_TOKEN) {
  mapboxgl.accessToken = MAPBOX_TOKEN;
}

export default function MapComponent({
  spots,
  selectedSpotId,
  conditionsById,
  schedulesById,
  onSelectSpot,
  onAddObservation,
  onSwitchToList,
}: MapComponentProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const markersRef = useRef<MarkerEntry[]>([]);
  const onSelectSpotRef = useRef(onSelectSpot);
  const [runtimeMapError, setRuntimeMapError] = useState<string | null>(null);

  useEffect(() => {
    onSelectSpotRef.current = onSelectSpot;
  }, [onSelectSpot]);

  const mapError = MISSING_TOKEN_ERROR ?? runtimeMapError;
  const selectedSpot = spots.find((spot) => spot.id === selectedSpotId) ?? null;

  // Initialize the Mapbox instance once on mount so filter updates never flicker the map.
  useEffect(() => {
    if (!MAPBOX_TOKEN || !mapContainerRef.current) return;

    const map = new mapboxgl.Map({
      container: mapContainerRef.current,
      style: "/msu-map-style.json",
      center: [-84.4818, 42.7285],
      zoom: 14,
      minZoom: 12.5,
      maxBounds: [
        [-84.525, 42.695],
        [-84.438, 42.752],
      ],
    });
    mapRef.current = map;

    const handleMapClick = () => {
      onSelectSpotRef.current(null);
    };

    const handleMapError = (event: mapboxgl.ErrorEvent) => {
      if (!map.loaded()) {
        const message =
          event.error?.message || "Unable to load campus map tiles right now.";
        setRuntimeMapError(message);
      }
    };

    map.on("click", handleMapClick);
    map.on("error", handleMapError);

    return () => {
      map.off("click", handleMapClick);
      map.off("error", handleMapError);
      markersRef.current.forEach(({ marker, cleanup }) => {
        cleanup();
        marker.remove();
      });
      markersRef.current = [];
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Synchronize visible markers when the filtered spot list updates.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    markersRef.current.forEach(({ marker, cleanup }) => {
      cleanup();
      marker.remove();
    });

    markersRef.current = spots.map((spot) => {
      const element = document.createElement("button");
      element.type = "button";
      element.className = "spot-marker";
      element.title = spot.name;
      element.setAttribute("aria-label", `Select ${spot.name}`);
      element.setAttribute("aria-pressed", "false");

      const dot = document.createElement("span");
      dot.className = "spot-marker__dot";
      dot.setAttribute("aria-hidden", "true");
      element.appendChild(dot);

      const handleClick = (event: MouseEvent) => {
        event.stopPropagation();
        onSelectSpotRef.current(spot.id);
      };

      element.addEventListener("click", handleClick);

      const marker = new mapboxgl.Marker({ element, anchor: "center" })
        .setLngLat(spot.lngLat)
        .addTo(map);

      return {
        spotId: spot.id,
        marker,
        element,
        cleanup: () => {
          element.removeEventListener("click", handleClick);
        },
      };
    });
  }, [spots]);

  // Update active marker visual state and ease camera above the 28dvh bottom sheet.
  useEffect(() => {
    markersRef.current.forEach(({ spotId, element }) => {
      const isSelected = spotId === selectedSpotId;
      element.classList.toggle("spot-marker--selected", isSelected);
      element.setAttribute("aria-pressed", isSelected ? "true" : "false");
    });

    const map = mapRef.current;
    if (!map || !selectedSpot) return;

    const bottomPadding = Math.round(map.getContainer().clientHeight * 0.28);
    map.easeTo({
      center: selectedSpot.lngLat,
      padding: { top: 108, bottom: bottomPadding },
      retainPadding: false,
      duration: 320,
    });
  }, [selectedSpotId, selectedSpot]);

  useEffect(() => {
    if (!selectedSpotId) return;

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onSelectSpotRef.current(null);
      }
    };

    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [selectedSpotId]);

  if (mapError) {
    return (
      <main className="map-fallback" aria-label="Map unavailable">
        <div className="map-fallback__card">
          <h2 className="map-fallback__title">Map unavailable</h2>
          <p className="map-fallback__text">{mapError}</p>
          <button
            type="button"
            className="btn btn--primary"
            onClick={onSwitchToList}
          >
            Browse spots in List view
          </button>
        </div>
      </main>
    );
  }

  const selectedCondition = selectedSpot
    ? conditionsById.get(selectedSpot.id)
    : undefined;
  const selectedSchedule = selectedSpot
    ? schedulesById.get(selectedSpot.id)
    : undefined;

  return (
    <div className="map-wrapper">
      <div ref={mapContainerRef} className="map-canvas" />
      {spots.length === 0 && (
        <div className="map-empty-pill" role="status">
          No spots match the current filters.
        </div>
      )}
      {selectedSpot && selectedCondition && selectedSchedule && (
        <Summary
          key={selectedSpot.id}
          spot={selectedSpot}
          condition={selectedCondition}
          schedule={selectedSchedule}
          onAddObservation={onAddObservation}
          onClose={() => onSelectSpot(null)}
        />
      )}
    </div>
  );
}
