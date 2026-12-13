import React from "react";
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { BlurView } from "expo-blur";
import * as Haptics from "expo-haptics";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { COLORS, RADII } from "../theme";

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

function GlassPill({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: object;
}) {
  if (Platform.OS === "ios") {
    return (
      <BlurView intensity={65} tint="dark" style={[styles.glassFallback, style]}>
        {children}
      </BlurView>
    );
  }
  return <View style={[styles.glassFallback, style]}>{children}</View>;
}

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
  const insets = useSafeAreaInsets();
  const isOverlay = viewMode === "map";

  const handleModePress = (mode: DiscoveryViewMode) => {
    if (mode === viewMode) return;
    Haptics.selectionAsync().catch(() => {});
    onViewModeChange(mode);
  };

  const countLabel =
    resultCount === totalCount ? `${totalCount}` : `${resultCount}/${totalCount}`;

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.container,
        isOverlay ? styles.overlayContainer : styles.solidContainer,
        { paddingTop: Math.max(insets.top, 12) + 6 },
      ]}
    >
      <View style={styles.topRow} pointerEvents="box-none">
        <GlassPill style={styles.brandPill}>
          <Text style={styles.brandTitle}>SpartanStudy</Text>
          <Text style={styles.brandCount}>{countLabel}</Text>
        </GlassPill>

        <GlassPill style={styles.segmentedWrap}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: viewMode === "map" }}
            accessibilityLabel="Map view"
            onPress={() => handleModePress("map")}
            style={[
              styles.segmentBtn,
              viewMode === "map" && styles.segmentBtnActive,
            ]}
          >
            <Text
              style={[
                styles.segmentText,
                viewMode === "map" && styles.segmentTextActive,
              ]}
            >
              Map
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: viewMode === "list" }}
            accessibilityLabel="List view"
            onPress={() => handleModePress("list")}
            style={[
              styles.segmentBtn,
              viewMode === "list" && styles.segmentBtnActive,
            ]}
          >
            <Text
              style={[
                styles.segmentText,
                viewMode === "list" && styles.segmentTextActive,
              ]}
            >
              List
            </Text>
          </Pressable>
        </GlassPill>
      </View>

      <View style={styles.controlsRow} pointerEvents="box-none">
        <GlassPill style={styles.searchBox}>
          <Ionicons
            name="search"
            size={16}
            color={COLORS.textMuted}
            style={styles.searchIcon}
          />
          <TextInput
            value={searchQuery}
            onChangeText={onSearchChange}
            placeholder="Search spots, buildings, areas"
            placeholderTextColor={COLORS.textMuted}
            style={styles.searchInput}
            returnKeyType="search"
            clearButtonMode="never"
            autoCorrect={false}
            accessibilityLabel="Search study spots by name, building, or area"
          />
          {searchQuery.length > 0 && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Clear search"
              hitSlop={10}
              onPress={() => onSearchChange("")}
              style={styles.clearBtn}
            >
              <Ionicons name="close-circle" size={18} color={COLORS.textMuted} />
            </Pressable>
          )}
        </GlassPill>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            activeFilterCount > 0
              ? `Filters, ${activeFilterCount} active`
              : "Filters"
          }
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
            onOpenFilters();
          }}
        >
          <GlassPill
            style={[
              styles.filterBtn,
              activeFilterCount > 0 && styles.filterBtnActive,
            ]}
          >
            <Ionicons
              name="options-outline"
              size={18}
              color={activeFilterCount > 0 ? COLORS.accent : COLORS.textPrimary}
            />
            <Text
              style={[
                styles.filterText,
                activeFilterCount > 0 && styles.filterTextActive,
              ]}
            >
              Filters
            </Text>
            {activeFilterCount > 0 && (
              <View style={styles.filterCountBadge}>
                <Text style={styles.filterCountText}>{activeFilterCount}</Text>
              </View>
            )}
          </GlassPill>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 14,
    paddingBottom: 10,
    gap: 8,
    zIndex: 20,
  },
  overlayContainer: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
  },
  solidContainer: {
    backgroundColor: "rgba(14, 14, 16, 0.94)",
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.borderSubtle,
  },
  glassFallback: {
    backgroundColor: COLORS.glassPill,
    borderWidth: 1,
    borderColor: COLORS.borderGlass,
    overflow: "hidden",
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  brandPill: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 7,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: RADII.pill,
  },
  brandTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: COLORS.white,
    letterSpacing: -0.3,
  },
  brandCount: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.accent,
  },
  segmentedWrap: {
    flexDirection: "row",
    padding: 3,
    borderRadius: RADII.pill,
    gap: 2,
  },
  segmentBtn: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: RADII.pill,
  },
  segmentBtnActive: {
    backgroundColor: "rgba(255, 255, 255, 0.18)",
  },
  segmentText: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.textMuted,
  },
  segmentTextActive: {
    color: COLORS.white,
  },
  controlsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  searchBox: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    borderRadius: RADII.pill,
    paddingHorizontal: 12,
    height: 42,
  },
  searchIcon: {
    marginRight: 7,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: COLORS.textPrimary,
    paddingVertical: 6,
  },
  clearBtn: {
    paddingLeft: 6,
  },
  filterBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 42,
    paddingHorizontal: 13,
    borderRadius: RADII.pill,
  },
  filterBtnActive: {
    borderColor: COLORS.accent,
  },
  filterText: {
    fontSize: 14,
    fontWeight: "600",
    color: COLORS.textPrimary,
  },
  filterTextActive: {
    color: COLORS.accent,
  },
  filterCountBadge: {
    backgroundColor: COLORS.accent,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 5,
  },
  filterCountText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#04160A",
  },
});
