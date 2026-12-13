"use client";

import { useEffect, useRef } from "react";
import { useOverlayScrollLock } from "./overlayScrollLock";
import {
  CAMPUS_AREAS,
  DEFAULT_FILTERS,
  GROUP_LABELS,
  NOISE_LABELS,
  PRIVACY_LABELS,
  SPOT_TYPE_LABELS,
} from "@/lib/spots/constants";
import type {
  CampusArea,
  GroupSuitability,
  NoiseLevel,
  OccupancyFilter,
  OutletAvailability,
  PrivacyLevel,
  SpotFilters,
  SpotType,
} from "@/lib/spots/types";

type FilterDrawerProps = {
  isOpen: boolean;
  filters: SpotFilters;
  matchCount: number;
  onChange: (next: SpotFilters) => void;
  onClose: () => void;
};

type Option<T extends string> = {
  value: T;
  label: string;
};

const CAMPUS_OPTIONS: Option<CampusArea | "all">[] = [
  { value: "all", label: "All areas" },
  ...CAMPUS_AREAS.filter((area) => area !== "Other / Unknown").map((area) => ({
    value: area,
    label: area,
  })),
];

const NOISE_OPTIONS: Option<NoiseLevel | "all">[] = [
  { value: "all", label: "Any noise" },
  { value: "silent", label: NOISE_LABELS.silent },
  { value: "quiet", label: NOISE_LABELS.quiet },
  { value: "conversational", label: NOISE_LABELS.conversational },
  { value: "loud", label: NOISE_LABELS.loud },
];

const PRIVACY_OPTIONS: Option<PrivacyLevel | "all">[] = [
  { value: "all", label: "Any privacy" },
  { value: "private", label: PRIVACY_LABELS.private },
  { value: "semi_private", label: PRIVACY_LABELS.semi_private },
  { value: "shared", label: PRIVACY_LABELS.shared },
  { value: "open", label: PRIVACY_LABELS.open },
];

const OUTLET_OPTIONS: Option<OutletAvailability | "all">[] = [
  { value: "all", label: "Any outlets" },
  { value: "widely_available", label: "Widely available" },
  { value: "limited", label: "Limited" },
];

const GROUP_OPTIONS: Option<GroupSuitability | "all">[] = [
  { value: "all", label: "Any group size" },
  { value: "individual_only", label: GROUP_LABELS.individual_only },
  { value: "small_group_friendly", label: GROUP_LABELS.small_group_friendly },
  { value: "larger_group_friendly", label: GROUP_LABELS.larger_group_friendly },
  { value: "mixed", label: GROUP_LABELS.mixed },
];

const SPOT_TYPE_OPTIONS: Option<SpotType | "all">[] = [
  { value: "all", label: "All types" },
  { value: "library_floor", label: SPOT_TYPE_LABELS.library_floor },
  { value: "study_room", label: SPOT_TYPE_LABELS.study_room },
  { value: "lounge", label: SPOT_TYPE_LABELS.lounge },
  { value: "cafe_area", label: SPOT_TYPE_LABELS.cafe_area },
  { value: "classroom", label: SPOT_TYPE_LABELS.classroom },
  { value: "outdoor", label: SPOT_TYPE_LABELS.outdoor },
];

const OCCUPANCY_OPTIONS: Option<OccupancyFilter>[] = [
  { value: "any", label: "Any occupancy" },
  { value: "empty_or_low", label: "Empty or Low (reported)" },
  { value: "up_to_moderate", label: "Empty–Moderate (reported)" },
];

