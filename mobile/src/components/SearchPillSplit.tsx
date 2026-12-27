import React from "react";
import { Animated, StyleSheet, View } from "react-native";
import { COLORS, RADII, SPACING } from "../theme";

export const SEARCH_PILL_HEIGHT = 44;
const DETACH = 0.71;

// Each cut is a circle tangent to both 22pt caps. Only the arcs between
// the tangencies are visible. As the tangent rotates, the waist closes.
const pinch = [
  // progress, angle from vertical, cut radius, inward travel of the cap
  [0, 0, 16, 0],
  [0.14, 14, 14, 0],
  [0.26, 26, 12, 0],
  [0.38, 38, 10, 0],
  [0.48, 48, 8, 0.5],
  [0.56, 57, 5.5, 1.5],
  [0.62, 66, 3.5, 2.5],
  [0.66, 74, 2.6, 3.5],
  [0.69, 81, 2.25, 4],
  [DETACH, 85, 2.12, 4],
].map(([progress, degrees, cut, inset]) => {
  const angle = degrees * Math.PI / 180;
  const radius = SEARCH_PILL_HEIGHT / 2;
  const outer = radius + cut;
  const x = Math.sin(angle);
  const y = Math.cos(angle);
  return {
    progress,
    translateX: -inset,
    slot: inset + 2 * outer * x,
    neckRight: inset + radius * (1 + x),
    neckWidth: 2 * cut * x,
    neckHeight: 2 * radius * y,
    ringDiameter: 2 * outer,
    ringOffset: outer * (y - 1),
  };
});

export function createSearchSplit(
  height: Animated.Value,
  min: number,
  max: number,
  size: number,
  reduceMotion: boolean,
) {
  const tween = (steps: number[], outputRange: number[]) =>
    height.interpolate({
      inputRange: steps.map(t => min + (max - min) * t),
      outputRange,
      extrapolate: "clamp",
    });
  // Scale the entire silhouette together if Dynamic Type makes the field taller.
  const scale = size / SEARCH_PILL_HEIGHT;
  const slot = size + SPACING.sm;
  const track = (key: keyof (typeof pinch)[number], settle?: [number, number, number]) =>
    tween(
      [...pinch.map(frame => frame.progress), ...(settle ? [0.8, 0.9, 1] : [])],
      [...pinch.map(frame => frame[key] * scale), ...(settle ?? [])],
    );
  const reveal = reduceMotion ? [0.1, 0.22] : [DETACH, 0.86];
  return {
    size,
    slotWidth: reduceMotion ? tween([0, 0.1], [0, slot]) : track("slot", [slot + 1, slot, slot]),
    transform: reduceMotion ? [] : [
      { translateX: track("translateX", [2.5, -0.5, 0]) },
      { scale: tween([DETACH, 0.8, 0.9, 1], [1, 1.055, 0.99, 1]) },
    ],
    filterOpacity: tween(reveal, [0, 1]),
    trailingOpacity: reduceMotion ? 1 : tween([0, 0.14, ...reveal], [1, 0, 0, 1]),
    neck: reduceMotion ? null : {
      capOpacity: tween(reveal, [1, 0]),
      clip: {
        right: track("neckRight"),
        width: track("neckWidth"),
        height: track("neckHeight"),
        opacity: tween([0.7, DETACH], [1, 0]),
      },
      diameter: track("ringDiameter"),
      offset: track("ringOffset"),
    },
  };
}

export function SearchPillSurface({ split, focused }: {
  split: ReturnType<typeof createSearchSplit>;
  focused: boolean;
}) {
  const { size, slotWidth, transform, neck } = split;
  return (
    // Composite the opaque shapes once so overlaps never brighten the glass.
    <View
      pointerEvents="none"
      needsOffscreenAlphaCompositing
      style={[styles.surface, { opacity: focused ? 0.12 : 0.09 }]}
    >
      <View style={styles.shapes}>
        <Animated.View style={[styles.pill, { right: slotWidth }]} />
        {neck && (
          <>
            <Animated.View
              style={[styles.cap, { width: size, transform, opacity: neck.capOpacity }]}
            />
            <Animated.View style={[styles.neck, neck.clip]}>
              {/* The inner edges of two mirrored rings carve the concave arcs. */}
              {(["bottom", "top"] as const).map(edge => (
                <View key={edge} style={styles.half}>
                  <Animated.View
                    style={[styles.ring, {
                      width: neck.diameter,
                      height: neck.diameter,
                      borderWidth: size / 2,
                      [edge]: neck.offset,
                    }]}
                  />
                </View>
              ))}
            </Animated.View>
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Leave room inside the compositing layer for the button's overshoot.
  surface: { ...StyleSheet.absoluteFill, margin: -SPACING.sm },
  shapes: { flex: 1, margin: SPACING.sm, justifyContent: "center" },
  pill: { ...StyleSheet.absoluteFill, backgroundColor: COLORS.white, borderRadius: RADII.pill },
  cap: {
    position: "absolute", right: 0, height: "100%",
    backgroundColor: COLORS.white, borderRadius: RADII.pill,
  },
  neck: { position: "absolute" },
  half: { flex: 1, alignItems: "center", overflow: "hidden" },
  ring: { position: "absolute", borderRadius: RADII.pill, borderColor: COLORS.white },
});
