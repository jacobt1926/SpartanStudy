import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import * as Haptics from "expo-haptics";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { DEFAULT_FILTERS, STUDY_VIBES } from "@/lib/spots/constants";
import { FILTER_OPTIONS, type FilterOptionCategory } from "@/lib/spots/filterOptions";
import { countActiveFilters } from "@/lib/spots/filters";
import type { SpotFilters } from "@/lib/spots/types";
import { VibeArtwork } from "./VibeArtwork";
import { useAccessibilityPreferences } from "../hooks/useAccessibilityPreferences";
import { COLORS, RADII, SPACING, TYPE } from "../theme";

type FilterModalProps = {
  isOpen: boolean;
  filters: SpotFilters;
  countMatches: (filters: SpotFilters) => number;
  onChange: (next: SpotFilters) => void;
  onClose: () => void;
};

const SECTIONS: { category: FilterOptionCategory; reset: string; note?: string }[] = [
  { category: "Vibe", reset: "All vibes" },
  { category: "Hours", reset: "All hours", note: "Uses facility hours from now. Sample hours may vary. Check room availability separately." },
  { category: "Occupancy", reset: "Any", note: "Uses sample reports or your own check-in for each spot." },
  { category: "Campus area", reset: "All areas" },
  { category: "Noise", reset: "Any noise" },
  { category: "Privacy", reset: "Any privacy" },
  { category: "Group size", reset: "Any group size" },
  { category: "Spot type", reset: "All types" },
];

function areFiltersEqual(a: SpotFilters, b: SpotFilters) {
  return (Object.keys(a) as (keyof SpotFilters)[]).every(key => a[key] === b[key]);
}

function formatSpotCount(count: number): string {
  return `${count} ${count === 1 ? "spot" : "spots"}`;
}

