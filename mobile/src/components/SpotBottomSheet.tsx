import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Animated,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  PanResponder,
  type PanResponderGestureState,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { BlurView } from "expo-blur";
import * as Haptics from "expo-haptics";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type {
  CurrentConditionSummary,
  ObservationEvent,
  ScheduleEvaluation,
  StudySpot,
} from "@/lib/spots/types";
import { useAccessibilityPreferences } from "../hooks/useAccessibilityPreferences";
import { COLORS, RADII, SPACING, TYPE } from "../theme";
import { ScheduleBadge, SpotAttributeChips } from "./SpotBadges";
import { SpotDetailsContent } from "./SpotDetailsContent";
import type { SpotGroup } from "@/lib/spots/buildings";
import { BuildingSpots } from "./BuildingSpots";

export const SHEET_DISMISSED_HEIGHT = -48;

export function getSheetPeekVisibleHeight(bottomInset: number): number {
  return 216 + Math.max(bottomInset, 12);
}

type SheetEntry = {
  spot: StudySpot;
  condition: CurrentConditionSummary;
  schedule: ScheduleEvaluation;
};

type SpotBottomSheetProps = {
  building?: SpotGroup;
  schedules: Map<string, ScheduleEvaluation>;
  onOpenSpot: (id: string) => void;
  spot: StudySpot | null;
  condition?: CurrentConditionSummary;
  schedule?: ScheduleEvaluation;
  sheetVisibleHeight: Animated.Value;
  onPeekHeightChange?: (height: number) => void;
  onAddObservation: (event: ObservationEvent) => void;
  onClose: () => void;
};

