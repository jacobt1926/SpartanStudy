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
  bookmarked: boolean;
  navigating: boolean;
  onBookmark: () => void;
  onChoose: (go: boolean) => void;
  onUndo: () => void;
};

export function useCardSwipe(id: string | null, width: number, reduceMotion: boolean, deck?: DeckControls) {
  const x = useRef(new Animated.Value(0)).current;
  const committing = useRef(false);
  useLayoutEffect(() => {
    committing.current = false;
    x.setValue(0);
    return () => x.stopAnimation();
  }, [id, width, x]);

  function choose(go: boolean) {
    if (!deck || committing.current) return;
    committing.current = true;
    Haptics.selectionAsync().catch(() => {});
    if (reduceMotion || go) {
      x.setValue(0);
      deck.onChoose(go);
      return;
    }
    Animated.timing(x, {
      toValue: -(width + 48),
      duration: 180,
      useNativeDriver: false,
    }).start(({ finished }) => {
      if (finished) deck.onChoose(go);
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
      if (decision) choose(decision === "go");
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
  choose: (go: boolean) => void;
  x: Animated.Value;
}) {
  if (deck.navigating) {
    return (
      <View style={styles.row}>
        <Pressable accessibilityRole="button" onPress={() => deck.onChoose(false)} style={[styles.action, styles.button]}>
          <Text style={styles.label}>Find another spot</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Reopen walking directions in Maps"
          onPress={() => deck.onChoose(true)} style={[styles.button, styles.maps]}>
          <Ionicons name="navigate" size={16} color={COLORS.statusOpenText} />
          <Text style={styles.label}>Maps</Text>
        </Pressable>
      </View>
    );
  }
  const highlight = (go: boolean) => x.interpolate({
    inputRange: go ? [0, 80] : [-80, 0],
    outputRange: go ? [COLORS.accentTint, COLORS.accentStrong] : ["#963234", COLORS.redTint],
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
        <Pressable accessibilityRole="button" accessibilityLabel="Let’s go, open walking directions in Maps" onPress={() => choose(true)} style={styles.button}>
          <Text style={styles.label}>Let’s go</Text>
          <Ionicons name="navigate" size={16} color={COLORS.statusOpenText} />
        </Pressable>
      </Animated.View>
      <Pressable accessibilityRole="button" accessibilityLabel={deck.bookmarked ? "Remove bookmark" : "Bookmark spot"}
        accessibilityState={{ selected: deck.bookmarked }} onPress={deck.onBookmark} style={styles.icon}>
        <Ionicons name={deck.bookmarked ? "bookmark" : "bookmark-outline"} size={21} color={COLORS.brandGlow} />
      </Pressable>
    </View>
  );
}

export function Shortlist({ spots, finished, onClose, onOpen, onRemove, onRestart, onFilters, onUndo }: {
  spots: StudySpot[];
  finished: boolean;
  onClose: () => void;
  onOpen: (id: string) => void;
  onRemove: (id: string) => void;
  onFilters: () => void;
  onRestart: () => void;
  onUndo: () => void;
}) {
  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.scrim}>
        <View style={styles.panel}>
          <Text style={styles.title}>{finished ? "You’ve seen every match" : "Your shortlist"}</Text>
          <Text style={styles.meta}>{finished && !spots.length ? "Browse again or change your filters to see other spots." : spots.length ? "Saved this session · Tap a spot to open it on the map." : "Tap the bookmark on a card to save it for this session."}</Text>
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
              <Text style={styles.label}>Browse again</Text>
            </Pressable>
          </View>}
          {finished && <Pressable accessibilityRole="button" style={[styles.button, styles.maps]} onPress={onFilters}>
            <Text style={styles.label}>Adjust filters</Text>
          </Pressable>}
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
  maps: { backgroundColor: COLORS.accentTint, paddingHorizontal: 16, borderRadius: RADII.pill },
  icon: { minHeight: 44, minWidth: 44, flexDirection: "row", gap: 2, alignItems: "center", justifyContent: "center" },
  button: { minHeight: 44, flexDirection: "row", gap: 4, alignItems: "center", justifyContent: "center" },
  action: { flex: 1, borderRadius: RADII.pill, backgroundColor: COLORS.surfaceControl },
  label: { ...TYPE.footnoteEmphasized, color: COLORS.textPrimary },
  meta: { fontSize: 13, color: COLORS.textSecondary, fontVariant: ["tabular-nums"] },
  scrim: { flex: 1, backgroundColor: "rgba(0,0,0,0.55)", justifyContent: "center", alignItems: "center", padding: 20 },
  panel: { width: "100%", maxWidth: 440, maxHeight: "80%", padding: 20, borderRadius: RADII.sheet, gap: 12, backgroundColor: COLORS.surfaceGrouped },
  title: { ...TYPE.title2, color: COLORS.white },
  item: { paddingVertical: 14, gap: 4, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: COLORS.separator },
});