function FilterPillRow({ section, draft, increaseContrast, onChange }: {
  section: (typeof SECTIONS)[number];
  draft: SpotFilters;
  increaseContrast: boolean;
  onChange: (filters: SpotFilters) => void;
}) {
  const { category, reset, note } = section;
  const options = FILTER_OPTIONS.filter(item => item.category === category);
  const selected = options.find(option => option.isActive(draft));
  return (
    <View style={styles.group}>
      <Text accessibilityRole="header" style={styles.groupLabel}>
        {category === "Noise" ? "Typical noise" : category}
      </Text>
      {note && <Text style={styles.sampleNoteText}>{note}</Text>}
      <View style={styles.pills}>
        {[undefined, ...options].map(option => {
          const active = selected === option;
          const label = option?.label ?? reset;
          const vibe = category === "Vibe" && STUDY_VIBES.find(item => option?.id === `vibe:${item.id}`);
          return (
            <Pressable key={option?.id ?? "all"} accessibilityRole="button"
              accessibilityLabel={vibe ? `${label}, ${vibe.description}` : label}
              accessibilityState={{ selected: active }}
              onPress={() => {
                if (active) return;
                Haptics.selectionAsync().catch(() => {});
                const choice = option ?? selected;
                if (choice) onChange(choice.toggle(draft));
              }}
              style={({ pressed }) => [
                styles.pill,
                {
                  borderColor: active ? COLORS.accent : increaseContrast ? COLORS.separatorHighContrast : COLORS.borderSubtle,
                  borderWidth: increaseContrast || active ? 1 : StyleSheet.hairlineWidth,
                },
                active && styles.pillActive,
                pressed && (active ? styles.pillActivePressed : styles.pillPressed),
              ]}>
              {active && <Ionicons name="checkmark" size={14} color={COLORS.statusOpenText} />}
              {vibe && <VibeArtwork vibe={vibe.id} size={28} />}
              <Text style={[styles.pillText, active && styles.pillTextActive]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function ToggleRow({
  label,
  description,
  value,
  onValueChange,
}: {
  label: string;
  description?: string;
  value: boolean;
  onValueChange: (next: boolean) => void;
}) {
  const accessibilityLabel = description ? `${label}. ${description}` : label;

  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: value }}
      onPress={() => {
        Haptics.selectionAsync().catch(() => {});
        onValueChange(!value);
      }}
      style={({ pressed }) => [
        styles.switchRow,
        pressed && styles.switchRowPressed,
      ]}
    >
      <View style={styles.switchCopy}>
        <Text style={styles.switchLabel}>{label}</Text>
        {description ? (
          <Text style={styles.switchDescription}>{description}</Text>
        ) : null}
      </View>
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <Switch
          accessible={false}
          value={value}
          onValueChange={(next) => {
            Haptics.selectionAsync().catch(() => {});
            onValueChange(next);
          }}
          trackColor={{
            false: COLORS.surfaceControlPressed,
            true: COLORS.accentStrong,
          }}
          thumbColor={value ? COLORS.brandGlow : COLORS.textPrimary}
          ios_backgroundColor={COLORS.surfaceControlPressed}
        />
      </View>
    </Pressable>
  );
}

export function FilterModal({
  isOpen,
  filters,
  countMatches,
  onChange,
  onClose,
}: FilterModalProps) {
  const insets = useSafeAreaInsets();
  const { reduceMotion, increaseContrast } = useAccessibilityPreferences();

  const [draft, setDraft] = useState<SpotFilters>(filters);
  const [wasOpen, setWasOpen] = useState(isOpen);
  const hasEditedRef = useRef(false);

  if (isOpen !== wasOpen) {
    setWasOpen(isOpen);
    if (isOpen) {
      setDraft(filters);
    }
  }

  useEffect(() => {
    if (isOpen) {
      hasEditedRef.current = false;
    }
  }, [isOpen]);

  const matchCount = useMemo(
    () => isOpen ? countMatches(draft) : 0,
    [countMatches, draft, isOpen],
  );
  const activeDraftCount = useMemo(
    () => countActiveFilters(draft),
    [draft],
  );
  const isDirty = useMemo(
    () => !areFiltersEqual(draft, filters),
    [draft, filters],
  );
  const trimmedSearchQuery = draft.searchQuery.trim();
  const hasSearchQuery = trimmedSearchQuery.length > 0;

  useEffect(() => {
    if (!isOpen || !hasEditedRef.current) return;

    const timer = setTimeout(() => {
      AccessibilityInfo.announceForAccessibility(
        matchCount === 0
          ? "No matching spots"
          : `${formatSpotCount(matchCount)} ${matchCount === 1 ? "matches" : "match"}`,
      );
    }, 250);

    return () => clearTimeout(timer);
  }, [isOpen, matchCount]);

  const updateDraft = (updater: (prev: SpotFilters) => SpotFilters) => {
    hasEditedRef.current = true;
    setDraft(updater);
  };

  const handleCancel = () => {
    Haptics.selectionAsync().catch(() => {});
    onClose();
  };

  const handleReset = () => {
    if (activeDraftCount === 0) return;
    Haptics.selectionAsync().catch(() => {});
    hasEditedRef.current = true;
    setDraft((prev) => ({
      ...DEFAULT_FILTERS,
      searchQuery: prev.searchQuery,
    }));
  };

  const handleClearSearch = () => {
    Haptics.selectionAsync().catch(() => {});
    hasEditedRef.current = true;
    setDraft((prev) => ({ ...prev, searchQuery: "" }));
    AccessibilityInfo.announceForAccessibility("Search query cleared");
  };

  const handleApply = () => {
    Haptics.selectionAsync().catch(() => {});
    onChange(draft);
    onClose();
  };

  const dividerColor = increaseContrast
    ? COLORS.separatorHighContrast
    : COLORS.separator;
  const cardBorderColor = increaseContrast
    ? COLORS.separatorHighContrast
    : COLORS.borderSubtle;

  const statusParts: string[] = [
    activeDraftCount === 0 ? "No active filters" : `${activeDraftCount} active`,
  ];
  if (isDirty) {
    statusParts.push("Unsaved");
  }
  const statusSubtitle = statusParts.join(" · ");

  return (
    <Modal
      visible={isOpen}
      animationType={reduceMotion ? "fade" : "slide"}
      presentationStyle={Platform.OS === "ios" ? "pageSheet" : "overFullScreen"}
      onRequestClose={handleCancel}
    >
      <View
        style={[
          styles.container,
          {
            paddingTop: Platform.OS === "ios" ? 0 : insets.top,
            paddingLeft: insets.left,
            paddingRight: insets.right,
          },
        ]}
      >
        <View style={styles.handleWrap}>
          <View style={styles.handle} />
        </View>

        <View style={[styles.header, { borderBottomColor: dividerColor }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Cancel"
            accessibilityHint={
              isDirty
                ? "Discards unsaved filter changes and closes"
                : "Closes filters"
            }
            hitSlop={6}
            onPress={handleCancel}
            style={({ pressed }) => [
              styles.headerActionBtn,
              styles.headerActionLeft,
              pressed && styles.headerActionPressed,
            ]}
          >
            <Text style={styles.cancelText}>Cancel</Text>
          </Pressable>

          <View style={styles.headerCenter}>
            <Text accessibilityRole="header" style={styles.title}>
              Filters
            </Text>
            <Text
              accessibilityLiveRegion="polite"
              style={[
                styles.headerSubtitle,
                isDirty && styles.headerSubtitleDirty,
              ]}
            >
              {statusSubtitle}
            </Text>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Reset filters"
            accessibilityHint={
              hasSearchQuery
                ? "Resets all filters while keeping your search query"
                : "Resets all filters to default"
            }
            accessibilityState={{ disabled: activeDraftCount === 0 }}
            disabled={activeDraftCount === 0}
            hitSlop={6}
            onPress={handleReset}
            style={({ pressed }) => [
              styles.headerActionBtn,
              styles.headerActionRight,
              pressed && activeDraftCount > 0 && styles.headerActionPressed,
            ]}
          >
            <Text
              style={[
                styles.resetHeaderText,
                activeDraftCount === 0 && styles.resetHeaderTextDisabled,
              ]}
            >
              Reset
            </Text>
          </Pressable>
        </View>

        <ScrollView
          contentInsetAdjustmentBehavior="never"
          contentContainerStyle={styles.body}
          showsVerticalScrollIndicator={false}
        >
          {hasSearchQuery && (
            <View
              style={[
                styles.searchCard,
                { borderColor: cardBorderColor },
              ]}
            >
              <View style={styles.searchCopy}>
                <View style={styles.searchLabelRow}>
                  <Ionicons
                    name="search"
                    size={13}
                    color={COLORS.textMuted}
                    accessibilityElementsHidden
                    importantForAccessibility="no"
                  />
                  <Text style={styles.searchLabel}>Search query</Text>
                  <Text style={styles.searchKeepNote}>· Kept on reset</Text>
                </View>
                <Text
                  numberOfLines={2}
                  style={styles.searchQueryText}
                >
                  “{trimmedSearchQuery}”
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Clear search query ${trimmedSearchQuery}`}
                accessibilityHint="Removes the current search when applied"
                hitSlop={6}
                onPress={handleClearSearch}
                style={({ pressed }) => [
                  styles.clearSearchBtn,
                  increaseContrast && {
                    borderWidth: 1,
                    borderColor: COLORS.separatorHighContrast,
                  },
                  pressed && styles.clearSearchBtnPressed,
                ]}
              >
                <Ionicons
                  name="close-circle"
                  size={15}
                  color={COLORS.textSecondary}
                  accessibilityElementsHidden
                  importantForAccessibility="no"
                />
                <Text style={styles.clearSearchText}>Clear</Text>
              </Pressable>
            </View>
          )}

          {SECTIONS.map(section => (
            <FilterPillRow key={section.category} section={section} draft={draft}
              increaseContrast={increaseContrast} onChange={next => updateDraft(() => next)} />
          ))}
          <View style={styles.group}>
            <Text accessibilityRole="header" style={styles.groupLabel}>
              Accessibility
            </Text>
            <View
              style={[
                styles.switchCard,
                { borderColor: cardBorderColor },
              ]}
            >
              <ToggleRow
                label="Step-free entrance"
                value={draft.stepFreeEntranceOnly}
                onValueChange={(stepFreeEntranceOnly) =>
                  updateDraft((prev) => ({ ...prev, stepFreeEntranceOnly }))
                }
              />
              <View
                style={[styles.divider, { backgroundColor: dividerColor }]}
              />
              <ToggleRow
                label="Step-free route to spot"
                value={draft.stepFreeRouteOnly}
                onValueChange={(stepFreeRouteOnly) =>
                  updateDraft((prev) => ({ ...prev, stepFreeRouteOnly }))
                }
              />
              <View
                style={[styles.divider, { backgroundColor: dividerColor }]}
              />
              <ToggleRow
                label="Accessible seating / table"
                value={draft.accessibleSeatingOnly}
                onValueChange={(accessibleSeatingOnly) =>
                  updateDraft((prev) => ({ ...prev, accessibleSeatingOnly }))
                }
              />
            </View>
          </View>

          <View style={styles.group}>
            <Text accessibilityRole="header" style={styles.groupLabel}>
              Unknown values
            </Text>
            <View
              style={[
                styles.switchCard,
                {
                  borderColor: draft.includeUnknown
                    ? COLORS.accent
                    : cardBorderColor,
                  borderWidth:
                    draft.includeUnknown || increaseContrast
                      ? 1
                      : StyleSheet.hairlineWidth,
                },
                draft.includeUnknown && styles.switchCardActive,
              ]}
            >
              <ToggleRow
                label="Include unknown values"
                description="Keep spots with unverified details for active filters."
                value={draft.includeUnknown}
                onValueChange={(includeUnknown) =>
                  updateDraft((prev) => ({ ...prev, includeUnknown }))
                }
              />
            </View>
          </View>
        </ScrollView>

        <View
          style={[
            styles.footer,
            {
              borderTopColor: dividerColor,
              paddingBottom: Math.max(insets.bottom, SPACING.md),
            },
          ]}
        >
          {matchCount === 0 && (
            <View style={styles.emptyHintRow}>
              <Ionicons
                name="information-circle-outline"
                size={15}
                color={COLORS.statusAmberText}
                accessibilityElementsHidden
                importantForAccessibility="no"
              />
              <Text style={styles.emptyHintText}>
                No spots match. Clear a filter or include unknown values.
              </Text>
            </View>
          )}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              matchCount === 0
                ? "Apply filters and show 0 spots"
                : `Apply filters and show ${formatSpotCount(matchCount)}`
            }
            onPress={handleApply}
            style={({ pressed }) => [
              styles.applyBtn,
              matchCount === 0 && styles.applyBtnEmpty,
              matchCount === 0 && increaseContrast && {
                borderColor: COLORS.separatorHighContrast,
              },
              pressed &&
                (matchCount === 0
                  ? styles.applyBtnEmptyPressed
                  : styles.applyBtnPressed),
            ]}
          >
            <Text
              style={[
                styles.applyBtnText,
                matchCount === 0 && styles.applyBtnTextEmpty,
              ]}
            >
              Show {formatSpotCount(matchCount)}
            </Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.surfaceGrouped,
  },
  handleWrap: {
    alignItems: "center",
    paddingTop: 8,
    paddingBottom: 2,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: "rgba(235, 235, 245, 0.30)",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: SPACING.md,
    paddingVertical: 6,
    gap: SPACING.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerActionBtn: {
    minHeight: 44,
    minWidth: 60,
    paddingHorizontal: 6,
    borderRadius: RADII.sm,
    justifyContent: "center",
  },
  headerActionLeft: {
    alignItems: "flex-start",
  },
  headerActionRight: {
    alignItems: "flex-end",
  },
  headerActionPressed: {
    backgroundColor: COLORS.surfaceControl,
  },
  cancelText: {
    ...TYPE.subhead,
    color: COLORS.textSecondary,
    fontWeight: "500",
  },
  headerCenter: {
    flex: 1,
    alignItems: "center",
    gap: 1,
  },
  title: {
    ...TYPE.headline,
    color: COLORS.textPrimary,
  },
  headerSubtitle: {
    ...TYPE.caption1,
    color: COLORS.textMuted,
  },
  headerSubtitleDirty: {
    color: COLORS.statusOpenText,
  },
  resetHeaderText: {
    ...TYPE.subheadEmphasized,
    color: COLORS.brandGlow,
  },
  resetHeaderTextDisabled: {
    color: "rgba(235, 235, 245, 0.35)",
  },
  body: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.xl,
    gap: 14,
  },
  searchCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: SPACING.md,
    backgroundColor: COLORS.surfaceCard,
    borderRadius: RADII.md,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: SPACING.md,
    paddingVertical: 10,
  },
  searchCopy: {
    flex: 1,
    gap: 3,
  },
  searchLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 5,
  },
  searchLabel: {
    ...TYPE.caption1,
    fontWeight: "600",
    color: COLORS.textMuted,
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  searchKeepNote: {
    ...TYPE.caption1,
    color: COLORS.textMuted,
  },
  searchQueryText: {
    ...TYPE.subheadEmphasized,
    color: COLORS.textPrimary,
  },
  clearSearchBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    minHeight: 34,
    paddingHorizontal: 10,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.surfaceControl,
  },
  clearSearchBtnPressed: {
    backgroundColor: COLORS.surfaceControlPressed,
  },
  clearSearchText: {
    ...TYPE.footnoteEmphasized,
    color: COLORS.textPrimary,
  },
  group: {
    gap: 7,
  },
  groupLabel: {
    ...TYPE.caption1,
    fontWeight: "700",
    color: COLORS.textMuted,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  sampleNoteText: {
    ...TYPE.caption1,
    color: COLORS.textMuted,
    flexShrink: 1,
  },
  pills: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    minHeight: 44,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.surfaceElevated,
  },
  pillActive: {
    backgroundColor: COLORS.accentTint,
  },
  pillPressed: {
    backgroundColor: COLORS.surfaceControlPressed,
  },
  pillActivePressed: {
    backgroundColor: "rgba(48, 209, 88, 0.24)",
  },
  pillText: {
    flexShrink: 1,
    ...TYPE.footnote,
    fontWeight: "500",
    color: COLORS.textSecondary,
  },
  pillTextActive: {
    color: COLORS.statusOpenText,
    fontWeight: "600",
  },
  switchCard: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADII.md,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: "hidden",
  },
  switchCardActive: {
    backgroundColor: "rgba(48, 209, 88, 0.08)",
  },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: SPACING.md,
    minHeight: 46,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  switchRowPressed: {
    backgroundColor: COLORS.surfaceControl,
  },
  switchCopy: {
    flex: 1,
    gap: 2,
  },
  switchLabel: {
    ...TYPE.subhead,
    color: COLORS.textPrimary,
    fontWeight: "500",
  },
  switchDescription: {
    ...TYPE.caption1,
    color: COLORS.textMuted,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 14,
  },
  footer: {
    gap: 8,
    paddingHorizontal: SPACING.lg,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    backgroundColor: COLORS.surfaceGrouped,
  },
  emptyHintRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  emptyHintText: {
    ...TYPE.caption1,
    color: COLORS.statusAmberText,
    flexShrink: 1,
    textAlign: "center",
  },
  applyBtn: {
    minHeight: 48,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.accent,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: SPACING.lg,
    paddingVertical: 12,
  },
  applyBtnPressed: {
    backgroundColor: COLORS.accentPressed,
  },
  applyBtnEmpty: {
    backgroundColor: COLORS.surfaceControlPressed,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.borderSubtle,
  },
  applyBtnEmptyPressed: {
    backgroundColor: COLORS.surfaceControl,
  },
  applyBtnText: {
    ...TYPE.calloutEmphasized,
    color: COLORS.brandInkOnAccent,
    fontWeight: "700",
  },
  applyBtnTextEmpty: {
    color: COLORS.textPrimary,
  },
});