function FilterPillRow<T extends string>({
  label,
  value,
  options,
  onSelect,
}: {
  label: string;
  value: T;
  options: Option<T>[];
  onSelect: (next: T) => void;
}) {
  return (
    <fieldset className="filter-group">
      <legend className="filter-group__label">{label}</legend>
      <div className="filter-pills">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            className={`filter-pill ${value === option.value ? "filter-pill--active" : ""}`}
            aria-pressed={value === option.value}
            onClick={() => onSelect(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export function FilterDrawer({
  isOpen,
  filters,
  matchCount,
  onChange,
  onClose,
}: FilterDrawerProps) {
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);

  useOverlayScrollLock({
    isActive: isOpen,
    containerRef: backdropRef,
    scrollRef: bodyRef,
  });

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div ref={backdropRef} className="drawer-backdrop" onClick={onClose}>
      <section
        className="filter-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Filter study spots"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="drawer-handle-wrap" aria-hidden="true">
          <div className="summary-panel__handle" />
        </div>
        <div className="drawer-header">
          <h2 className="drawer-header__title">Filter study spots</h2>
          <button
            type="button"
            className="ios-close-btn"
            onClick={onClose}
            aria-label="Close filters"
          >
            <svg width={16} height={16} viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <path
                d="M6 6l8 8M14 6l-8 8"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>

        <div ref={bodyRef} className="filter-drawer__body">
          <FilterPillRow
            label="Campus area"
            value={filters.campusArea}
            options={CAMPUS_OPTIONS}
            onSelect={(campusArea) => onChange({ ...filters, campusArea })}
          />

          <FilterPillRow
            label="Typical noise"
            value={filters.noise}
            options={NOISE_OPTIONS}
            onSelect={(noise) => onChange({ ...filters, noise })}
          />

          <FilterPillRow
            label="Privacy"
            value={filters.privacy}
            options={PRIVACY_OPTIONS}
            onSelect={(privacy) => onChange({ ...filters, privacy })}
          />

          <FilterPillRow
            label="Reported occupancy (fresh ≤ 30 min)"
            value={filters.occupancy}
            options={OCCUPANCY_OPTIONS}
            onSelect={(occupancy) => onChange({ ...filters, occupancy })}
          />

          <FilterPillRow
            label="Power outlets"
            value={filters.outlets}
            options={OUTLET_OPTIONS}
            onSelect={(outlets) => onChange({ ...filters, outlets })}
          />

          <FilterPillRow
            label="Group suitability"
            value={filters.groupSuitability}
            options={GROUP_OPTIONS}
            onSelect={(groupSuitability) =>
              onChange({ ...filters, groupSuitability })
            }
          />

          <FilterPillRow
            label="Spot type"
            value={filters.spotType}
            options={SPOT_TYPE_OPTIONS}
            onSelect={(spotType) => onChange({ ...filters, spotType })}
          />

          <fieldset className="filter-group">
            <legend className="filter-group__label">
              Hours & accessibility
            </legend>
            <div className="filter-checks">
              <label className="filter-check">
                <input
                  type="checkbox"
                  checked={filters.openNow}
                  onChange={(event) =>
                    onChange({ ...filters, openNow: event.target.checked })
                  }
                />
                <span>Open now (confirmed schedule)</span>
              </label>

              <label className="filter-check">
                <input
                  type="checkbox"
                  checked={filters.stepFreeEntranceOnly}
                  onChange={(event) =>
                    onChange({
                      ...filters,
                      stepFreeEntranceOnly: event.target.checked,
                    })
                  }
                />
                <span>Step-free entrance</span>
              </label>

              <label className="filter-check">
                <input
                  type="checkbox"
                  checked={filters.stepFreeRouteOnly}
                  onChange={(event) =>
                    onChange({
                      ...filters,
                      stepFreeRouteOnly: event.target.checked,
                    })
                  }
                />
                <span>Step-free route to spot</span>
              </label>

              <label className="filter-check">
                <input
                  type="checkbox"
                  checked={filters.accessibleSeatingOnly}
                  onChange={(event) =>
                    onChange({
                      ...filters,
                      accessibleSeatingOnly: event.target.checked,
                    })
                  }
                />
                <span>Accessible seating / table</span>
              </label>
            </div>
          </fieldset>

          <fieldset className="filter-group filter-group--highlight">
            <legend className="filter-group__label">Unknown values</legend>
            <label className="filter-check">
              <input
                type="checkbox"
                checked={filters.includeUnknown}
                onChange={(event) =>
                  onChange({
                    ...filters,
                    includeUnknown: event.target.checked,
                  })
                }
              />
              <span>
                Include spots with unknown / unverified values for active filters
              </span>
            </label>
          </fieldset>
        </div>

        <div className="drawer-footer">
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() =>
              onChange({
                ...DEFAULT_FILTERS,
                searchQuery: filters.searchQuery,
              })
            }
          >
            Reset filters
          </button>
          <button type="button" className="btn btn--primary" onClick={onClose}>
            Show {matchCount} {matchCount === 1 ? "spot" : "spots"}
          </button>
        </div>
      </section>
    </div>
  );
}
