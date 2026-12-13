"use client";

import { useEffect, useRef, useState } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import type { StudySpot } from "@/lib/spots/types";

type MapComponentProps = {
  spots: StudySpot[];
  selectedSpotId: string | null;
  isInteractionLocked?: boolean;
  onSelectSpot: (spotId: string | null) => void;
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

function setMapScrollInteractionsEnabled(
  map: mapboxgl.Map,
  enabled: boolean,
) {
  const handlers = [
    map.scrollZoom,
    map.boxZoom,
    map.dragRotate,
    map.dragPan,
    map.keyboard,
    map.doubleClickZoom,
    map.touchZoomRotate,
    map.touchPitch,
  ];

  for (const handler of handlers) {
    if (enabled) {
      handler.enable();
    } else {
      handler.disable();
    }
  }
}

export default function MapComponent({
  spots,
  selectedSpotId,
  isInteractionLocked = false,
  onSelectSpot,
  onSwitchToList,
}: MapComponentProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const markersRef = useRef<MarkerEntry[]>([]);
  const onSelectSpotRef = useRef(onSelectSpot);
  const isInteractionLockedRef = useRef(isInteractionLocked);
  const [runtimeMapError, setRuntimeMapError] = useState<string | null>(null);

  useEffect(() => {
    onSelectSpotRef.current = onSelectSpot;
  }, [onSelectSpot]);

  useEffect(() => {
    isInteractionLockedRef.current = isInteractionLocked;
  }, [isInteractionLocked]);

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

    if (isInteractionLockedRef.current) {
      setMapScrollInteractionsEnabled(map, false);
    }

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

  // Lock all map scrolling, panning, zooming, and keyboard navigation while any menu is up.
  useEffect(() => {
    const map = mapRef.current;
    if (map) {
      setMapScrollInteractionsEnabled(map, !isInteractionLocked);
      if (isInteractionLocked) {
        map.stop();
      }
    }

    const container = mapContainerRef.current;
    if (!isInteractionLocked || !container) return;

    let touchStart: { x: number; y: number } | null = null;

    const handleTouchStart = (event: TouchEvent) => {
      if (event.touches.length === 1) {
        touchStart = {
          x: event.touches[0].clientX,
          y: event.touches[0].clientY,
        };
      } else {
        touchStart = null;
      }
    };

    const handleTouchMove = (event: TouchEvent) => {
      if (event.touches.length !== 1) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      if (!touchStart) return;
      const dx = event.touches[0].clientX - touchStart.x;
      const dy = event.touches[0].clientY - touchStart.y;
      if (Math.hypot(dx, dy) > 6) {
        event.preventDefault();
        event.stopPropagation();
      }
    };

    const handleTouchEndOrCancel = () => {
      touchStart = null;
    };

    const handleWheel = (event: WheelEvent) => {
      event.preventDefault();
      event.stopPropagation();
    };

    container.addEventListener("touchstart", handleTouchStart, {
      passive: true,
    });
    container.addEventListener("touchmove", handleTouchMove, { passive: false });
    container.addEventListener("touchend", handleTouchEndOrCancel, {
      passive: true,
    });
    container.addEventListener("touchcancel", handleTouchEndOrCancel, {
      passive: true,
    });
    container.addEventListener("wheel", handleWheel, { passive: false });

    return () => {
      container.removeEventListener("touchstart", handleTouchStart);
      container.removeEventListener("touchmove", handleTouchMove);
      container.removeEventListener("touchend", handleTouchEndOrCancel);
      container.removeEventListener("touchcancel", handleTouchEndOrCancel);
      container.removeEventListener("wheel", handleWheel);
    };
  }, [isInteractionLocked]);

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

  return (
    <div className="map-wrapper">
      <div
        ref={mapContainerRef}
        className={`map-canvas ${isInteractionLocked ? "map-canvas--locked" : ""}`}
      />
      {spots.length === 0 && (
        <div className="map-empty-pill" role="status">
          No spots match the current filters.
        </div>
      )}
    </div>
  );
}
