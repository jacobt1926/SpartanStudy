import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Animated,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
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
  ObservationEvent,
  ScheduleEvaluation,
  StudySpot,
} from "@/lib/spots/types";
import { COLORS, RADII } from "../theme";
import {
  ConditionNotice,
  ScheduleBadge,
  SpotAttributeChips,
} from "./SpotBadges";
import { SpotDetailsContent } from "./SpotDetailsContent";

type SpotBottomSheetProps = {
  spot: StudySpot;
  condition: CurrentConditionSummary;
  schedule: ScheduleEvaluation;
  onAddObservation: (event: ObservationEvent) => void;
  onClose: () => void;
};

export function SpotBottomSheet({
  spot,
  condition,
  schedule,
  onAddObservation,
  onClose,
}: SpotBottomSheetProps) {
  const { height: screenHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [isExpanded, setIsExpanded] = useState(false);

  const sheetHeight = Math.round(screenHeight * 0.88);
  const peekVisibleHeight = 228 + Math.max(insets.bottom, 12);
  const peekY = Math.max(0, sheetHeight - peekVisibleHeight);
  const dismissY = sheetHeight + 48;

  const translateY = useRef(new Animated.Value(dismissY)).current;
  const currentOffsetRef = useRef(peekY);
  const dragStartYRef = useRef(peekY);
  const isExpandedRef = useRef(isExpanded);
  const peekYRef = useRef(peekY);
  const dismissYRef = useRef(dismissY);
  const onCloseRef = useRef(onClose);

  isExpandedRef.current = isExpanded;
  peekYRef.current = peekY;
  dismissYRef.current = dismissY;
  onCloseRef.current = onClose;

  useEffect(() => {
    const id = translateY.addListener(({ value }) => {
      currentOffsetRef.current = value;
    });
    return () => translateY.removeListener(id);
  }, [translateY]);

  const animateTo = useCallback(
    (targetY: number, onDone?: () => void) => {
      Animated.spring(translateY, {
        toValue: targetY,
        useNativeDriver: true,
        damping: 26,
        stiffness: 260,
        mass: 0.9,
      }).start(({ finished }) => {
        if (finished && onDone) {
          onDone();
        }
      });
    },
    [translateY],
  );

  // Slide into peek height whenever a spot sheet mounts.
  useEffect(() => {
    translateY.setValue(dismissY);
    animateTo(peekY);
  }, [spot.id, peekY, dismissY, animateTo, translateY]);

  const expand = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setIsExpanded(true);
    animateTo(0);
  }, [animateTo]);

  const collapseToPeek = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setIsExpanded(false);
    animateTo(peekYRef.current);
  }, [animateTo]);

  const dismiss = useCallback(() => {
    Haptics.selectionAsync().catch(() => {});
    Animated.timing(translateY, {
      toValue: dismissYRef.current,
      duration: 210,
      useNativeDriver: true,
    }).start(() => {
      onCloseRef.current();
    });
  }, [translateY]);

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, gesture) =>
        Math.abs(gesture.dy) > 6 && Math.abs(gesture.dy) > Math.abs(gesture.dx),
      onPanResponderGrant: () => {
        translateY.stopAnimation((value) => {
          dragStartYRef.current = value;
        });
      },
      onPanResponderMove: (_, gesture) => {
        const next = Math.max(
          0,
          Math.min(dismissYRef.current, dragStartYRef.current + gesture.dy),
        );
        translateY.setValue(next);
      },
      onPanResponderRelease: (_, gesture) => {
        const current = currentOffsetRef.current;
        const peek = peekYRef.current;

        if (!isExpandedRef.current) {
          if (current > peek + 72 || gesture.vy > 0.85) {
            dismiss();
          } else if (current < peek - 65 || gesture.vy < -0.6) {
            expand();
          } else {
            animateTo(peek);
          }
          return;
        }

        if (current > peek + 80 || gesture.vy > 1.35) {
          dismiss();
        } else if (current > 75 || gesture.vy > 0.65) {
          collapseToPeek();
        } else {
          animateTo(0);
        }
      },
    }),
  ).current;

  const backdropOpacity = translateY.interpolate({
    inputRange: [0, Math.max(1, peekY)],
    outputRange: [0.55, 0],
    extrapolate: "clamp",
  });

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <Animated.View
        pointerEvents={isExpanded ? "auto" : "none"}
        style={[
          StyleSheet.absoluteFill,
          styles.backdrop,
          { opacity: backdropOpacity },
        ]}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={collapseToPeek} />
      </Animated.View>

      <Animated.View
        style={[
          styles.sheet,
          {
            height: sheetHeight,
            transform: [{ translateY }],
          },
        ]}
      >
        {/* Drag handle & peek header always stay draggable */}
        <View {...panResponder.panHandlers} style={styles.peekSection}>
          <View style={styles.handleWrap}>
            <View style={styles.handle} />
          </View>

          <View style={styles.headerRow}>
            <View style={styles.headingCol}>
              <Text style={styles.title} numberOfLines={2}>
                {spot.name}
              </Text>
              <Text style={styles.subtitle} numberOfLines={1}>
                {spot.buildingName} · {spot.floorLabel}
                {spot.isSampleData ? " · Sample" : ""}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close spot summary"
              hitSlop={10}
              onPress={dismiss}
              style={styles.closeBtn}
            >
              <Ionicons name="close" size={18} color={COLORS.textSecondary} />
            </Pressable>
          </View>

          <View style={styles.statusRow}>
            <ScheduleBadge schedule={schedule} />
            <ConditionNotice condition={condition} compact />
          </View>

          <View style={styles.footerRow}>
            <SpotAttributeChips spot={spot} />
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: isExpanded }}
              onPress={() => (isExpanded ? collapseToPeek() : expand())}
              style={styles.ctaBtn}
            >
              <Text style={styles.ctaText}>
                {isExpanded ? "Less" : "Details"}
              </Text>
            </Pressable>
          </View>
        </View>

        <ScrollView
          scrollEnabled={isExpanded}
          showsVerticalScrollIndicator={isExpanded}
          automaticallyAdjustKeyboardInsets={Platform.OS === "ios"}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.scrollBody,
            { paddingBottom: Math.max(insets.bottom, 16) + 28 },
          ]}
        >
          <SpotDetailsContent
            spot={spot}
            condition={condition}
            schedule={schedule}
            onAddObservation={onAddObservation}
          />
        </ScrollView>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    backgroundColor: "#000000",
  },
  sheet: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: COLORS.surfaceGrouped,
    borderTopLeftRadius: RADII.xl,
    borderTopRightRadius: RADII.xl,
    borderTopWidth: 1,
    borderColor: COLORS.borderGlass,
    overflow: "hidden",
  },
  peekSection: {
    paddingHorizontal: 16,
    paddingBottom: 14,
    gap: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.borderSubtle,
  },
  handleWrap: {
    alignItems: "center",
    paddingTop: 10,
    paddingBottom: 2,
  },
  handle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: "rgba(255, 255, 255, 0.28)",
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 10,
  },
  headingCol: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: 18,
    fontWeight: "700",
    color: COLORS.white,
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: "center",
    justifyContent: "center",
  },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
  },
  footerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  ctaBtn: {
    backgroundColor: COLORS.accent,
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: RADII.pill,
  },
  ctaText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#04160A",
  },
  scrollBody: {
    paddingHorizontal: 16,
    paddingTop: 14,
  },
});
