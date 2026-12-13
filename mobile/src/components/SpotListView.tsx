import React from "react";
import { FlatList, Image, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type {
  CurrentConditionSummary,
  ScheduleEvaluation,
  StudySpot,
} from "@/lib/spots/types";
import { COLORS, RADII } from "../theme";
import {
  ScheduleBadge,
  SpotAttributeChips,
} from "./SpotBadges";

const BRAND_STACKED_LOGO = require("../../assets/brand/SpartanStudy-stacked-on-dark.png");

type SpotListViewProps = {
  spots: StudySpot[];
  selectedSpotId: string | null;
  conditionsById: Map<string, CurrentConditionSummary>;
  schedulesById: Map<string, ScheduleEvaluation>;
  includeUnknown: boolean;
  onSelectAndOpenDetails: (spotId: string) => void;
  onShowOnMap: (spotId: string) => void;
  onEnableUnknown: () => void;
  onResetFilters: () => void;
};

export function SpotListView({
  spots,
  selectedSpotId,
  schedulesById,
  includeUnknown,
  onSelectAndOpenDetails,
  onShowOnMap,
  onEnableUnknown,
  onResetFilters,
}: SpotListViewProps) {
  const insets = useSafeAreaInsets();

  if (spots.length === 0) {
    return (
      <View style={styles.emptyWrap}>
        <View style={styles.emptyCard}>
          <View style={styles.emptyBrandWrap}>
            <Image
              source={BRAND_STACKED_LOGO}
              style={styles.emptyBrandLogo}
              resizeMode="contain"
              accessibilityRole="image"
              accessibilityLabel="SpartanStudy"
            />
          </View>
          <Text style={styles.emptyTitle}>No matching study spots</Text>
          <Text style={styles.emptyText}>
            Spots with unverified or unknown attributes are hidden when strict
            filters are active.
          </Text>
          <View style={styles.emptyActions}>
            {!includeUnknown && (
              <Pressable
                accessibilityRole="button"
                onPress={onEnableUnknown}
                style={[styles.btn, styles.btnSecondary]}
              >
                <Text style={styles.btnSecondaryText}>
                  Include unknown values
                </Text>
              </Pressable>
            )}
            <Pressable
              accessibilityRole="button"
              onPress={onResetFilters}
              style={[styles.btn, styles.btnPrimary]}
            >
              <Text style={styles.btnPrimaryText}>Reset all filters</Text>
            </Pressable>
          </View>
        </View>
      </View>
    );
  }

  return (
    <FlatList
      data={spots}
      keyExtractor={(item) => item.id}
      style={styles.list}
      keyboardDismissMode="on-drag"
      contentContainerStyle={[
        styles.listContent,
        { paddingBottom: Math.max(insets.bottom, 16) + 24 },
      ]}
      ListHeaderComponent={
        <View style={styles.banner}>
          <Text style={styles.bannerText}>
            Sample dataset for prototype testing — verify hours and access on campus.
          </Text>
        </View>
      }
      ItemSeparatorComponent={() => <View style={styles.separator} />}
      renderItem={({ item: spot }) => {
        const schedule = schedulesById.get(spot.id);
        const isSelected = spot.id === selectedSpotId;

        return (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Open details for ${spot.name}`}
            onPress={() => onSelectAndOpenDetails(spot.id)}
            style={({ pressed }) => [
              styles.card,
              isSelected && styles.cardSelected,
              pressed && styles.cardPressed,
            ]}
          >
            <View style={styles.cardTop}>
              <Text style={styles.cardTitle}>{spot.name}</Text>
              {schedule && <ScheduleBadge schedule={schedule} />}
            </View>

            <Text style={styles.cardLocation}>
              {spot.buildingName} · {spot.floorLabel} · {spot.campusArea}
            </Text>

            <View style={styles.cardBottom}>
              <SpotAttributeChips spot={spot} />
              <View style={styles.cardActions}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Show ${spot.name} on map`}
                  onPress={() => onShowOnMap(spot.id)}
                  style={[styles.btn, styles.btnGhost, styles.btnSm]}
                >
                  <Text style={styles.btnGhostText}>Map</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`View details for ${spot.name}`}
                  onPress={() => onSelectAndOpenDetails(spot.id)}
                  style={[styles.btn, styles.btnPrimary, styles.btnSm]}
                >
                  <Text style={styles.btnPrimaryText}>Details</Text>
                </Pressable>
              </View>
            </View>
          </Pressable>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  list: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  listContent: {
    paddingHorizontal: 14,
    paddingTop: 12,
  },
  banner: {
    backgroundColor: COLORS.surfaceGrouped,
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.borderSubtle,
  },
  bannerText: {
    fontSize: 12,
    color: COLORS.textMuted,
    lineHeight: 16,
  },
  separator: {
    height: 10,
  },
  card: {
    backgroundColor: COLORS.surfaceGrouped,
    borderRadius: RADII.lg,
    padding: 14,
    gap: 9,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  cardSelected: {
    borderColor: COLORS.accent,
  },
  cardPressed: {
    opacity: 0.9,
  },
  cardTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 10,
  },
  cardTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.textPrimary,
    letterSpacing: -0.2,
  },
  cardLocation: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  cardBottom: {
    marginTop: 2,
    gap: 10,
  },
  cardActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 8,
  },
  emptyWrap: {
    flex: 1,
    backgroundColor: COLORS.background,
    justifyContent: "center",
    padding: 20,
  },
  emptyCard: {
    backgroundColor: COLORS.surfaceGrouped,
    borderRadius: RADII.lg,
    padding: 20,
    gap: 10,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  emptyBrandWrap: {
    alignItems: "center",
    marginBottom: 4,
  },
  emptyBrandLogo: {
    height: 68,
    width: undefined,
    aspectRatio: 1800 / 1189,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: COLORS.textPrimary,
  },
  emptyText: {
    fontSize: 14,
    color: COLORS.textSecondary,
    lineHeight: 20,
  },
  emptyActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginTop: 6,
  },
  btn: {
    borderRadius: RADII.pill,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  btnSm: {
    paddingHorizontal: 13,
    paddingVertical: 7,
  },
  btnPrimary: {
    backgroundColor: COLORS.accent,
  },
  btnPrimaryText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#04160A",
  },
  btnSecondary: {
    backgroundColor: COLORS.surfaceElevated,
  },
  btnSecondaryText: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.textPrimary,
  },
  btnGhost: {
    backgroundColor: "rgba(255, 255, 255, 0.08)",
  },
  btnGhostText: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.textPrimary,
  },
});
