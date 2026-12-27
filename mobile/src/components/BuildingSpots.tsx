import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  FlatList,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type ListViewToken,
} from "react-native";
import * as Haptics from "expo-haptics";
import { buildingFloors, floorName, type SpotGroup } from "@/lib/spots/buildings";
import type { ScheduleEvaluation, StudySpot } from "@/lib/spots/types";
import { COLORS, RADII, SPACING, TYPE } from "../theme";
import { SpotArtwork } from "./SpotPreview";

type Props = {
  group: SpotGroup;
  schedules: Map<string, ScheduleEvaluation>;
  onOpen: (id: string) => void;
  increaseContrast: boolean;
  selectedFloor?: string | null;
  onSelectFloor?: (floor: string | null) => void;
  showAll?: boolean;
  onShowAllChange?: (showAll: boolean) => void;
  activeSpotId?: string | null;
  onActiveSpotChange?: (spotId: string) => void;
  hideFloorSwitcher?: boolean;
  horizontalPadding?: number;
  onScrollOffsetChange?: (offsetY: number) => void;
};

export function openStatusLabel(schedule?: ScheduleEvaluation): {
  label: string;
  color: string;
} {
  if (schedule?.status === "open") {
    return { label: "Open", color: COLORS.statusOpenText };
  }
  if (schedule?.status === "closed") {
    return { label: "Closed", color: COLORS.statusClosedText };
  }
  return { label: "Hours unknown", color: COLORS.textMuted };
}

