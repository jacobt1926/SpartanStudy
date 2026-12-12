"use client";

export type DiscoveryViewMode = "map" | "list";

type DiscoveryHeaderProps = {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  viewMode: DiscoveryViewMode;
  onViewModeChange: (mode: DiscoveryViewMode) => void;
  activeFilterCount: number;
  onOpenFilters: () => void;
  resultCount: number;
  totalCount: number;
};

export function DiscoveryHeader({
  searchQuery,
  onSearchChange,
  viewMode,
  onViewModeChange,
  activeFilterCount,
  onOpenFilters,
  resultCount,
  totalCount,
}: DiscoveryHeaderProps) {
  const isOverlay = viewMode === "map";

  return (
    <header
      className={`discovery-header ${isOverlay ? "discovery-header--overlay" : "discovery-header--solid"}`}
    >
      <div className="discovery-header__inner">
        <div className="discovery-header__top">
          <div className="discovery-header__brand glass-pill">
            <span className="discovery-header__title">SpartanStudy</span>
            <span className="discovery-header__count" aria-live="polite">
              {resultCount === totalCount
                ? `${totalCount}`
                : `${resultCount}/${totalCount}`}
            </span>
          </div>

          <div
            className="view-toggle glass-surface"
            role="group"
            aria-label="Choose discovery view"
          >
            <button
              type="button"
              className={`view-toggle__btn ${viewMode === "map" ? "view-toggle__btn--active" : ""}`}
              aria-pressed={viewMode === "map"}
              onClick={() => onViewModeChange("map")}
            >
              Map
            </button>
            <button
              type="button"
              className={`view-toggle__btn ${viewMode === "list" ? "view-toggle__btn--active" : ""}`}
              aria-pressed={viewMode === "list"}
              onClick={() => onViewModeChange("list")}
            >
              List
            </button>
          </div>
        </div>

        <div className="discovery-header__controls">
          <div className="search-box glass-surface">
            <svg
              className="search-box__icon"
              width={16}
              height={16}
              viewBox="0 0 20 20"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M14 14l3.5 3.5M8.75 15a6.25 6.25 0 1 1 0-12.5 6.25 6.25 0 0 1 0 12.5Z"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
              />
            </svg>
            <input
              type="search"
              className="search-box__input"
              value={searchQuery}
              onChange={(event) => onSearchChange(event.target.value)}
              placeholder="Search spots, buildings, areas"
              aria-label="Search study spots by name, building, or area"
            />
            {searchQuery.length > 0 && (
              <button
                type="button"
                className="search-box__clear"
                onClick={() => onSearchChange("")}
                aria-label="Clear search"
              >
                ×
              </button>
            )}
          </div>

          <button
            type="button"
            className={`filter-trigger glass-surface ${activeFilterCount > 0 ? "filter-trigger--active" : ""}`}
            onClick={onOpenFilters}
            aria-haspopup="dialog"
            aria-label={
              activeFilterCount > 0
                ? `Filters (${activeFilterCount} active)`
                : "Filters"
            }
          >
            <svg
              className="filter-trigger__icon"
              width={16}
              height={16}
              viewBox="0 0 20 20"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M3.5 5.5h13M6.5 10h7M8.75 14.5h2.5"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
              />
            </svg>
            <span>Filters</span>
            {activeFilterCount > 0 && (
              <span className="filter-trigger__badge">{activeFilterCount}</span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
