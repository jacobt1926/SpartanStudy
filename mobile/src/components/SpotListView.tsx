import React, { useRef, useState } from "react";
import {
  ActivityIndicator, FlatList, Keyboard, Pressable, StyleSheet,
  Text, TextInput, useWindowDimensions, View,
} from "react-native";
import * as Location from "expo-location";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { groupId, type SpotGroup } from "@/lib/spots/buildings";
import { distanceMetres, orderSpots, walkMinutes, type Origin } from "@/lib/spots/discovery";
import type { ScheduleEvaluation, StudySpot } from "@/lib/spots/types";
import { useAccessibilityPreferences } from "../hooks/useAccessibilityPreferences";
import { COLORS, RADII, TYPE } from "../theme";
import { EmptyMatches, FilterStrip, type FilterControls } from "./DiscoveryFilters";
import { getBuildingModelForSpots } from "./buildingModels";
import type { SaveControls } from "./SaveButton";
import { SpotArtwork, SpotPreview } from "./SpotPreview";

type SpotListViewProps = FilterControls & {
  groups: SpotGroup[];
  onOpenGroup: (group: SpotGroup) => void;
  spots: StudySpot[];
  schedules: Map<string, ScheduleEvaluation>;
  saves: SaveControls;
  onOpenFilters: () => void;
  onSelectAndOpenDetails: (spotId: string) => void;
  onShowOnMap: (spotId: string) => void;
};

