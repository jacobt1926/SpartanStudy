import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { DEFAULT_FILTERS } from "@/lib/spots/constants";
import { getActiveFilterChips } from "@/lib/spots/filterOptions";
import type { SpotFilters } from "@/lib/spots/types";
import { COLORS, RADII, TYPE } from "../theme";

export type FilterControls = {
  filters: SpotFilters;
  onChangeFilters: (next: SpotFilters) => void;
};

export function FilterStrip({ filters, onChangeFilters, children }: React.PropsWithChildren<FilterControls>) {
  const chips = getActiveFilterChips(filters);
  if (!chips.length && !children) return null;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled" contentContainerStyle={styles.strip}>
      {children}
      {chips.map(chip => (
        <Pressable key={chip.id} accessibilityRole="button"
          accessibilityLabel={`Remove ${chip.category} filter, ${chip.label}`}
          onPress={() => onChangeFilters(chip.toggle(filters))}
          style={({ pressed }) => [styles.chip, pressed && styles.pressed]}>
          <Text style={styles.label}>{chip.label}</Text>
          <Ionicons name="close" size={15} color={COLORS.brandGlow} />
        </Pressable>
      ))}
    </ScrollView>
  );
}

export function EmptyMatches({ filters, onChangeFilters }: FilterControls) {
  const query = filters.searchQuery.trim();
  const active = getActiveFilterChips(filters).length > 0;
  return (
    <View style={styles.empty}>
      <Text style={styles.title} accessibilityLiveRegion="polite">No matching spots</Text>
      <Text style={styles.message}>
        {query ? "Try a building name, floor or area." : "Remove a filter to see more places to study."}
      </Text>
      <View style={styles.actions}>
        {!!query && <Pressable accessibilityRole="button"
          onPress={() => onChangeFilters({ ...filters, searchQuery: "" })}
          style={({ pressed }) => [styles.chip, pressed && styles.pressed]}>
          <Text style={styles.label}>Clear search</Text>
        </Pressable>}
        {active && <Pressable accessibilityRole="button"
          onPress={() => onChangeFilters({ ...DEFAULT_FILTERS, searchQuery: filters.searchQuery })}
          style={({ pressed }) => [styles.chip, pressed && styles.pressed]}>
          <Text style={styles.label}>Reset filters</Text>
        </Pressable>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  strip: { gap: 8, alignItems: "center" },
  chip: { backgroundColor: COLORS.accentTint, flexDirection: "row", gap: 6, alignItems: "center", paddingHorizontal: 14, minHeight: 44, borderRadius: RADII.pill },
  pressed: { opacity: 0.65 },
  label: { ...TYPE.footnoteEmphasized, color: COLORS.statusOpenText },
  empty: { paddingVertical: 18, gap: 8, alignItems: "center" },
  actions: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 8, marginTop: 6 },
  title: { ...TYPE.headline, color: COLORS.textPrimary },
  message: { ...TYPE.subhead, color: COLORS.textSecondary, textAlign: "center" },
});
