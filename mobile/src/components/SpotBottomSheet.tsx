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
  ScheduleBadge,
  SpotAttributeChips,
} from "./SpotBadges";
import { SpotDetailsContent } from "./SpotDetailsContent";

export const SHEET_DISMISSED_HEIGHT = -48;

export function getSheetPeekVisibleHeight(bottomInset: number): number {
  return 200 + Math.max(bottomInset, 12);
}

type SheetEntry = {
  spot: StudySpot;
  condition: CurrentConditionSummary;
  schedule: ScheduleEvaluation;
};

type SpotBottomSheetProps = {
  spot: StudySpot | null;
  condition?: CurrentConditionSummary;
  schedule?: ScheduleEvaluation;
  sheetVisibleHeight: Animated.Value;
  onAddObservation: (event: ObservationEvent) => void;
  onClose: () => void;
};

export function SpotBottomSheet({
  spot,
  condition,
  schedule,
  sheetVisibleHeight,
  onAddObservation,
  onClose,
}: SpotBottomSheetProps) {
  const { height: screenHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [isExpanded, setIsExpanded] = useState(false);

  const activeEntry: SheetEntry | null =
    spot && condition && schedule ? { spot, condition, schedule } : null;
  const [displayEntry, setDisplayEntry] = useState<SheetEntry | null>(activeEntry);

  if (
    activeEntry &&
    (displayEntry?.spot !== activeEntry.spot ||
      displayEntry.condition !== activeEntry.condition ||
      displayEntry.schedule !== activeEntry.schedule)
  ) {
    setDisplayEntry(activeEntry);
  }

  const entry = activeEntry ?? displayEntry;
  const activeSpotId = activeEntry?.spot.id ?? null;

  const sheetHeight = Math.round(screenHeight * 0.88);
  const peekVisibleHeight = getSheetPeekVisibleHeight(insets.bottom);

  const scrollViewRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  const currentVisibleHeightRef = useRef(SHEET_DISMISSED_HEIGHT);
  const dragStartVisibleHeightRef = useRef(peekVisibleHeight);
  const isExpandedRef = useRef(isExpanded);
  const sheetHeightRef = useRef(sheetHeight);
  const peekVisibleHeightRef = useRef(peekVisibleHeight);
  const onCloseRef = useRef(onClose);
  const alreadyDismissedRef = useRef(false);
  const isDismissingRef = useRef(false);
  const prevSpotIdRef = useRef<string | null>(null);

  isExpandedRef.current = isExpanded;
  sheetHeightRef.current = sheetHeight;
  peekVisibleHeightRef.current = peekVisibleHeight;
  onCloseRef.current = onClose;

  useEffect(() => {
    const id = sheetVisibleHeight.addListener(({ value }) => {
      currentVisibleHeightRef.current = value;
    });
    return () => sheetVisibleHeight.removeListener(id);
  }, [sheetVisibleHeight]);

  const animateTo = useCallback(
    (targetHeight: number, onDone?: () => void) => {
      Animated.spring(sheetVisibleHeight, {
        toValue: targetHeight,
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
    [sheetVisibleHeight],
  );

  const animateDismiss = useCallback(
    (onDone?: () => void) => {
      Animated.timing(sheetVisibleHeight, {
        toValue: SHEET_DISMISSED_HEIGHT,
        duration: 210,
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished && onDone) {
          onDone();
        }
      });
    },
    [sheetVisibleHeight],
  );

  // Sync sheet height with open/close transitions and spot switches.
  useEffect(() => {
    if (activeSpotId) {
      alreadyDismissedRef.current = false;
      isDismissingRef.current = false;
      const isNewSpot = prevSpotIdRef.current !== activeSpotId;
      prevSpotIdRef.current = activeSpotId;

      if (isNewSpot) {
        setIsExpanded(false);
        scrollViewRef.current?.scrollTo({ y: 0, animated: false });
      }
      animateTo(
        isExpandedRef.current && !isNewSpot
          ? sheetHeightRef.current
          : peekVisibleHeight,
      );
      return;
    }

    prevSpotIdRef.current = null;
    if (!displayEntry) return;

    if (alreadyDismissedRef.current) {
      alreadyDismissedRef.current = false;
      isDismissingRef.current = false;
      setDisplayEntry(null);
      return;
    }

    isDismissingRef.current = true;
    setIsExpanded(false);
    animateDismiss(() => {
      isDismissingRef.current = false;
      setDisplayEntry(null);
    });
  }, [activeSpotId, displayEntry, peekVisibleHeight, animateTo, animateDismiss]);

  const expand = useCallback(() => {
    isDismissingRef.current = false;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setIsExpanded(true);
    animateTo(sheetHeightRef.current);
  }, [animateTo]);

  const collapseToPeek = useCallback(() => {
    isDismissingRef.current = false;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setIsExpanded(false);
    animateTo(peekVisibleHeightRef.current);
  }, [animateTo]);

  const dismiss = useCallback(() => {
    if (isDismissingRef.current) return;
    isDismissingRef.current = true;
    Haptics.selectionAsync().catch(() => {});
    setIsExpanded(false);
    animateDismiss(() => {
      isDismissingRef.current = false;
      alreadyDismissedRef.current = true;
      onCloseRef.current();
    });
  }, [animateDismiss]);

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, gesture) =>
        Math.abs(gesture.dy) > 6 && Math.abs(gesture.dy) > Math.abs(gesture.dx),
      onPanResponderGrant: () => {
        isDismissingRef.current = false;
        sheetVisibleHeight.stopAnimation((value) => {
          dragStartVisibleHeightRef.current = value;
          currentVisibleHeightRef.current = value;
        });
      },
      onPanResponderMove: (_, gesture) => {
        const next = Math.max(
          SHEET_DISMISSED_HEIGHT,
          Math.min(
            sheetHeightRef.current,
            dragStartVisibleHeightRef.current - gesture.dy,
          ),
        );
        currentVisibleHeightRef.current = next;
        sheetVisibleHeight.setValue(next);
      },
      onPanResponderRelease: (_, gesture) => {
        const current = currentVisibleHeightRef.current;
        const peek = peekVisibleHeightRef.current;

        if (!isExpandedRef.current) {
          if (current < peek - 72 || gesture.vy > 0.85) {
            dismiss();
          } else if (current > peek + 65 || gesture.vy < -0.6) {
            expand();
          } else {
            animateTo(peek);
          }
          return;
        }

        if (current < peek - 80 || gesture.vy > 1.35) {
          dismiss();
        } else if (current < sheetHeightRef.current - 75 || gesture.vy > 0.65) {
          collapseToPeek();
        } else {
          animateTo(sheetHeightRef.current);
        }
      },
    }),
  ).current;

  if (!entry) {
    return null;
  }

  const sheetTranslateY = Animated.subtract(sheetHeight, sheetVisibleHeight);
  const backdropOpacity = sheetVisibleHeight.interpolate({
    inputRange: [peekVisibleHeight, Math.max(peekVisibleHeight + 1, sheetHeight)],
    outputRange: [0, 0.55],
    extrapolate: "clamp",
  });

  return (
    <View style={[StyleSheet.absoluteFill, styles.container]} pointerEvents="box-none">
      <Animated.View
        pointerEvents={isExpanded && Boolean(activeEntry) ? "auto" : "none"}
        style={[
          StyleSheet.absoluteFill,
          styles.backdrop,
          { opacity: backdropOpacity },
        ]}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={collapseToPeek} />
      </Animated.View>

      <Animated.View
        pointerEvents={activeEntry ? "auto" : "none"}
        style={[
          styles.sheet,
          {
            height: sheetHeight,
            transform: [{ translateY: sheetTranslateY }],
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
                {entry.spot.name}
              </Text>
              <Text style={styles.subtitle} numberOfLines={1}>
                {entry.spot.buildingName} · {entry.spot.floorLabel}
                {entry.spot.isSampleData ? " · Sample" : ""}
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
            <ScheduleBadge schedule={entry.schedule} />
          </View>

          <View style={styles.footerRow}>
            <SpotAttributeChips spot={entry.spot} />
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
          ref={scrollViewRef}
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
            spot={entry.spot}
            condition={entry.condition}
            schedule={entry.schedule}
            onAddObservation={onAddObservation}
          />
        </ScrollView>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    zIndex: 30,
  },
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
