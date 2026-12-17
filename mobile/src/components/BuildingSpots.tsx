import React, { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import * as Haptics from "expo-haptics";
import { buildingFloors, floorName, type SpotGroup } from "@/lib/spots/buildings";
import type { ScheduleEvaluation } from "@/lib/spots/types";
import { COLORS, RADII, TYPE } from "../theme";
import { ScheduleBadge, SpotAttributeChips } from "./SpotBadges";
import { SpotThumbnail } from "./SpotPhotoGallery";

type Props = {
  group: SpotGroup;
  schedules: Map<string, ScheduleEvaluation>;
  onOpen: (id: string) => void;
  increaseContrast: boolean;
  selectedFloor?: string | null;
  onSelectFloor?: (floor: string | null) => void;
  showAll?: boolean;
  onShowAllChange?: (showAll: boolean) => void;
  hideFloorSwitcher?: boolean;
};

export function BuildingFloorSwitcher({
  group,
  selectedFloor,
  onSelectFloor,
  showAll = false,
}: {
  group: SpotGroup;
  selectedFloor?: string | null;
  onSelectFloor?: (floor: string | null) => void;
  showAll?: boolean;
}) {
  const spots = showAll ? group.spots : group.matches;
  const floors = buildingFloors(spots);
  if (floors.length <= 1) return null;
  const selected =
    selectedFloor && floors.includes(selectedFloor) ? selectedFloor : null;

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: 8 }}
    >
      {[null, ...floors].map((label) => (
        <Pressable
          key={label ?? "all"}
          accessibilityRole="button"
          accessibilityState={{ selected: label === selected }}
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            onSelectFloor?.(label);
          }}
          style={[
            styles.floor,
            label === selected && { backgroundColor: COLORS.brandGlow },
          ]}
        >
          <Text
            style={{
              color: label === selected ? COLORS.brandInkOnAccent : COLORS.white,
            }}
          >
            {label ?? "All floors"}
          </Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

export function BuildingSpots({
  group,
  schedules,
  onOpen,
  increaseContrast,
  selectedFloor,
  onSelectFloor,
  showAll: controlledShowAll,
  onShowAllChange,
  hideFloorSwitcher = false,
}: Props) {
  const [localFloor, setLocalFloor] = useState<string | null>(null);
  const [localShowAll, setLocalShowAll] = useState(false);
  const floor = selectedFloor !== undefined ? selectedFloor : localFloor;
  const setFloor = onSelectFloor ?? setLocalFloor;
  const showAll =
    controlledShowAll !== undefined ? controlledShowAll : localShowAll;
  const setShowAll = onShowAllChange ?? setLocalShowAll;
  const spots = showAll ? group.spots : group.matches;
  const floors = buildingFloors(spots);
  const selected = floor && floors.includes(floor) ? floor : null;
  return (
    <View style={{ gap: 12 }}>
      {!hideFloorSwitcher && (
        <BuildingFloorSwitcher
          group={group}
          selectedFloor={selected}
          onSelectFloor={setFloor}
          showAll={showAll}
        />
      )}
      {group.matches.length < group.spots.length && (
        <Pressable accessibilityRole="button" style={styles.toggle} onPress={() => {
          setShowAll(!showAll);
          setFloor(null);
        }}>
          <Text style={{ color: COLORS.brandGlow }}>{showAll ? "Show matching spots only" : `View all ${group.spots.length} spots`}</Text>
        </Pressable>
      )}
      {spots.filter((spot) => !selected || floorName(spot) === selected).map((spot) => {
        const schedule = schedules.get(spot.id);
        return (
          <Pressable
            key={spot.id}
            accessibilityRole="button"
            onPress={() => onOpen(spot.id)}
            style={({ pressed }) => [
              styles.row,
              increaseContrast && styles.rowHighContrast,
              pressed && { backgroundColor: COLORS.surfaceControlPressed },
            ]}
          >
            <View style={styles.topRow}>
              <SpotThumbnail spot={spot} size={64} />
              <View style={styles.textCol}>
                <Text style={styles.name}>{spot.name}</Text>
                <Text style={styles.location}>{spot.floorLabel}</Text>
              </View>
            </View>
            <View style={styles.badgesRow}>
              {schedule && (
                <ScheduleBadge
                  schedule={schedule}
                  increaseContrast={increaseContrast}
                  compact
                />
              )}
              <SpotAttributeChips
                spot={spot}
                increaseContrast={increaseContrast}
              />
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  floor: { minHeight: 44, justifyContent: "center", paddingHorizontal: 16, borderRadius: 24, backgroundColor: COLORS.surfaceControl },
  toggle: { minHeight: 44, justifyContent: "center" },
  row: {
    gap: 10,
    padding: 12,
    backgroundColor: COLORS.surfaceGrouped,
    borderRadius: RADII.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.separator,
  },
  rowHighContrast: {
    borderWidth: 1,
    borderColor: COLORS.separatorHighContrast,
  },
  topRow: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  textCol: { flex: 1, gap: 4 },
  badgesRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6 },
  name: { ...TYPE.headline, color: COLORS.textPrimary },
  location: { ...TYPE.subhead, color: COLORS.textSecondary },
});
