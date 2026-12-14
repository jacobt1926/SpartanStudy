import React, { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { floorName, type SpotGroup } from "@/lib/spots/buildings";
import type { ScheduleEvaluation } from "@/lib/spots/types";
import { COLORS, TYPE } from "../theme";
import { ScheduleBadge, SpotAttributeChips } from "./SpotBadges";
import { SpotThumbnail } from "./SpotPhotoGallery";

type Props = {
  group: SpotGroup;
  schedules: Map<string, ScheduleEvaluation>;
  onOpen: (id: string) => void;
  increaseContrast: boolean;
};

export function BuildingSpots({ group, schedules, onOpen, increaseContrast }: Props) {
  const [floor, setFloor] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const spots = showAll ? group.spots : group.matches;
  const floors = [...new Set(spots.map(floorName))].sort((left, right) =>
    left.localeCompare(right, undefined, { numeric: true }),
  );
  const selected = floor && floors.includes(floor) ? floor : null;
  return (
    <View style={{ gap: 12 }}>
      {floors.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {[null, ...floors].map((label) => (
            <Pressable key={label ?? "all"} accessibilityRole="button"
              accessibilityState={{ selected: label === selected }} onPress={() => setFloor(label)}
              style={[styles.floor, label === selected && { backgroundColor: COLORS.brandGlow }]}>
              <Text style={{ color: label === selected ? COLORS.brandInkOnAccent : COLORS.white }}>
                {label ?? "All floors"}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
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
          <Pressable key={spot.id} accessibilityRole="button" onPress={() => onOpen(spot.id)}
            style={({ pressed }) => [styles.row, pressed && { backgroundColor: COLORS.surfaceControlPressed }]}>
            <SpotThumbnail spot={spot} size={64} />
            <View style={{ flex: 1, gap: 6, alignItems: "flex-start" }}>
              <Text style={styles.name}>{spot.name}</Text>
              <Text style={styles.location}>{spot.floorLabel}</Text>
              {schedule && <ScheduleBadge schedule={schedule} increaseContrast={increaseContrast} />}
              <SpotAttributeChips spot={spot} increaseContrast={increaseContrast} />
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
  row: { flexDirection: "row", gap: 12, padding: 12, backgroundColor: COLORS.surfaceGrouped, borderRadius: 16 },
  name: { ...TYPE.headline, color: COLORS.textPrimary },
  location: { ...TYPE.subhead, color: COLORS.textSecondary },
});
