import React from "react";
import {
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
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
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
import { COLORS, RADII } from "../theme";

type FilterModalProps = {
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
    <View style={styles.group}>
      <Text style={styles.groupLabel}>{label}</Text>
      <View style={styles.pills}>
        {options.map((option) => {
          const active = value === option.value;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                onSelect(option.value);
              }}
              style={[styles.pill, active && styles.pillActive]}
            >
              <Text style={[styles.pillText, active && styles.pillTextActive]}>
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function ToggleRow({
  label,
  value,
  onValueChange,
}: {
  label: string;
  value: boolean;
  onValueChange: (next: boolean) => void;
}) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      onPress={() => {
        Haptics.selectionAsync().catch(() => {});
        onValueChange(!value);
      }}
      style={styles.switchRow}
    >
      <Text style={styles.switchLabel}>{label}</Text>
      <Switch
        value={value}
        onValueChange={(next) => {
          Haptics.selectionAsync().catch(() => {});
          onValueChange(next);
        }}
        trackColor={{ false: "#3A3A3C", true: COLORS.accentStrong }}
        thumbColor={value ? COLORS.accent : "#E5E5EA"}
      />
    </Pressable>
  );
}

export function FilterModal({
  isOpen,
  filters,
  matchCount,
  onChange,
  onClose,
}: FilterModalProps) {
  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible={isOpen}
      animationType="slide"
      presentationStyle={Platform.OS === "ios" ? "pageSheet" : "overFullScreen"}
      onRequestClose={onClose}
    >
      <View style={styles.container}>
        <View style={styles.handleWrap}>
          <View style={styles.handle} />
        </View>

        <View style={styles.header}>
          <Text style={styles.title}>Filter study spots</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close filters"
            hitSlop={10}
            onPress={onClose}
            style={styles.closeBtn}
          >
            <Ionicons name="close" size={18} color={COLORS.textSecondary} />
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.body}>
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

          <View style={styles.group}>
            <Text style={styles.groupLabel}>Hours & accessibility</Text>
            <View style={styles.switchCard}>
              <ToggleRow
                label="Open now (confirmed schedule)"
                value={filters.openNow}
                onValueChange={(openNow) => onChange({ ...filters, openNow })}
              />
              <View style={styles.divider} />
              <ToggleRow
                label="Step-free entrance"
                value={filters.stepFreeEntranceOnly}
                onValueChange={(stepFreeEntranceOnly) =>
                  onChange({ ...filters, stepFreeEntranceOnly })
                }
              />
              <View style={styles.divider} />
              <ToggleRow
                label="Step-free route to spot"
                value={filters.stepFreeRouteOnly}
                onValueChange={(stepFreeRouteOnly) =>
                  onChange({ ...filters, stepFreeRouteOnly })
                }
              />
              <View style={styles.divider} />
              <ToggleRow
                label="Accessible seating / table"
                value={filters.accessibleSeatingOnly}
                onValueChange={(accessibleSeatingOnly) =>
                  onChange({ ...filters, accessibleSeatingOnly })
                }
              />
            </View>
          </View>

          <View style={[styles.group, styles.highlightCard]}>
            <Text style={styles.groupLabel}>Unknown values</Text>
            <ToggleRow
              label="Include spots with unknown / unverified values for active filters"
              value={filters.includeUnknown}
              onValueChange={(includeUnknown) =>
                onChange({ ...filters, includeUnknown })
              }
            />
          </View>
        </ScrollView>

        <View
          style={[
            styles.footer,
            { paddingBottom: Math.max(insets.bottom, 14) + 6 },
          ]}
        >
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              onChange({
                ...DEFAULT_FILTERS,
                searchQuery: filters.searchQuery,
              });
            }}
            style={styles.resetBtn}
          >
            <Text style={styles.resetBtnText}>Reset filters</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={onClose}
            style={styles.applyBtn}
          >
            <Text style={styles.applyBtnText}>
              Show {matchCount} {matchCount === 1 ? "spot" : "spots"}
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
    paddingTop: 10,
    paddingBottom: 4,
  },
  handle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: "rgba(255, 255, 255, 0.28)",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.borderSubtle,
  },
  title: {
    fontSize: 19,
    fontWeight: "700",
    color: COLORS.white,
    letterSpacing: -0.3,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: "center",
    justifyContent: "center",
  },
  body: {
    padding: 16,
    gap: 18,
  },
  group: {
    gap: 9,
  },
  groupLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.textMuted,
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  pills: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  pill: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADII.pill,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  pillActive: {
    backgroundColor: COLORS.accentTint,
    borderColor: COLORS.accent,
  },
  pillText: {
    fontSize: 13,
    fontWeight: "500",
    color: COLORS.textSecondary,
  },
  pillTextActive: {
    color: COLORS.accent,
    fontWeight: "700",
  },
  switchCard: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADII.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.borderSubtle,
    paddingHorizontal: 14,
  },
  highlightCard: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADII.md,
    padding: 14,
    borderWidth: 1,
    borderColor: "rgba(48, 209, 88, 0.3)",
  },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingVertical: 11,
  },
  switchLabel: {
    flex: 1,
    fontSize: 14,
    color: COLORS.textPrimary,
    lineHeight: 19,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: COLORS.borderSubtle,
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.borderSubtle,
    backgroundColor: COLORS.surfaceGrouped,
  },
  resetBtn: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.surfaceElevated,
  },
  resetBtnText: {
    fontSize: 14,
    fontWeight: "600",
    color: COLORS.textPrimary,
  },
  applyBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.accent,
    alignItems: "center",
  },
  applyBtnText: {
    fontSize: 15,
    fontWeight: "700",
    color: "#04160A",
  },
});
