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
  return (
    <header className="discovery-header">
      <div className="discovery-header__inner">
        <div className="discovery-header__top">
          <div className="discovery-header__brand">
            <span className="discovery-header__title">SpartanStudy</span>
            <span className="discovery-header__count" aria-live="polite">
              {resultCount === totalCount
                ? `${totalCount} spots`
                : `${resultCount} of ${totalCount} spots`}
            </span>
          </div>

          <div
            className="view-toggle"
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
          <div className="search-box">
            <input
              type="search"
              className="search-box__input"
              value={searchQuery}
              onChange={(event) => onSearchChange(event.target.value)}
              placeholder="Search spot, building, or area..."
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
            className={`filter-trigger ${activeFilterCount > 0 ? "filter-trigger--active" : ""}`}
            onClick={onOpenFilters}
            aria-haspopup="dialog"
          >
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