export function SpotResultCard({
  spot,
  schedule,
  onOpen,
  increaseContrast,
  compact = false,
}: {
  spot: StudySpot;
  schedule?: ScheduleEvaluation;
  onOpen: (id: string) => void;
  increaseContrast: boolean;
  compact?: boolean;
}) {
  const status = openStatusLabel(schedule);
  const description = spot.description?.trim();
  const imageSize = compact ? 64 : 76;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${spot.name}. ${status.label}${
        description ? `. ${description}` : ""
      }`}
      accessibilityHint="Opens details for this study spot"
      onPress={() => onOpen(spot.id)}
      style={({ pressed }) => [
        styles.card,
        compact && styles.cardCompact,
        increaseContrast && styles.cardHighContrast,
        pressed && styles.cardPressed,
      ]}
    >
      <View
        style={[
          styles.mediaCol,
          compact && styles.mediaColCompact,
          { width: imageSize },
        ]}
      >
        <SpotArtwork spot={spot} size={imageSize} />
        <Text style={[styles.statusText, { color: status.color }]}>
          {status.label}
        </Text>
      </View>
      <View style={styles.textCol}>
        <Text style={styles.name} numberOfLines={2}>
          {spot.name}
        </Text>
        {description ? (
          <Text style={styles.description} numberOfLines={3}>
            {description}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

export function BuildingFloorSwitcher({
  group,
  selectedFloor,
  onSelectFloor,
  showAll = false,
  onShowAllChange,
  compact = false,
}: {
  group: SpotGroup;
  selectedFloor?: string | null;
  onSelectFloor?: (floor: string | null) => void;
  showAll?: boolean;
  onShowAllChange?: (showAll: boolean) => void;
  compact?: boolean;
}) {
  const spots = showAll ? group.spots : group.matches;
  const floors = buildingFloors(spots);
  const hasFilterToggle =
    group.matches.length < group.spots.length && Boolean(onShowAllChange);
  if (floors.length <= 1 && !hasFilterToggle) return null;
  const selected =
    selectedFloor && floors.includes(selectedFloor) ? selectedFloor : null;

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.switcherRow}
    >
      {hasFilterToggle && (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: showAll }}
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            onShowAllChange?.(!showAll);
            onSelectFloor?.(null);
          }}
          style={[
            styles.floor,
            compact && styles.floorCompact,
            styles.filterTogglePill,
            showAll && { backgroundColor: COLORS.accentTint, borderColor: COLORS.accent },
          ]}
        >
          <Text style={[styles.floorText, { color: COLORS.brandGlow }]}>
            {showAll ? "Matching only" : `All ${group.spots.length}`}
          </Text>
        </Pressable>
      )}
      {floors.length > 1 &&
        [null, ...floors].map((label) => (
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
              compact && styles.floorCompact,
              label === selected && { backgroundColor: COLORS.brandGlow },
            ]}
          >
            <Text
              style={[
                styles.floorText,
                {
                  color: label === selected ? COLORS.brandInkOnAccent : COLORS.white,
                },
              ]}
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
  activeSpotId,
  onActiveSpotChange,
  hideFloorSwitcher = false,
  horizontalPadding = SPACING.xl,
  onScrollOffsetChange,
}: Props) {
  const { height: screenHeight, fontScale } = useWindowDimensions();
  const compact = screenHeight < 700 || fontScale >= 1.3;
  const [localFloor, setLocalFloor] = useState<string | null>(null);
  const [localShowAll, setLocalShowAll] = useState(false);
  const listRef = useRef<FlatList<StudySpot> | null>(null);
  const floor = selectedFloor !== undefined ? selectedFloor : localFloor;
  const setFloor = onSelectFloor ?? setLocalFloor;
  const showAll =
    controlledShowAll !== undefined ? controlledShowAll : localShowAll;
  const setShowAll = onShowAllChange ?? setLocalShowAll;
  const spots = showAll ? group.spots : group.matches;
  const floors = buildingFloors(spots);
  const selected = floor && floors.includes(floor) ? floor : null;

  const visibleSpots = useMemo(
    () => spots.filter((spot) => !selected || floorName(spot) === selected),
    [spots, selected],
  );
  const visibleSpotsKey = visibleSpots.map((spot) => spot.id).join("|");
  const prevVisibleKeyRef = useRef(visibleSpotsKey);
  const activeSpotIdRef = useRef(activeSpotId);
  const onActiveSpotChangeRef = useRef(onActiveSpotChange);
  const onScrollOffsetChangeRef = useRef(onScrollOffsetChange);

  activeSpotIdRef.current = activeSpotId;
  onActiveSpotChangeRef.current = onActiveSpotChange;
  onScrollOffsetChangeRef.current = onScrollOffsetChange;

  useEffect(() => {
    const listChanged = prevVisibleKeyRef.current !== visibleSpotsKey;
    prevVisibleKeyRef.current = visibleSpotsKey;
    if (!listChanged) return;

    listRef.current?.scrollToOffset({ offset: 0, animated: false });
    onScrollOffsetChangeRef.current?.(0);
    const nextSpot =
      (activeSpotIdRef.current
        ? visibleSpots.find((spot) => spot.id === activeSpotIdRef.current)
        : undefined) ?? visibleSpots[0];
    if (nextSpot) {
      onActiveSpotChangeRef.current?.(nextSpot.id);
    }
  }, [visibleSpotsKey, visibleSpots]);

  const handleScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      onScrollOffsetChangeRef.current?.(event.nativeEvent.contentOffset.y);
    },
    [],
  );

  const onViewableItemsChanged = useRef(
    ({ viewableItems }: { viewableItems: ListViewToken[] }) => {
      const focused = viewableItems.find((item) => item.isViewable && item.item);
      const spot = focused?.item as StudySpot | undefined;
      if (spot && spot.id !== activeSpotIdRef.current) {
        onActiveSpotChangeRef.current?.(spot.id);
      }
    },
  ).current;

  const viewabilityConfig = useRef({
    itemVisiblePercentThreshold: 60,
    minimumViewTime: 80,
  }).current;

  return (
    <View style={styles.root}>
      {!hideFloorSwitcher && (
        <View style={{ paddingHorizontal: horizontalPadding }}>
          <BuildingFloorSwitcher
            group={group}
            selectedFloor={selected}
            onSelectFloor={setFloor}
            showAll={showAll}
            onShowAllChange={setShowAll}
            compact={compact}
          />
        </View>
      )}

      <FlatList
        ref={listRef}
        style={styles.list}
        data={visibleSpots}
        keyExtractor={(spot) => spot.id}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={handleScroll}
        onScrollBeginDrag={handleScroll}
        onScrollEndDrag={handleScroll}
        onMomentumScrollEnd={handleScroll}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={viewabilityConfig}
        contentContainerStyle={[
          styles.listContent,
          { paddingHorizontal: horizontalPadding },
        ]}
        renderItem={({ item: spot }) => (
          <SpotResultCard
            spot={spot}
            schedule={schedules.get(spot.id)}
            onOpen={onOpen}
            increaseContrast={increaseContrast}
            compact={compact}
          />
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    gap: 8,
  },
  switcherRow: {
    gap: 8,
  },
  floor: {
    minHeight: 40,
    justifyContent: "center",
    paddingHorizontal: 14,
    borderRadius: 20,
    backgroundColor: COLORS.surfaceControl,
  },
  floorCompact: {
    minHeight: 36,
    paddingHorizontal: 12,
  },
  filterTogglePill: {
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.borderGlass,
  },
  floorText: {
    ...TYPE.footnoteEmphasized,
  },
  list: {
    flex: 1,
  },
  listContent: {
    gap: 10,
    paddingBottom: 8,
  },
  card: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: SPACING.md,
    padding: SPACING.md,
    backgroundColor: COLORS.surfaceCard,
    borderRadius: RADII.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.separator,
  },
  cardCompact: {
    gap: 10,
    padding: 10,
  },
  cardHighContrast: {
    borderWidth: 1,
    borderColor: COLORS.separatorHighContrast,
  },
  cardPressed: {
    backgroundColor: COLORS.surfaceControlPressed,
  },
  mediaCol: {
    alignItems: "center",
    gap: 6,
    flexShrink: 0,
  },
  mediaColCompact: {
    gap: 5,
  },
  textCol: {
    flex: 1,
    gap: SPACING.xs,
  },
  name: {
    ...TYPE.headline,
    color: COLORS.textPrimary,
  },
  description: {
    ...TYPE.footnote,
    lineHeight: 17,
    color: COLORS.textSecondary,
  },
  statusText: {
    ...TYPE.footnoteEmphasized,
    textAlign: "center",
  },
});