export function SpotBottomSheet({
  building,
  schedules,
  onOpenSpot,
  spot,
  condition,
  schedule,
  sheetVisibleHeight,
  onPeekHeightChange,
  onAddObservation,
  onClose,
}: SpotBottomSheetProps) {
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { reduceMotion, reduceTransparency, increaseContrast } =
    useAccessibilityPreferences();
  const [isExpanded, setIsExpanded] = useState(false);
  const [measuredPeekHeight, setMeasuredPeekHeight] = useState(0);
  const [isScrolledFromTop, setIsScrolledFromTop] = useState(false);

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
  const activeSpotId = building?.id ?? activeEntry?.spot.id ?? null;

  const isRegularWidth = screenWidth >= 680;
  const sheetHeight = Math.round(screenHeight * 0.88);
  const basePeekHeight = getSheetPeekVisibleHeight(insets.bottom);
  const peekVisibleHeight = Math.max(
    building ? Math.min(sheetHeight * 0.78, screenHeight * 0.48) : basePeekHeight,
    measuredPeekHeight > 0 ? measuredPeekHeight + Math.max(insets.bottom, 12) : 0,
  );

  const scrollViewRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  const currentVisibleHeightRef = useRef(SHEET_DISMISSED_HEIGHT);
  const dragStartVisibleHeightRef = useRef(peekVisibleHeight);
  const isExpandedRef = useRef(isExpanded);
  const sheetHeightRef = useRef(sheetHeight);
  const peekVisibleHeightRef = useRef(peekVisibleHeight);
  const reduceMotionRef = useRef(reduceMotion);
  const onCloseRef = useRef(onClose);
  const alreadyDismissedRef = useRef(false);
  const isDismissingRef = useRef(false);
  const isDraggingRef = useRef(false);
  const prevSpotIdRef = useRef<string | null>(null);
  const scrollOffsetYRef = useRef(0);
  const isScrolledFromTopRef = useRef(false);

  isExpandedRef.current = isExpanded;
  sheetHeightRef.current = sheetHeight;
  peekVisibleHeightRef.current = peekVisibleHeight;
  reduceMotionRef.current = reduceMotion;
  onCloseRef.current = onClose;
  isScrolledFromTopRef.current = isScrolledFromTop;

  useEffect(() => {
    onPeekHeightChange?.(peekVisibleHeight);
  }, [peekVisibleHeight, onPeekHeightChange]);

  useEffect(() => {
    const id = sheetVisibleHeight.addListener(({ value }) => {
      currentVisibleHeightRef.current = value;
    });
    return () => sheetVisibleHeight.removeListener(id);
  }, [sheetVisibleHeight]);

  const animateTo = useCallback(
    (targetHeight: number, onDone?: () => void) => {
      if (reduceMotionRef.current) {
        Animated.timing(sheetVisibleHeight, {
          toValue: targetHeight,
          duration: 140,
          useNativeDriver: false,
        }).start(({ finished }) => {
          if (finished && onDone) {
            onDone();
          }
        });
        return;
      }

      Animated.spring(sheetVisibleHeight, {
        toValue: targetHeight,
        useNativeDriver: false,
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
        duration: reduceMotionRef.current ? 120 : 210,
        useNativeDriver: false,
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
        scrollOffsetYRef.current = 0;
        isScrolledFromTopRef.current = false;
        setIsScrolledFromTop(false);
        scrollViewRef.current?.scrollTo({ y: 0, animated: false });
      }
      if (!isDraggingRef.current) {
        animateTo(
          isExpandedRef.current && !isNewSpot
            ? sheetHeightRef.current
            : peekVisibleHeight,
        );
      }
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

  const sharedPanCallbacks = useRef({
    onPanResponderGrant: () => {
      isDismissingRef.current = false;
      isDraggingRef.current = true;
      dragStartVisibleHeightRef.current = currentVisibleHeightRef.current;
      sheetVisibleHeight.stopAnimation((value) => {
        dragStartVisibleHeightRef.current = value;
        currentVisibleHeightRef.current = value;
      });
    },
    onPanResponderMove: (_: unknown, gesture: PanResponderGestureState) => {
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
    onPanResponderRelease: (_: unknown, gesture: PanResponderGestureState) => {
      isDraggingRef.current = false;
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
    onPanResponderTerminate: () => {
      isDraggingRef.current = false;
      animateTo(
        isExpandedRef.current
          ? sheetHeightRef.current
          : peekVisibleHeightRef.current,
      );
    },
    onPanResponderTerminationRequest: () => false,
    onShouldBlockNativeResponder: () => true,
  }).current;

  const peekPanResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, gesture) =>
        Math.abs(gesture.dy) > 6 && Math.abs(gesture.dy) > Math.abs(gesture.dx),
      ...sharedPanCallbacks,
    }),
  ).current;

  // When scrolled to the top of details, capture downward swipes to drag the sheet
  // instead of overscrolling the inner ScrollView.
  const scrollPanResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, gesture) =>
        Math.abs(gesture.dy) > Math.abs(gesture.dx) &&
        (isExpandedRef.current
          ? scrollOffsetYRef.current <= 1.5 && gesture.dy > 4
          : Math.abs(gesture.dy) > 6),
      ...sharedPanCallbacks,
    }),
  ).current;

  const handleScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const y = event.nativeEvent.contentOffset.y;
      scrollOffsetYRef.current = y;
      const nextScrolled = isScrolledFromTopRef.current ? y > 0.5 : y > 2;
      if (nextScrolled !== isScrolledFromTopRef.current) {
        isScrolledFromTopRef.current = nextScrolled;
        setIsScrolledFromTop(nextScrolled);
      }
    },
    [],
  );

  const handlePeekLayout = useCallback((event: LayoutChangeEvent) => {
    const nextHeight = Math.ceil(event.nativeEvent.layout.height);
    setMeasuredPeekHeight((prev) =>
      Math.abs(prev - nextHeight) > 1 ? nextHeight : prev,
    );
  }, []);

  if (!entry) {
    return null;
  }

  const maxSheetHeight = Math.max(peekVisibleHeight + 1, sheetHeight);
  const floatingInset = 8;
  const floatingBottomInset = floatingInset;
  const floatingHorizontalInset = floatingInset;

  const sheetAnimatedHeight = sheetVisibleHeight.interpolate({
    inputRange: [peekVisibleHeight, maxSheetHeight],
    outputRange: [peekVisibleHeight, sheetHeight],
    extrapolate: "clamp",
  });
  const sheetTranslateY = sheetVisibleHeight.interpolate({
    inputRange: [SHEET_DISMISSED_HEIGHT, peekVisibleHeight],
    outputRange: [peekVisibleHeight - SHEET_DISMISSED_HEIGHT, 0],
    extrapolate: "clamp",
  });
  const sheetBottom = sheetVisibleHeight.interpolate({
    inputRange: [peekVisibleHeight, maxSheetHeight],
    outputRange: [floatingBottomInset, 0],
    extrapolate: "clamp",
  });
  const sheetHorizontalInset = sheetVisibleHeight.interpolate({
    inputRange: [peekVisibleHeight, maxSheetHeight],
    outputRange: [floatingHorizontalInset, 0],
    extrapolate: "clamp",
  });
  const sheetBottomRadius = sheetVisibleHeight.interpolate({
    inputRange: [peekVisibleHeight, maxSheetHeight],
    outputRange: [Math.max(RADII.sheet, 44), 0],
    extrapolate: "clamp",
  });
  const backdropOpacity = sheetVisibleHeight.interpolate({
    inputRange: [peekVisibleHeight, maxSheetHeight],
    outputRange: [0, isRegularWidth ? 0.14 : 0.52],
    extrapolate: "clamp",
  });
  const contentRevealOpacity = sheetVisibleHeight.interpolate({
    inputRange: [peekVisibleHeight, peekVisibleHeight + 28],
    outputRange: [0, 1],
    extrapolate: "clamp",
  });

  const useGlassChrome = Platform.OS === "ios" && !reduceTransparency;
  const sheetBorderColor = increaseContrast
    ? COLORS.separatorHighContrast
    : COLORS.borderGlass;
  const dividerColor = increaseContrast
    ? COLORS.separatorHighContrast
    : COLORS.separator;
  const tabletWidth = Math.min(440, Math.max(320, screenWidth - 32));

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
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Collapse spot details"
          style={StyleSheet.absoluteFill}
          onPress={collapseToPeek}
        />
      </Animated.View>

      <Animated.View
        pointerEvents={activeEntry ? "auto" : "none"}
        style={[
          styles.sheet,
          isRegularWidth
            ? {
                left: 16,
                right: undefined,
                width: tabletWidth,
              }
            : {
                left: sheetHorizontalInset,
                right: sheetHorizontalInset,
              },
          {
            bottom: sheetBottom,
            height: sheetAnimatedHeight,
            borderBottomLeftRadius: sheetBottomRadius,
            borderBottomRightRadius: sheetBottomRadius,
            borderColor: sheetBorderColor,
            backgroundColor: useGlassChrome
              ? "transparent"
              : COLORS.surfaceGrouped,
            transform: [{ translateY: sheetTranslateY }],
          },
        ]}
      >
        {useGlassChrome && (
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <BlurView
              intensity={72}
              tint="systemChromeMaterialDark"
              style={StyleSheet.absoluteFill}
            />
            <View
              style={[
                StyleSheet.absoluteFill,
                {
                  backgroundColor: increaseContrast
                    ? COLORS.surfaceSheetGlassHighContrast
                    : COLORS.surfaceSheetGlass,
                },
              ]}
            />
          </View>
        )}

        {/* Drag handle & peek card header — functional layer */}
        <View
          {...peekPanResponder.panHandlers}
          onLayout={handlePeekLayout}
          style={[
            styles.peekSection,
            isExpanded && {
              borderBottomWidth: StyleSheet.hairlineWidth,
              borderBottomColor: dividerColor,
            },
          ]}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              isExpanded ? "Collapse spot details" : "Expand spot details"
            }
            accessibilityHint="Double tap or drag to resize the spot card"
            hitSlop={{ top: 10, bottom: 10, left: 48, right: 48 }}
            onPress={() => (isExpanded ? collapseToPeek() : expand())}
            style={styles.handleWrap}
          >
            <View style={styles.handle} />
          </Pressable>

          <View style={styles.headerRow}>
            <View style={styles.headingCol}>
              <Text style={styles.title}>{building ? building.anchor.buildingName : entry.spot.name}</Text>
              <Text style={styles.subtitle}>
                {building ? `${building.matches.length} of ${building.spots.length} spots · ${building.anchor.campusArea}` : `${entry.spot.buildingName} · ${entry.spot.floorLabel}`}
                {entry.spot.isSampleData ? " · Sample" : ""}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close spot summary"
              onPress={dismiss}
              style={({ pressed }) => [
                styles.closeBtn,
                increaseContrast && styles.closeBtnHighContrast,
                pressed && styles.closeBtnPressed,
              ]}
            >
              <Ionicons name="close" size={20} color={COLORS.textSecondary} />
            </Pressable>
          </View>

          {!building && <View style={styles.statusRow}>
            <ScheduleBadge
              schedule={entry.schedule}
              increaseContrast={increaseContrast}
            />
            <Text style={styles.statusDetail}>{entry.schedule.detail}</Text>
          </View>}

          <View style={styles.footerRow}>
            {building ? <Text style={styles.subtitle}>Study spots</Text> : <SpotAttributeChips
              spot={entry.spot}
              increaseContrast={increaseContrast}
            />}
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: isExpanded }}
              accessibilityLabel={
                isExpanded ? "Show less detail" : building ? "Browse building" : "View spot details"
              }
              onPress={() => (isExpanded ? collapseToPeek() : expand())}
              style={({ pressed }) => [
                styles.ctaBtn,
                isExpanded ? styles.ctaBtnSecondary : styles.ctaBtnPrimary,
                isExpanded && increaseContrast && styles.ctaBtnHighContrast,
                pressed &&
                  (isExpanded
                    ? styles.ctaBtnSecondaryPressed
                    : styles.ctaBtnPrimaryPressed),
              ]}
            >
              <Text
                style={[
                  styles.ctaText,
                  isExpanded
                    ? styles.ctaTextSecondary
                    : styles.ctaTextPrimary,
                ]}
              >
                {isExpanded ? "Less" : building ? "Expand" : "Details"}
              </Text>
              <Ionicons
                name={isExpanded ? "chevron-down" : "chevron-up"}
                size={15}
                color={
                  isExpanded ? COLORS.textPrimary : COLORS.brandInkOnAccent
                }
              />
            </Pressable>
          </View>
        </View>

        {/* Scrollable details share the unified sheet material */}
        <Animated.View
          {...scrollPanResponder.panHandlers}
          pointerEvents={isExpanded || building ? "auto" : "none"}
          accessibilityElementsHidden={!isExpanded && !building}
          importantForAccessibility={isExpanded || building ? "auto" : "no-hide-descendants"}
          style={[styles.scrollWrap, { opacity: building ? 1 : contentRevealOpacity }]}
        >
          <ScrollView
            ref={scrollViewRef}
            scrollEnabled={isExpanded}
            bounces={isScrolledFromTop}
            overScrollMode={isScrolledFromTop ? "auto" : "never"}
            scrollEventThrottle={16}
            onScroll={handleScroll}
            showsVerticalScrollIndicator={isExpanded}
            automaticallyAdjustKeyboardInsets={Platform.OS === "ios"}
            keyboardShouldPersistTaps="handled"
            style={styles.scrollView}
            contentContainerStyle={[
              styles.scrollBody,
              { paddingBottom: Math.max(insets.bottom, 16) + 28 },
            ]}
          >
            {building ? <BuildingSpots
              key={building.id}
              group={building}
              schedules={schedules}
              onOpen={onOpenSpot}
              increaseContrast={increaseContrast}
            /> : <SpotDetailsContent
              spot={entry.spot}
              condition={entry.condition}
              schedule={entry.schedule}
              onAddObservation={onAddObservation}
            />}
          </ScrollView>
        </Animated.View>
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
    borderTopLeftRadius: RADII.sheet,
    borderTopRightRadius: RADII.sheet,
    borderWidth: StyleSheet.hairlineWidth,
    borderTopWidth: 1,
    overflow: "hidden",
    ...Platform.select({
      ios: {
        shadowColor: "#000000",
        shadowOpacity: 0.42,
        shadowRadius: 18,
        shadowOffset: { width: 0, height: -6 },
      },
      android: { elevation: 14 },
    }),
  },
  sheetCompact: {
    left: 0,
    right: 0,
  },
  peekSection: {
    paddingHorizontal: SPACING.xl,
    paddingBottom: 14,
    gap: 10,
  },
  handleWrap: {
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 10,
    paddingBottom: 4,
    minHeight: 24,
  },
  handle: {
    width: 38,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: "rgba(235, 235, 245, 0.34)",
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: SPACING.md,
  },
  headingCol: {
    flex: 1,
    gap: 3,
  },
  title: {
    ...TYPE.title3,
    color: COLORS.textPrimary,
  },
  subtitle: {
    ...TYPE.subhead,
    color: COLORS.textSecondary,
  },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.surfaceControl,
    alignItems: "center",
    justifyContent: "center",
  },
  closeBtnHighContrast: {
    borderWidth: 1,
    borderColor: COLORS.separatorHighContrast,
  },
  closeBtnPressed: {
    backgroundColor: COLORS.surfaceControlPressed,
    transform: [{ scale: 0.95 }],
  },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: SPACING.sm,
  },
  statusDetail: {
    ...TYPE.footnote,
    color: COLORS.textSecondary,
    flexShrink: 1,
  },
  footerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: SPACING.sm,
  },
  ctaBtn: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: RADII.pill,
  },
  ctaBtnPrimary: {
    backgroundColor: COLORS.accent,
  },
  ctaBtnPrimaryPressed: {
    backgroundColor: COLORS.accentPressed,
    transform: [{ scale: 0.97 }],
  },
  ctaBtnSecondary: {
    backgroundColor: COLORS.surfaceControl,
  },
  ctaBtnHighContrast: {
    borderWidth: 1,
    borderColor: COLORS.separatorHighContrast,
  },
  ctaBtnSecondaryPressed: {
    backgroundColor: COLORS.surfaceControlPressed,
    transform: [{ scale: 0.97 }],
  },
  ctaText: {
    ...TYPE.footnoteEmphasized,
  },
  ctaTextPrimary: {
    fontWeight: "700",
    color: COLORS.brandInkOnAccent,
  },
  ctaTextSecondary: {
    color: COLORS.textPrimary,
  },
  scrollWrap: {
    flex: 1,
    backgroundColor: "transparent",
  },
  scrollView: {
    flex: 1,
  },
  scrollBody: {
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING.lg,
  },
});
