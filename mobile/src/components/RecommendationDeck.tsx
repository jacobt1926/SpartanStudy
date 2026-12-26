import React, { useLayoutEffect, useRef } from "react";
import { Animated, Modal, PanResponder, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import * as Haptics from "expo-haptics";
import { swipeDecision } from "@/lib/spots/deck";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAccessibilityPreferences } from "../hooks/useAccessibilityPreferences";
import { SpotPreview } from "./SpotPreview";
import type { SaveControls } from "./SaveButton";
import type { ScheduleEvaluation, StudySpot } from "@/lib/spots/types";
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
  const { width, fontScale } = useWindowDimensions();
  const compact = width < 370 || fontScale > 1.2;
  if (deck.navigating) {
    return (
      <View style={[styles.row, fontScale > 1.4 && styles.wrap]}>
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
    <View style={styles.deckControls}>
      <View accessibilityRole="progressbar" accessible
        accessibilityLabel="Study spots"
        accessibilityValue={{ min: 1, max: deck.total, now: deck.index + 1, text: `Spot ${deck.index + 1} of ${deck.total}` }}
        style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: `${100 * (deck.index + 1) / deck.total}%` }]} />
      </View>
      <View style={styles.row}>
      <Pressable accessibilityRole="button" accessibilityLabel="Undo last swipe"
        disabled={!deck.index} onPress={deck.onUndo} style={styles.icon}>
        <Ionicons name="arrow-undo-outline" size={19} color={deck.index ? COLORS.white : COLORS.separatorHighContrast} />
      </Pressable>
      <Animated.View style={[styles.action, { backgroundColor: highlight(false) }]}>
        <Pressable accessibilityRole="button" onPress={() => choose(false)} style={styles.button}>
          {!compact && <Ionicons name="arrow-back" size={16} color={COLORS.statusClosedText} />}
          <Text style={styles.label}>Skip</Text>
        </Pressable>
      </Animated.View>
      {!compact && <Text accessibilityLiveRegion="polite" style={styles.meta}>{deck.index + 1}/{deck.total}</Text>}
      <Animated.View style={[styles.action, { backgroundColor: highlight(true) }]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Let’s go, open walking directions in Maps" onPress={() => choose(true)} style={styles.button}>
          <Text style={styles.label}>Maps</Text>
          {!compact && <Ionicons name="navigate" size={16} color={COLORS.statusOpenText} />}
        </Pressable>
      </Animated.View>
      <Pressable accessibilityRole="button" accessibilityLabel={deck.bookmarked ? "Remove bookmark" : "Bookmark spot"}
        accessibilityState={{ selected: deck.bookmarked }} onPress={deck.onBookmark} style={styles.icon}>
        <Ionicons name={deck.bookmarked ? "bookmark" : "bookmark-outline"} size={21} color={COLORS.brandGlow} />
      </Pressable>
      </View>
    </View>
  );
}

