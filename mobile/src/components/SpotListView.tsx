import React from "react";
import {
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import * as Haptics from "expo-haptics";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type {
  CurrentConditionSummary,
  HoursFilter,
  SpotPhoto,
  StudySpot,
} from "@/lib/spots/types";
import { useAccessibilityPreferences } from "../hooks/useAccessibilityPreferences";
import { COLORS, RADII, SPACING, TYPE } from "../theme";
import { getBuildingModelForSpots } from "./buildingModels";
import { SpotThumbnail } from "./SpotPhotoGallery";
import type { SpotGroup } from "@/lib/spots/buildings";

const BRAND_STACKED_LOGO = require("../../assets/brand/SpartanStudy-stacked-on-dark.png");

const HOURS_FILTER_BLURB: Record<HoursFilter, string> = {
  all: "Showing all",
  open: "Showing open",
  closed: "Showing closed",
};

type SpotListViewProps = {
  groups: SpotGroup[];
  onOpenGroup: (group: SpotGroup) => void;
  spots: StudySpot[];
  selectedSpotId: string | null;
  conditionsById: Map<string, CurrentConditionSummary>;
  hoursFilter: HoursFilter;
  includeUnknown: boolean;
  onSelectAndOpenDetails: (spotId: string) => void;
  onShowOnMap: (spotId: string) => void;
  onEnableUnknown: () => void;
  onResetFilters: () => void;
};

export function SpotListView({
  groups,
  onOpenGroup,
  spots,
  selectedSpotId,
  hoursFilter,
  includeUnknown,
  onSelectAndOpenDetails,
  onShowOnMap,
  onEnableUnknown,
  onResetFilters,
}: SpotListViewProps) {
  const insets = useSafeAreaInsets();
  const [byBuilding, setByBuilding] = React.useState(false);
  const { width } = useWindowDimensions();
  const { increaseContrast } = useAccessibilityPreferences();
  const isRegularWidth = width >= 680;
  const hoursBlurbColor =
    hoursFilter === "open"
      ? COLORS.statusOpenText
      : hoursFilter === "closed"
        ? COLORS.statusClosedText
        : COLORS.textSecondary;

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
                style={({ pressed }) => [
                  styles.btn,
                  styles.btnSecondary,
                  pressed && styles.btnSecondaryPressed,
                ]}
              >
                <Text style={styles.btnSecondaryText}>
                  Include unknown values
                </Text>
              </Pressable>
            )}
            <Pressable
              accessibilityRole="button"
              onPress={onResetFilters}
              style={({ pressed }) => [
                styles.btn,
                styles.btnPrimary,
                pressed && styles.btnPrimaryPressed,
              ]}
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
      data={byBuilding ? groups.map((group) => group.matches[0]) : spots}
      keyExtractor={(item) => item.id}
      style={styles.list}
      keyboardDismissMode="on-drag"
      contentContainerStyle={[
        styles.listContent,
        isRegularWidth && styles.listContentRegular,
        { paddingBottom: Math.max(insets.bottom, 16) + 24 },
      ]}
      ListHeaderComponent={
        <View style={styles.modeRow}>
          {["Spots", "Buildings"].map((label, index) => {
            const active = byBuilding === (index === 1);
            return (
              <Pressable key={label} accessibilityRole="button" accessibilityState={{ selected: active }}
                style={[styles.mode, active && { backgroundColor: COLORS.surfaceElevated }]}
                onPress={() => setByBuilding(index === 1)}>
                <Text style={{ color: active ? COLORS.white : COLORS.textSecondary, fontWeight: "600" }}>{label}</Text>
                {active && (
                  <Text style={[styles.modeBlurb, { color: hoursBlurbColor }]}>
                    {HOURS_FILTER_BLURB[hoursFilter]}
                  </Text>
                )}
              </Pressable>
            );
          })}
        </View>
      }
      ItemSeparatorComponent={() => <View style={styles.separator} />}
      renderItem={({ item: spot, index }) => {
        if (byBuilding) {
          const group = groups[index];
          const count = group.matches.length;
          const model = getBuildingModelForSpots(
            group.spots.map((entry) => entry.id),
          );
          const buildingLabel =
            spot.spotType === "outdoor" ? spot.name : spot.buildingName;
          const buildingThumbnailPhoto: SpotPhoto = model
            ? {
                asset: model.poster,
                alt: `${model.title} model`,
                caption: model.title,
                status: "verified",
              }
            : {
                alt: `${buildingLabel} placeholder image`,
                caption: "",
                status: "placeholder",
              };
          return (
            <Pressable accessibilityRole="button" onPress={() => onOpenGroup(group)}
              style={({ pressed }) => [styles.card, styles.cardHeader, pressed && { opacity: 0.75 }]}>
              <SpotThumbnail photo={buildingThumbnailPhoto} size={84} />
              <View style={styles.cardHeaderText}>
                <Text
                  style={styles.buildingTitle}
                  numberOfLines={2}
                  ellipsizeMode="tail"
                >
                  {buildingLabel}
                </Text>
                <Text
                  style={{ color: COLORS.brandGlow }}
                  numberOfLines={1}
                  ellipsizeMode="tail"
                >
                  {count === group.spots.length ? `${count} ${count === 1 ? "spot" : "spots"}` : `${count} of ${group.spots.length} spots match`}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={COLORS.textSecondary} />
            </Pressable>
          );
        }
        const isSelected = spot.id === selectedSpotId;

        return (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Open details for ${spot.name}`}
            onPress={() => onSelectAndOpenDetails(spot.id)}
            style={({ pressed }) => [
              styles.card,
              increaseContrast && styles.cardHighContrast,
              isSelected && styles.cardSelected,
              pressed && styles.cardPressed,
            ]}
          >
            <View style={styles.cardHeader}>
              <SpotThumbnail spot={spot} size={84} />
              <View style={styles.cardHeaderText}>
                <Text
                  style={styles.cardTitle}
                  numberOfLines={2}
                  ellipsizeMode="tail"
                >
                  {spot.name}
                </Text>
                <Text
                  style={styles.cardLocation}
                  numberOfLines={2}
                  ellipsizeMode="tail"
                >
                  {spot.buildingName} · {spot.floorLabel}
                </Text>
              </View>
            </View>

            <View style={styles.cardActions}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Show ${spot.name} on map`}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  onShowOnMap(spot.id);
                }}
                style={({ pressed }) => [
                  styles.btn,
                  styles.btnGhost,
                  styles.btnSm,
                  styles.cardActionBtn,
                  pressed && styles.btnSecondaryPressed,
                ]}
              >
                <Ionicons
                  name="map-outline"
                  size={15}
                  color={COLORS.textPrimary}
                />
                <Text style={styles.btnGhostText}>Map</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`View details for ${spot.name}`}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  onSelectAndOpenDetails(spot.id);
                }}
                style={({ pressed }) => [
                  styles.btn,
                  styles.btnPrimary,
                  styles.btnSm,
                  styles.cardActionBtn,
                  pressed && styles.btnPrimaryPressed,
                ]}
              >
                <Text style={styles.btnPrimaryText}>Details</Text>
              </Pressable>
            </View>
          </Pressable>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  modeRow: { flexDirection: "row", padding: 4, borderRadius: 16, backgroundColor: COLORS.surfaceGrouped, marginBottom: 12 },
  mode: { flex: 1, minHeight: 44, paddingVertical: 6, alignItems: "center", justifyContent: "center", borderRadius: 12, gap: 1 },
  modeBlurb: { ...TYPE.caption1 },
  buildingTitle: { ...TYPE.headline, color: COLORS.textPrimary },
  list: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  listContent: {
    paddingHorizontal: 14,
    paddingTop: 12,
  },
  listContentRegular: {
    maxWidth: 680,
    width: "100%",
    alignSelf: "center",
  },
  separator: {
    height: 10,
  },
  card: {
    backgroundColor: COLORS.surfaceGrouped,
    borderRadius: RADII.lg,
    padding: SPACING.lg,
    gap: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.separator,
  },
  cardHighContrast: {
    borderWidth: 1,
    borderColor: COLORS.separatorHighContrast,
  },
  cardSelected: {
    borderWidth: 1.5,
    borderColor: COLORS.accent,
  },
  cardPressed: {
    opacity: 0.92,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: SPACING.md,
  },
  cardHeaderText: {
    flex: 1,
    minWidth: 0,
    gap: 6,
  },
  cardTitle: {
    ...TYPE.headline,
    color: COLORS.textPrimary,
  },
  cardLocation: {
    ...TYPE.subhead,
    color: COLORS.textSecondary,
  },
  cardActions: {
    flexDirection: "row",
    width: "100%",
    gap: SPACING.sm,
  },
  cardActionBtn: {
    flex: 1,
    minWidth: 0,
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
    borderColor: COLORS.separator,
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
    ...TYPE.title3,
    color: COLORS.textPrimary,
  },
  emptyText: {
    ...TYPE.subhead,
    color: COLORS.textSecondary,
  },
  emptyActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginTop: 6,
  },
  btn: {
    minHeight: 44,
    borderRadius: RADII.pill,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  btnSm: {
    minHeight: 44,
    gap: 4,
    paddingHorizontal: 11,
    paddingVertical: 10,
  },
  btnPrimary: {
    backgroundColor: COLORS.accent,
  },
  btnPrimaryPressed: {
    backgroundColor: COLORS.accentPressed,
  },
  btnPrimaryText: {
    ...TYPE.footnoteEmphasized,
    fontWeight: "700",
    color: COLORS.brandInkOnAccent,
  },
  btnSecondary: {
    backgroundColor: COLORS.surfaceElevated,
  },
  btnSecondaryPressed: {
    backgroundColor: COLORS.surfaceControlPressed,
  },
  btnSecondaryText: {
    ...TYPE.footnoteEmphasized,
    color: COLORS.textPrimary,
  },
  btnGhost: {
    backgroundColor: COLORS.neutralChip,
  },
  btnGhostText: {
    ...TYPE.footnoteEmphasized,
    color: COLORS.textPrimary,
  },
});
