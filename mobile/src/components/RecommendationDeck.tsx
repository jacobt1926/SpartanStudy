import React, { useLayoutEffect, useRef } from "react";
import { Animated, Modal, PanResponder, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { swipeDecision } from "@/lib/spots/deck";
import type { StudySpot } from "@/lib/spots/types";
import { COLORS, RADII, TYPE } from "../theme";

export type DeckControls = {
  index: number;
  total: number;
  saved: number;
  onChoose: (save: boolean) => void;
  onUndo: () => void;
  onReview: () => void;
};

export function useCardSwipe(id: string | null, width: number, reduceMotion: boolean, deck?: DeckControls) {
  const x = useRef(new Animated.Value(0)).current;
  const committing = useRef(false);
  useLayoutEffect(() => {
    committing.current = false;
    x.setValue(0);
    return () => x.stopAnimation();
  }, [id, width, x]);

  function choose(save: boolean) {
    if (!deck || committing.current) return;
    committing.current = true;
    Haptics.selectionAsync().catch(() => {});
    if (reduceMotion) {
      deck.onChoose(save);
      return;
    }
    Animated.timing(x, {
      toValue: (save ? 1 : -1) * (width + 48),
      duration: 180,
      useNativeDriver: false,
    }).start(({ finished }) => {
      if (finished) deck.onChoose(save);
    });
  }

  function reset() {
    if (reduceMotion) x.setValue(0);
    else Animated.spring(x, { toValue: 0, overshootClamping: true, useNativeDriver: false }).start();
  }

  const responder = PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_, { dx, dy }) =>
      !!deck && !committing.current && Math.abs(dx) > 9 && Math.abs(dx) > Math.abs(dy) * 1.3,
    onPanResponderGrant: () => x.stopAnimation(),
    onPanResponderMove: (_, { dx }) => x.setValue(dx),
    onPanResponderRelease: (_, { dx, vx }) => {
      const decision = swipeDecision(dx, vx, width);
      if (decision) choose(decision === "save");
      else reset();
    },
    onPanResponderTerminate: reset,
    onPanResponderTerminationRequest: () => false,
  });

  const rotate = x.interpolate({
    inputRange: [-width, 0, width],
    outputRange: ["-9deg", "0deg", "9deg"],
    extrapolate: "clamp",
  });
  return { handlers: deck ? responder.panHandlers : {}, x, rotate, choose };
}

export function DeckActions({ deck, choose, x }: {
  deck: DeckControls;
  choose: (save: boolean) => void;
  x: Animated.Value;
}) {
  const highlight = (save: boolean) => x.interpolate({
    inputRange: save ? [0, 80] : [-80, 0],
    outputRange: save ? [COLORS.accentTint, COLORS.accentStrong] : ["#963234", COLORS.redTint],
    extrapolate: "clamp",
  });
  return (
    <View style={styles.row}>
      <Pressable accessibilityRole="button" accessibilityLabel="Undo last swipe"
        disabled={!deck.index} onPress={deck.onUndo} style={styles.icon}>
        <Ionicons name="arrow-undo-outline" size={19} color={deck.index ? COLORS.white : COLORS.separatorHighContrast} />
      </Pressable>
      <Animated.View style={[styles.action, { backgroundColor: highlight(false) }]}>
        <Pressable accessibilityRole="button" onPress={() => choose(false)} style={styles.button}>
          <Ionicons name="arrow-back" size={16} color={COLORS.statusClosedText} />
          <Text style={styles.label}>Skip</Text>
        </Pressable>
      </Animated.View>
      <Text accessibilityLiveRegion="polite" style={styles.meta}>{deck.index + 1}/{deck.total}</Text>
      <Animated.View style={[styles.action, { backgroundColor: highlight(true) }]}>
        <Pressable accessibilityRole="button" onPress={() => choose(true)} style={styles.button}>
          <Text style={styles.label}>Save</Text>
          <Ionicons name="arrow-forward" size={16} color={COLORS.statusOpenText} />
        </Pressable>
      </Animated.View>
      <Pressable accessibilityRole="button" accessibilityLabel={`Review ${deck.saved} saved spots`}
        onPress={deck.onReview} style={styles.icon}>
        <Ionicons name={deck.saved ? "bookmark" : "bookmark-outline"} size={18} color={COLORS.brandGlow} />
        <Text style={styles.meta}>{deck.saved}</Text>
      </Pressable>
    </View>
  );
}

export function Shortlist({ spots, finished, onClose, onOpen, onRemove, onRestart, onUndo }: {
  spots: StudySpot[];
  finished: boolean;
  onClose: () => void;
  onOpen: (id: string) => void;
  onRemove: (id: string) => void;
  onRestart: () => void;
  onUndo: () => void;
}) {
  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.scrim}>
        <View style={styles.panel}>
          <Text style={styles.title}>{finished ? "All spots reviewed" : "Your shortlist"}</Text>
          <Text style={styles.meta}>{spots.length ? "Saved this session · Tap a spot to open it on the map." : "Swipe right to save a spot here."}</Text>
          <ScrollView>
            {spots.map(spot => (
              <View key={spot.id} style={[styles.row, styles.item]}>
                <Pressable accessibilityRole="button" onPress={() => onOpen(spot.id)} style={{ flex: 1 }}>
                <Text style={styles.label}>{spot.name}</Text>
                <Text style={styles.meta}>{spot.buildingName} · {spot.floorLabel}</Text>
                </Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${spot.name} from shortlist`}
                  style={styles.icon} onPress={() => onRemove(spot.id)}>
                  <Ionicons name="bookmark" size={20} color={COLORS.brandGlow} />
                </Pressable>
              </View>
            ))}
          </ScrollView>
          {finished && <View style={styles.row}>
            <Pressable accessibilityRole="button" style={[styles.action, styles.button]} onPress={onUndo}>
              <Text style={styles.label}>Undo last</Text>
            </Pressable>
            <Pressable accessibilityRole="button" style={[styles.action, styles.button]} onPress={onRestart}>
              <Text style={styles.label}>Start over</Text>
            </Pressable>
          </View>}
          <Pressable accessibilityRole="button" style={styles.button} onPress={onClose}>
            <Text style={styles.label}>{finished ? "Back to map" : "Done"}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 6, alignItems: "center" },
  icon: { minHeight: 44, minWidth: 40, flexDirection: "row", gap: 2, alignItems: "center", justifyContent: "center" },
  button: { minHeight: 44, flexDirection: "row", gap: 4, alignItems: "center", justifyContent: "center" },
  action: { flex: 1, borderRadius: RADII.pill, backgroundColor: COLORS.surfaceControl },
  label: { ...TYPE.footnoteEmphasized, color: COLORS.textPrimary },
  meta: { fontSize: 13, color: COLORS.textSecondary, fontVariant: ["tabular-nums"] },
  scrim: { flex: 1, backgroundColor: "rgba(0,0,0,0.55)", justifyContent: "center", alignItems: "center", padding: 20 },
  panel: { width: "100%", maxWidth: 440, maxHeight: "80%", padding: 20, borderRadius: RADII.sheet, gap: 12, backgroundColor: COLORS.surfaceGrouped },
  title: { ...TYPE.title2, color: COLORS.white },
  item: { paddingVertical: 14, gap: 4, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: COLORS.separator },
});