export function Shortlist({ spots, schedules, saves, finished, canRestart, onClose, onOpen, onRestart, onFilters, onUndo }: {
  spots: StudySpot[];
  saves: SaveControls & { temporary: boolean };
  schedules: Map<string, ScheduleEvaluation>;
  finished: boolean;
  canRestart: boolean;
  onClose: () => void;
  onOpen: (id: string) => void;
  onFilters: () => void;
  onRestart: () => void;
  onUndo: () => void;
}) {
  const { reduceMotion } = useAccessibilityPreferences();
  const insets = useSafeAreaInsets();
  const [removed, setRemoved] = React.useState<StudySpot>();
  return (
    <Modal transparent animationType={reduceMotion ? "none" : "fade"} onRequestClose={onClose}>
      <View style={[styles.scrim, { paddingTop: insets.top + 16 }]}>
        <Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={[styles.panel, { paddingBottom: Math.max(16, insets.bottom) }]}>
          <View style={styles.row}>
            <Text accessibilityRole="header" style={styles.title}>
              {finished ? "You’ve seen every match" : "Saved spots"}
            </Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Close saved spots"
              onPress={onClose} style={({ pressed }) => [styles.icon, pressed && styles.pressed]}>
              <Ionicons name="close" size={23} color={COLORS.textSecondary} />
            </Pressable>
          </View>
          <ScrollView bounces={false}>
            {saves.temporary && <Text accessibilityRole="alert" style={styles.warning}>
              Device storage is unavailable. Changes will last for this session only.
            </Text>}
            {removed && (
              <View style={[styles.row, styles.restore]}>
                <Text style={[styles.meta, { flex: 1 }]} accessibilityLiveRegion="polite">
                  Removed {removed.name}
                </Text>
                <Pressable style={styles.icon} accessibilityRole="button"
                  onPress={() => { saves.toggleSaved(removed.id); setRemoved(undefined); }}>
                  <Text style={styles.link}>Undo</Text>
                </Pressable>
              </View>
            )}
            {spots.length > 0 ? (
              <>
                <Text style={styles.meta}>
                  {spots.length} saved · Tap a spot to see it on the map.
                </Text>
                {spots.map(spot => (
                  <View key={spot.id} style={styles.item}>
                    <SpotPreview spot={spot} schedule={schedules.get(spot.id)} onOpen={onOpen}
                      saves={{ savedIds: saves.savedIds, toggleSaved: id => {
                        saves.toggleSaved(id);
                        setRemoved(spot);
                      } }} />
                  </View>
                ))}
              </>
            ) : (
              <View style={styles.empty}>
                <Ionicons name="bookmark-outline" color={COLORS.brandGlow} size={32} />
                <Text style={styles.emptyTitle}>No saved spots yet</Text>
                <Text style={styles.explain}>
                  Tap the bookmark on a spot to keep it here{saves.temporary ? " for this session" : " on this device"}.
                </Text>
              </View>
            )}
            {finished && (
              <View style={styles.endActions}>
                <View style={styles.row}>
                  <Pressable accessibilityRole="button" style={[styles.action, styles.button]} onPress={onUndo}>
                    <Text style={styles.label}>Undo last skip</Text>
                  </Pressable>
                  {canRestart && (
                    <Pressable accessibilityRole="button" style={[styles.action, styles.button]} onPress={onRestart}>
                      <Text style={styles.label}>Browse again</Text>
                    </Pressable>
                  )}
                </View>
                <Pressable accessibilityRole="button" style={[styles.button, styles.maps]} onPress={onFilters}>
                  <Text style={styles.link}>Adjust filters</Text>
                </Pressable>
              </View>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  deckControls: { gap: 10 },
  progressTrack: { height: 3, backgroundColor: COLORS.surfaceControlPressed, borderRadius: 2, overflow: "hidden" },
  progressFill: { height: 3, borderRadius: 2, backgroundColor: COLORS.brandGlow },
  wrap: { flexWrap: "wrap" },
  row: { flexDirection: "row", gap: 6, alignItems: "center" },
  maps: { backgroundColor: COLORS.accentTint, paddingHorizontal: 16, borderRadius: RADII.pill },
  icon: { minHeight: 44, minWidth: 44, flexDirection: "row", gap: 2, alignItems: "center", justifyContent: "center" },
  button: { minHeight: 44, flexDirection: "row", gap: 4, alignItems: "center", justifyContent: "center" },
  action: { flex: 1, borderRadius: RADII.pill, backgroundColor: COLORS.surfaceControl },
  label: { ...TYPE.footnoteEmphasized, color: COLORS.textPrimary, flexShrink: 1, textAlign: "center" },
  meta: { fontSize: 13, color: COLORS.textSecondary, fontVariant: ["tabular-nums"] },
  scrim: { flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "flex-end", alignItems: "center" },
  panel: { width: "100%", maxWidth: 580, maxHeight: "90%", padding: 18, borderTopLeftRadius: RADII.sheet, borderTopRightRadius: RADII.sheet, gap: 12, backgroundColor: COLORS.surfaceGrouped },
  title: { ...TYPE.title2, color: COLORS.white, flex: 1 },
  item: { borderBottomWidth: StyleSheet.hairlineWidth, borderColor: COLORS.separator },
  link: { ...TYPE.subheadEmphasized, color: COLORS.brandGlow },
  empty: { alignItems: "center", gap: 8, paddingVertical: 24, paddingHorizontal: 12 },
  emptyTitle: { ...TYPE.headline, color: COLORS.textPrimary },
  explain: { ...TYPE.subhead, textAlign: "center", color: COLORS.textSecondary },
  endActions: { gap: 10, paddingTop: 16 },
  restore: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 12, backgroundColor: COLORS.surfaceControl, marginBottom: 12 },
  warning: { ...TYPE.subhead, color: COLORS.statusAmberText, marginBottom: 12 },
  pressed: { opacity: 0.65 },
});
