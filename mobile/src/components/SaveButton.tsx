import React from "react";
import { Pressable, StyleSheet } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import * as Haptics from "expo-haptics";
import type { StudySpot } from "@/lib/spots/types";
import { COLORS } from "../theme";

export type SaveControls = {
  savedIds: string[];
  toggleSaved: (id: string) => void;
};

export function SaveButton({ spot, saves }: { spot: StudySpot; saves: SaveControls }) {
  const saved = saves.savedIds.includes(spot.id);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={saved ? `Remove ${spot.name} from saved spots` : `Save ${spot.name}`}
      accessibilityState={{ selected: saved }}
      onPress={() => {
        Haptics.selectionAsync().catch(() => {});
        saves.toggleSaved(spot.id);
      }}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <Ionicons name={saved ? "bookmark" : "bookmark-outline"} size={21}
        color={saved ? COLORS.brandGlow : COLORS.textSecondary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  pressed: { backgroundColor: COLORS.surfaceControlPressed },
});