export function SpotListView({
  groups, onOpenGroup, spots, schedules, filters, saves,
  onChangeFilters, onOpenFilters, onSelectAndOpenDetails, onShowOnMap,
}: SpotListViewProps) {
  const insets = useSafeAreaInsets();
  const { width, fontScale } = useWindowDimensions();
  const { increaseContrast } = useAccessibilityPreferences();
  const [byBuilding, setByBuilding] = useState(false);
  const [origin, setOrigin] = useState<Origin>();
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState("");
  const list = useRef<FlatList<StudySpot>>(null);

  async function toggleNearby() {
    if (origin) {
      setOrigin(undefined);
      return;
    }
    setLocating(true);
    setError("");
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) {
        setError("Allow location in Settings to sort by distance. You can still browse every spot.");
        return;
      }
      const { coords } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setOrigin({ latitude: coords.latitude, longitude: coords.longitude });
    } catch {
      setError("Couldn’t find your location. Check location services and try again.");
    } finally {
      setLocating(false);
    }
  }

  React.useEffect(() => {
    list.current?.scrollToOffset({ offset: 0, animated: false });
  }, [filters, byBuilding, origin]);

  const ordered = orderSpots(spots, schedules, origin);
  const byId = new Map(groups.map(group => [group.id, group]));
  const seen = new Set<string>();
  const data = byBuilding ? ordered.filter(spot => {
    const id = groupId(spot);
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  }) : ordered;

  const changeQuery = (searchQuery: string) => {
    onChangeFilters({ ...filters, searchQuery });
  };
  const divider = increaseContrast ? COLORS.separatorHighContrast : COLORS.separator;
  return (
    <View style={styles.container}>
      <View style={styles.searchRow}>
        <View style={styles.search}>
          <Ionicons name="search" color={COLORS.textMuted} size={20} />
          <TextInput
            accessibilityLabel="Search spots, buildings or floors"
            placeholder="Search spots or buildings"
            placeholderTextColor={COLORS.textMuted}
            selectionColor={COLORS.brandGlow}
            style={styles.input}
            autoCapitalize="none" autoCorrect={false} returnKeyType="search"
            value={filters.searchQuery} onChangeText={changeQuery}
          />
          {!!filters.searchQuery && (
            <Pressable accessibilityLabel="Clear search" accessibilityRole="button"
              onPress={() => changeQuery("")} style={styles.icon}>
              <Ionicons name="close-circle" size={19} color={COLORS.textSecondary} />
            </Pressable>
          )}
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Filter study spots"
          onPress={() => { Keyboard.dismiss(); onOpenFilters(); }}
          style={({ pressed }) => [styles.icon, styles.toggle, pressed && styles.pressed]}>
          <Ionicons name="options-outline" color={COLORS.textPrimary} size={21} />
        </Pressable>
      </View>
      <FlatList ref={list} data={data} keyExtractor={spot => byBuilding ? groupId(spot) : spot.id}
        keyboardDismissMode="on-drag" keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 16) + 24 }}
        ListHeaderComponent={
          <View style={styles.heading}>
            <FilterStrip filters={filters} onChangeFilters={onChangeFilters}>
              <Pressable accessibilityRole="button" accessibilityState={{ selected: !!origin, busy: locating }}
                disabled={locating} onPress={toggleNearby}
                style={({ pressed }) => [styles.quick, origin && styles.active, pressed && styles.pressed]}>
                {locating ? <ActivityIndicator color={COLORS.brandGlow} size="small" /> :
                  <Ionicons name={origin ? "location" : "location-outline"} size={17} color={origin ? COLORS.brandGlow : COLORS.textPrimary} />}
                <Text style={styles.quickText}>{locating ? "Locating…" : "Nearest first"}</Text>
              </Pressable>
              {filters.hoursFilter === "all" && (
                <Pressable accessibilityRole="button" onPress={() => onChangeFilters({ ...filters, hoursFilter: "open" })}
                  style={({ pressed }) => [styles.quick, pressed && styles.pressed]}>
                  <Ionicons name="time-outline" size={16} color={COLORS.textPrimary} />
                  <Text style={styles.quickText}>Open now</Text>
                </Pressable>
              )}
            </FilterStrip>
            {!!error && <Text accessibilityRole="alert" style={styles.notice}>{error}</Text>}
            <View style={styles.tabs}>
              {["Spots", "Buildings"].map((title, i) => {
                const selected = byBuilding === (i === 1);
                return (
                  <Pressable key={title} accessibilityRole="button" accessibilityState={{ selected }}
                    onPress={() => setByBuilding(i === 1)}
                    style={({ pressed }) => [styles.tab, selected && styles.selected, pressed && styles.pressed]}>
                    <Text style={[styles.tabText, selected && styles.bright]}>{title} · {i ? groups.length : spots.length}</Text>
                  </Pressable>
                );
              })}
            </View>
            {!!spots.length && <Text style={styles.note}>
              {byBuilding && spots.some(spot => spot.isSampleData) ? "Includes sample listings · " : ""}
              {origin ? "Sorted by straight-line distance. Walk times are estimates." : "Open spots first"}
            </Text>}
          </View>
        }
        ListEmptyComponent={<EmptyMatches filters={filters} onChangeFilters={onChangeFilters} />}
        ItemSeparatorComponent={() => <View style={styles.gap} />}
        renderItem={({ item: spot }) => {
          const minutes = origin ? walkMinutes(distanceMetres(origin, spot)) : null;
          if (byBuilding) {
            const group = byId.get(groupId(spot))!;
            const count = group.matches.length;
            const model = getBuildingModelForSpots(group.spots.map(item => item.id));
            return (
              <Pressable accessibilityRole="button" onPress={() => onOpenGroup(group)}
                style={({ pressed }) => [styles.card, styles.building, { borderColor: divider }, pressed && styles.pressed]}>
                {width >= 360 && fontScale <= 1.3 && <SpotArtwork building spot={spot} />}
                <View style={styles.buildingCopy}>
                  <Text style={styles.title}>{spot.spotType === "outdoor" ? spot.name : spot.buildingName}</Text>
                  <Text style={styles.note}>{spot.campusArea}{minutes && ` · ~${minutes} min walk`}</Text>
                  <Text style={styles.highlight}>
                    {count === group.spots.length ? `${count} ${count === 1 ? "spot" : "spots"}` : `${count} of ${group.spots.length} spots match`}
                    {model && " · 3D view"}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" color={COLORS.textMuted} size={18} />
              </Pressable>
            );
          }
          return (
            <View style={[styles.card, { borderColor: divider }]}>
              <SpotPreview spot={spot} schedule={schedules.get(spot.id)} minutes={minutes}
                onOpen={onSelectAndOpenDetails} saves={saves} />
              <View style={[styles.footer, { borderColor: divider }]}>
                <Pressable accessibilityRole="button" accessibilityLabel={`Show ${spot.name} on map`}
                  onPress={() => onShowOnMap(spot.id)} style={({ pressed }) => [styles.action, pressed && styles.pressed]}>
                  <Ionicons name="map-outline" size={16} color={COLORS.textSecondary} />
                  <Text style={styles.quickText}>Map</Text>
                </Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel={`View details for ${spot.name}`}
                  onPress={() => onSelectAndOpenDetails(spot.id)} style={({ pressed }) => [styles.action, pressed && styles.pressed]}>
                  <Text style={styles.highlight}>Details</Text>
                  <Ionicons name="chevron-forward" size={15} color={COLORS.brandGlow} />
                </Pressable>
              </View>
            </View>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignSelf: "center", width: "100%", maxWidth: 680, paddingHorizontal: 14 },
  searchRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10 },
  search: { flex: 1, minHeight: 46, borderRadius: RADII.pill, backgroundColor: COLORS.surfaceGrouped, paddingLeft: 14, flexDirection: "row", alignItems: "center", gap: 8 },
  input: { flex: 1, ...TYPE.callout, color: COLORS.textPrimary, minHeight: 44, paddingVertical: 8, paddingRight: 6 },
  icon: { height: 44, width: 44, justifyContent: "center", alignItems: "center" },
  toggle: { borderRadius: 22, backgroundColor: COLORS.surfaceGrouped },
  heading: { gap: 12, marginBottom: 12 },
  tabs: { flexDirection: "row", padding: 4, borderRadius: RADII.lg, backgroundColor: COLORS.surfaceGrouped },
  tab: { flex: 1, minHeight: 44, paddingVertical: 6, alignItems: "center", justifyContent: "center", borderRadius: RADII.md },
  selected: { backgroundColor: COLORS.surfaceElevated },
  tabText: { ...TYPE.subheadEmphasized, color: COLORS.textMuted, textAlign: "center" },
  bright: { color: COLORS.white },
  quick: { backgroundColor: COLORS.surfaceGrouped, flexDirection: "row", gap: 6, alignItems: "center", paddingHorizontal: 14, minHeight: 44, borderRadius: RADII.pill },
  quickText: { ...TYPE.subheadEmphasized, color: COLORS.textSecondary },
  active: { backgroundColor: COLORS.accentTint },
  pressed: { opacity: 0.65 },
  note: { ...TYPE.footnote, color: COLORS.textMuted },
  notice: { ...TYPE.subhead, color: COLORS.statusAmberText },
  gap: { height: 10 },
  card: { backgroundColor: COLORS.surfaceCard, borderRadius: RADII.lg, paddingHorizontal: 14, borderWidth: 1 },
  building: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 14 },
  buildingCopy: { flex: 1, gap: 4 },
  title: { ...TYPE.headline, color: COLORS.textPrimary },
  highlight: { ...TYPE.subheadEmphasized, color: COLORS.brandGlow },
  footer: { flexDirection: "row", alignItems: "center", borderTopWidth: StyleSheet.hairlineWidth },
  action: { flex: 1, minHeight: 44, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 6 },
});
