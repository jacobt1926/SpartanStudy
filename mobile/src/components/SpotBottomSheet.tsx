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
import Ionicons from "@expo/vector-icons/Ionicons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type {
  CurrentConditionSummary,
  ObservationEvent,
  ScheduleEvaluation,
  StudySpot,
} from "@/lib/spots/types";
import { useAccessibilityPreferences } from "../hooks/useAccessibilityPreferences";
import { COLORS, RADII, SPACING, TYPE } from "../theme";
import { hasPhotoReference, selectPrimaryPhoto } from "@/lib/spots/photos";
import { SpotThumbnail } from "./SpotPhotoGallery";
import { DeckSummary } from "./DeckSummary";
import { ScheduleBadge, SpotAttributeChips } from "./SpotBadges";
import { SaveButton, type SaveControls } from "./SaveButton";
import { SpotDetailsContent } from "./SpotDetailsContent";
import type { SpotGroup } from "@/lib/spots/buildings";
import { BuildingFloorSwitcher, BuildingSpots } from "./BuildingSpots";

import { DeckActions, useCardSwipe, type DeckControls } from "./RecommendationDeck";

export const SHEET_DISMISSED_HEIGHT = -48;
const VELOCITY_PROJECTION_MS = 180;

export type SheetDetent = "peek" | "half" | "full";

function resolveSnapTarget({
  currentHeight,
  startHeight,
  vy,
  dy,
  peekHeight,
  halfHeight,
  fullHeight,
}: {
  currentHeight: number;
  startHeight: number;
  vy: number;
  dy: number;
  peekHeight: number;
  halfHeight: number | null;
  fullHeight: number;
}): { action: "dismiss" } | { action: "snap"; detent: SheetDetent; height: number } {
  const detents: Array<{ detent: SheetDetent; height: number }> = [
    { detent: "peek", height: peekHeight },
    ...(halfHeight !== null ? [{ detent: "half" as const, height: halfHeight }] : []),
    { detent: "full", height: fullHeight },
  ];

  const projected = currentHeight - vy * VELOCITY_PROJECTION_MS;

  // Prevent accidental full dismissal on a short flick from an expanded state:
  // only allow dismissing when starting from/near peek, or after a substantial downward drag.
  const startedExpanded = startHeight > peekHeight + 48;
  const draggedNearOrBelowPeek = currentHeight < peekHeight - 24;
  const strongIntentionalDismiss = dy > 140 && vy > 1.2 && currentHeight < peekHeight + 60;
  const canDismiss =
    !startedExpanded || draggedNearOrBelowPeek || strongIntentionalDismiss;

  const dismissMidpoint = (peekHeight + SHEET_DISMISSED_HEIGHT) / 2;
  if (
    canDismiss &&
    (projected <= dismissMidpoint ||
      currentHeight < peekHeight - 72 ||
      (dy > 24 && vy > 0.85 && startHeight <= peekHeight + 48))
  ) {
    return { action: "dismiss" };
  }

  let best = detents[0];
  let bestDist = Math.abs(projected - best.height);
  for (let i = 1; i < detents.length; i++) {
    const dist = Math.abs(projected - detents[i].height);
    if (dist < bestDist) {
      best = detents[i];
      bestDist = dist;
    }
  }

  return { action: "snap", detent: best.detent, height: best.height };
}

export function getSheetPeekVisibleHeight(bottomInset: number): number {
  return 168 + Math.min(bottomInset, 12);
}

type SheetEntry = {
  spot: StudySpot;
  condition: CurrentConditionSummary;
  schedule: ScheduleEvaluation;
};

type SpotBottomSheetProps = {
  saves: SaveControls;
  deck?: DeckControls;
  building?: SpotGroup;
  buildingFloor?: string | null;
  onBuildingFloorChange?: (floor: string | null) => void;
  showAllBuildingSpots?: boolean;
  onShowAllBuildingSpotsChange?: (showAll: boolean) => void;
  schedules: Map<string, ScheduleEvaluation>;
  nowMs?: number;
  onOpenSpot: (id: string) => void;
  onBack?: () => void;
  spot: StudySpot | null;
  condition?: CurrentConditionSummary;
  schedule?: ScheduleEvaluation;
  sheetVisibleHeight: Animated.Value;
  hasExpandedMapOverlay?: boolean;
  onPeekHeightChange?: (height: number) => void;
  onDetentChange?: (detent: SheetDetent) => void;
  onDismissComplete?: () => void;
  onAddObservation: (event: ObservationEvent) => void;
  onClose: () => void;
};

export function SpotBottomSheet({
  saves,
  deck,
  building,
  buildingFloor,
  onBuildingFloorChange,
  showAllBuildingSpots,
  onShowAllBuildingSpotsChange,
  schedules,
  nowMs,
  onOpenSpot,
  onBack,
  spot,
  condition,
  schedule,
  sheetVisibleHeight,
  hasExpandedMapOverlay = false,
  onPeekHeightChange,
  onDetentChange,
  onDismissComplete,
  onAddObservation,
  onClose,
}: SpotBottomSheetProps) {
  const { width: screenWidth, height: screenHeight, fontScale } = useWindowDimensions();
  const compactHeader = fontScale >= 1.3 || screenHeight < 660;
  const insets = useSafeAreaInsets();
  const { reduceMotion, reduceTransparency, increaseContrast } =
    useAccessibilityPreferences();
  const [detent, setDetent] = useState<SheetDetent>("peek");
  const isExpanded = detent !== "peek";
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
  const hasDisplayEntry = Boolean(displayEntry);

  const isRegularWidth = screenWidth >= 680;
  const swipe = useCardSwipe(
    deck && !isExpanded ? activeSpotId : null,
    isRegularWidth ? 440 : screenWidth,
    reduceMotion,
    isExpanded || deck?.navigating ? undefined : deck,
  );
  const sheetHeight = Math.round(screenHeight * 0.88);
  const basePeekHeight = getSheetPeekVisibleHeight(insets.bottom);
  const compactBuildingPeek = Boolean(building && hasExpandedMapOverlay);
  const showBuildingListAtPeek = Boolean(building && !compactBuildingPeek);
  const peekVisibleHeight = showBuildingListAtPeek
    ? Math.max(
        Math.min(sheetHeight * 0.78, screenHeight * 0.48),
        measuredPeekHeight > 0 ? measuredPeekHeight + Math.max(insets.bottom, 12) : 0,
      )
    : measuredPeekHeight > 0
      ? measuredPeekHeight
      : basePeekHeight;
  const candidateHalfHeight = Math.round(screenHeight * 0.5);
  const halfVisibleHeight =
    candidateHalfHeight > peekVisibleHeight + 80 &&
    candidateHalfHeight < sheetHeight - 80
      ? candidateHalfHeight
      : null;

  const scrollViewRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  const currentVisibleHeightRef = useRef(SHEET_DISMISSED_HEIGHT);
  const dragStartVisibleHeightRef = useRef(peekVisibleHeight);
  const detentRef = useRef<SheetDetent>(detent);
  const isExpandedRef = useRef(isExpanded);
  const sheetHeightRef = useRef(sheetHeight);
  const halfVisibleHeightRef = useRef<number | null>(halfVisibleHeight);
  const peekVisibleHeightRef = useRef(peekVisibleHeight);
  const reduceMotionRef = useRef(reduceMotion);
  const onCloseRef = useRef(onClose);
  const onDismissCompleteRef = useRef(onDismissComplete);
  const hasBackRef = useRef(Boolean(onBack && !building));
  const activeSpotIdRef = useRef<string | null>(activeSpotId);
  const isDismissingRef = useRef(false);
  const isDismissAnimationRunningRef = useRef(false);
  const activeDragSourceRef = useRef<"peek" | "scroll" | null>(null);
  const wasDismissingOnGrantRef = useRef(false);
  const prevSpotIdRef = useRef<string | null>(null);
  const scrollOffsetYRef = useRef(0);
  const isScrolledFromTopRef = useRef(false);

  detentRef.current = detent;
  isExpandedRef.current = isExpanded;
  sheetHeightRef.current = sheetHeight;
  halfVisibleHeightRef.current = halfVisibleHeight;
  peekVisibleHeightRef.current = peekVisibleHeight;
  reduceMotionRef.current = reduceMotion;
  onCloseRef.current = onClose;
  onDismissCompleteRef.current = onDismissComplete;
  hasBackRef.current = Boolean(onBack && !building);
  activeSpotIdRef.current = activeSpotId;
  isScrolledFromTopRef.current = isScrolledFromTop;

  const getDetentHeight = useCallback((targetDetent: SheetDetent) => {
    if (targetDetent === "full") {
      return sheetHeightRef.current;
    }
    if (targetDetent === "half" && halfVisibleHeightRef.current !== null) {
      return halfVisibleHeightRef.current;
    }
    return peekVisibleHeightRef.current;
  }, []);

  useEffect(() => {
    onPeekHeightChange?.(peekVisibleHeight);
  }, [peekVisibleHeight, onPeekHeightChange]);

  useEffect(() => {
    onDetentChange?.(detent);
  }, [detent, onDetentChange]);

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

  const startDismissAnimation = useCallback(() => {
    isDismissingRef.current = true;
    isDismissAnimationRunningRef.current = true;
    setDetent("peek");
    animateDismiss(() => {
      isDismissingRef.current = false;
      isDismissAnimationRunningRef.current = false;
      setDisplayEntry(null);
      onDismissCompleteRef.current?.();
    });
  }, [animateDismiss]);

  const settleToCurrentDetent = useCallback(() => {
    const targetHeight = getDetentHeight(detentRef.current);
    if (Math.abs(currentVisibleHeightRef.current - targetHeight) > 0.5) {
      animateTo(targetHeight);
    }
  }, [animateTo, getDetentHeight]);

  // Sync sheet height with open/close transitions and spot switches.
  useEffect(() => {
    if (activeSpotId) {
      const isNewSpot = prevSpotIdRef.current !== activeSpotId;
      prevSpotIdRef.current = activeSpotId;

      if (isNewSpot) {
        isDismissingRef.current = false;
        isDismissAnimationRunningRef.current = false;
        activeDragSourceRef.current = null;
        wasDismissingOnGrantRef.current = false;

        const initialDetent: SheetDetent = hasBackRef.current
          ? halfVisibleHeightRef.current !== null
            ? "half"
            : "full"
          : "peek";

        setDetent(initialDetent);
        scrollOffsetYRef.current = 0;
        isScrolledFromTopRef.current = false;
        setIsScrolledFromTop(false);
        scrollViewRef.current?.scrollTo({ y: 0, animated: false });
        animateTo(getDetentHeight(initialDetent));
        return;
      }

      if (activeDragSourceRef.current === null && !isDismissingRef.current) {
        animateTo(getDetentHeight(detentRef.current));
      }
      return;
    }

    prevSpotIdRef.current = null;
    activeDragSourceRef.current = null;
    wasDismissingOnGrantRef.current = false;
    if (!hasDisplayEntry) {
      isDismissingRef.current = false;
      isDismissAnimationRunningRef.current = false;
      return;
    }

    if (isDismissAnimationRunningRef.current) return;

    startDismissAnimation();
  }, [
    activeSpotId,
    hasDisplayEntry,
    peekVisibleHeight,
    animateTo,
    getDetentHeight,
    startDismissAnimation,
  ]);

  const snapToDetent = useCallback(
    (nextDetent: SheetDetent, targetHeight: number) => {
      isDismissingRef.current = false;
      isDismissAnimationRunningRef.current = false;
      if (nextDetent !== detentRef.current) {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      }
      setDetent(nextDetent);
      animateTo(targetHeight);
    },
    [animateTo],
  );

  const expand = useCallback(() => {
    snapToDetent("full", sheetHeightRef.current);
  }, [snapToDetent]);

  const collapseToPeek = useCallback(() => {
    snapToDetent("peek", peekVisibleHeightRef.current);
  }, [snapToDetent]);

  const dismiss = useCallback(() => {
    if (isDismissingRef.current || !activeSpotIdRef.current) return;
    isDismissingRef.current = true;
    activeDragSourceRef.current = null;
    wasDismissingOnGrantRef.current = false;
    Haptics.selectionAsync().catch(() => {});
    onCloseRef.current();
  }, []);

  const createPanCallbacks = (source: "peek" | "scroll") => ({
    onPanResponderGrant: () => {
      // RN calls onResponderGrant before checking the current responder's
      // termination request, so track ownership and release it in onPanResponderReject.
      if (activeDragSourceRef.current !== null) return;
      activeDragSourceRef.current = source;
      wasDismissingOnGrantRef.current = isDismissingRef.current;
      isDismissingRef.current = false;
      isDismissAnimationRunningRef.current = false;
      dragStartVisibleHeightRef.current = currentVisibleHeightRef.current;
      sheetVisibleHeight.stopAnimation((value) => {
        dragStartVisibleHeightRef.current = value;
        currentVisibleHeightRef.current = value;
      });
    },
    onPanResponderMove: (_: unknown, gesture: PanResponderGestureState) => {
      if (activeDragSourceRef.current !== source) return;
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
      if (activeDragSourceRef.current !== source) return;
      activeDragSourceRef.current = null;
      wasDismissingOnGrantRef.current = false;
      const result = resolveSnapTarget({
        currentHeight: currentVisibleHeightRef.current,
        startHeight: dragStartVisibleHeightRef.current,
        vy: gesture.vy,
        dy: gesture.dy,
        peekHeight: peekVisibleHeightRef.current,
        halfHeight: halfVisibleHeightRef.current,
        fullHeight: sheetHeightRef.current,
      });

      if (result.action === "dismiss") {
        dismiss();
      } else {
        snapToDetent(result.detent, result.height);
      }
    },
    onPanResponderTerminate: () => {
      if (activeDragSourceRef.current !== source) return;
      activeDragSourceRef.current = null;
      wasDismissingOnGrantRef.current = false;
      if (activeSpotIdRef.current && !isDismissingRef.current) {
        settleToCurrentDetent();
      }
    },
    onPanResponderReject: () => {
      if (activeDragSourceRef.current !== source) return;
      activeDragSourceRef.current = null;
      const wasDismissing = wasDismissingOnGrantRef.current;
      wasDismissingOnGrantRef.current = false;
      if (wasDismissing || !activeSpotIdRef.current) {
        startDismissAnimation();
        return;
      }
      settleToCurrentDetent();
    },
    onPanResponderTerminationRequest: () => false,
    onShouldBlockNativeResponder: () => true,
  });

  const canStartDrag = () =>
    activeDragSourceRef.current === null &&
    activeSpotIdRef.current !== null &&
    !isDismissingRef.current;

  const peekPanResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, gesture) =>
        canStartDrag() &&
        Math.abs(gesture.dy) > 6 &&
        Math.abs(gesture.dy) > Math.abs(gesture.dx),
      ...createPanCallbacks("peek"),
    }),
  ).current;

  // When scrolled to the top of details, capture downward swipes to drag the sheet
  // instead of overscrolling the inner ScrollView.
  const scrollPanResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, gesture) =>
        canStartDrag() &&
        Math.abs(gesture.dy) > Math.abs(gesture.dx) &&
        (isExpandedRef.current
          ? scrollOffsetYRef.current <= 1.5 && gesture.dy > 4
          : Math.abs(gesture.dy) > 6),
      ...createPanCallbacks("scroll"),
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
  const dockHeight = Math.max(
    peekVisibleHeight + 1,
    halfVisibleHeight ?? maxSheetHeight,
  );
  const floatingInset = 8;
  const floatingBottomInset = floatingInset;
  const floatingHorizontalInset = floatingInset;
  // Keep bottom corners concentric with rounded screens as inset shrinks to 0
  // so the corners expand at the same rate as the sides instead of clipping early.
  const hasRoundedScreenCorners = insets.bottom > 0;
  const peekBottomRadius = hasRoundedScreenCorners
    ? Math.max(RADII.sheet, 44)
    : RADII.sheet;
  const fullBottomRadius = hasRoundedScreenCorners
    ? peekBottomRadius + floatingInset
    : 0;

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
    inputRange: [peekVisibleHeight, dockHeight],
    outputRange: [floatingBottomInset, 0],
    extrapolate: "clamp",
  });
  const sheetHorizontalInset = sheetVisibleHeight.interpolate({
    inputRange: [peekVisibleHeight, dockHeight],
    outputRange: [floatingHorizontalInset, 0],
    extrapolate: "clamp",
  });
  // Compensate inner padding as sheetHorizontalInset shrinks to 0 so the header
  // width stays constant and titles do not re-wrap between peek and half/full.
  const peekHorizontalPadding = isRegularWidth
    ? SPACING.xl
    : sheetVisibleHeight.interpolate({
        inputRange: [peekVisibleHeight, dockHeight],
        outputRange: [SPACING.lg, SPACING.lg + floatingHorizontalInset],
        extrapolate: "clamp",
      });
  const sheetBottomRadius = sheetVisibleHeight.interpolate({
    inputRange: [peekVisibleHeight, dockHeight],
    outputRange: [peekBottomRadius, fullBottomRadius],
    extrapolate: "clamp",
  });
  const sheetSideBorderWidth = isRegularWidth
    ? StyleSheet.hairlineWidth
    : sheetVisibleHeight.interpolate({
        inputRange: [peekVisibleHeight, dockHeight],
        outputRange: [StyleSheet.hairlineWidth, 0],
        extrapolate: "clamp",
      });
  const backdropStartHeight =
    hasExpandedMapOverlay && halfVisibleHeight !== null
      ? Math.min(halfVisibleHeight, maxSheetHeight - 1)
      : peekVisibleHeight;
  const backdropOpacity = sheetVisibleHeight.interpolate({
    inputRange: [backdropStartHeight, maxSheetHeight],
    outputRange: [0, isRegularWidth ? 0.14 : 0.52],
    extrapolate: "clamp",
  });
  const isBackdropInteractive =
    Boolean(activeEntry) &&
    (hasExpandedMapOverlay ? detent === "full" : isExpanded);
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
        pointerEvents={isBackdropInteractive ? "auto" : "none"}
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
        {...swipe.handlers}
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
            borderLeftWidth: sheetSideBorderWidth,
            borderRightWidth: sheetSideBorderWidth,
            borderBottomWidth: sheetSideBorderWidth,
            borderColor: sheetBorderColor,
            backgroundColor: useGlassChrome
              ? "transparent"
              : COLORS.surfaceGrouped,
            transform: [
              { translateY: sheetTranslateY },
              { translateX: swipe.x },
              { rotate: reduceMotion ? "0deg" : swipe.rotate },
            ],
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
        <Animated.View
          {...peekPanResponder.panHandlers}
          onLayout={handlePeekLayout}
          style={[
            styles.peekSection,
            { paddingHorizontal: peekHorizontalPadding },
            isExpanded && {
              borderBottomWidth: StyleSheet.hairlineWidth,
              borderBottomColor: dividerColor,
            },
          ]}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              building
                ? isExpanded
                  ? "Collapse building spots"
                  : "Expand building spots"
                : isExpanded
                  ? "Collapse spot details"
                  : "Expand spot details"
            }
            accessibilityHint="Double tap or drag to resize the spot card"
            hitSlop={{ top: 10, bottom: 10, left: 48, right: 48 }}
            onPress={() => (isExpanded ? collapseToPeek() : expand())}
            style={styles.handleWrap}
          >
            <View style={styles.handle} />
          </Pressable>

          <View style={styles.headerRow}>
            {deck && !isExpanded && !deck.navigating && screenWidth >= 360 && !compactHeader &&
              hasPhotoReference(selectPrimaryPhoto(entry.spot)) && (
                <SpotThumbnail spot={entry.spot} size={80} />
              )}
            {onBack && !building && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Back to building spots"
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  onBack();
                }}
                style={({ pressed }) => [
                  styles.closeBtn,
                  increaseContrast && styles.closeBtnHighContrast,
                  pressed && styles.closeBtnPressed,
                ]}
              >
                <Ionicons name="chevron-back" size={20} color={COLORS.textSecondary} />
              </Pressable>
            )}
            <Pressable
              accessibilityRole="button"
              accessibilityHint={isExpanded ? "Collapse details" : "Expand details"}
              onPress={() => isExpanded ? collapseToPeek() : expand()}
              style={({ pressed }) => [styles.headingCol, pressed && { opacity: 0.72 }]}
            >
              <Text style={styles.title} numberOfLines={compactHeader ? 2 : undefined}
                maxFontSizeMultiplier={compactHeader ? 1.5 : undefined}>
                {building ? building.anchor.buildingName : entry.spot.name}
              </Text>
              <Text style={styles.subtitle} numberOfLines={compactHeader ? 1 : undefined} maxFontSizeMultiplier={1.5}>
                {building ? `${building.matches.length} of ${building.spots.length} spots · ${building.anchor.campusArea}` : `${entry.spot.floorLabel} · ${entry.spot.campusArea}`}
              </Text>
            </Pressable>
            {!building && (!deck || isExpanded || deck.navigating) && (
              <SaveButton spot={entry.spot} saves={saves} />
            )}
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

          {compactBuildingPeek && building ? (
            <BuildingFloorSwitcher
              group={building}
              selectedFloor={buildingFloor}
              onSelectFloor={onBuildingFloorChange}
              showAll={showAllBuildingSpots}
            />
          ) : !building ? (
            <View style={styles.footerRow}>
              <View style={styles.badgesRow}>
                <ScheduleBadge
                  schedule={entry.schedule}
                  increaseContrast={increaseContrast}
                  compact
                />
                {!compactHeader && <SpotAttributeChips
                  spot={entry.spot}
                  increaseContrast={increaseContrast}
                />}
              </View>
            </View>
          ) : null}
          {deck && !isExpanded && (
            <>
              <DeckSummary spot={entry.spot} condition={entry.condition} navigating={deck.navigating} />
              <DeckActions deck={deck} choose={swipe.choose} x={swipe.x} />
            </>
          )}
        </Animated.View>

        {/* Scrollable details share the unified sheet material */}
        <Animated.View
          {...scrollPanResponder.panHandlers}
          pointerEvents={isExpanded || showBuildingListAtPeek ? "auto" : "none"}
          accessibilityElementsHidden={!isExpanded && !showBuildingListAtPeek}
          importantForAccessibility={
            isExpanded || showBuildingListAtPeek ? "auto" : "no-hide-descendants"
          }
          style={[
            styles.scrollWrap,
            { opacity: showBuildingListAtPeek ? 1 : contentRevealOpacity },
          ]}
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
            {!building && compactHeader && (
              <View style={{ gap: 8, paddingBottom: 12 }}>
                <Text accessibilityRole="header" style={styles.title}>{entry.spot.name}</Text>
                <Text style={styles.subtitle}>{entry.spot.floorLabel} · {entry.spot.campusArea}</Text>
                <SpotAttributeChips spot={entry.spot} increaseContrast={increaseContrast} />
              </View>
            )}
            {building ? <BuildingSpots
              key={building.id}
              group={building}
              schedules={schedules}
              onOpen={onOpenSpot}
              increaseContrast={increaseContrast}
              selectedFloor={buildingFloor}
              onSelectFloor={onBuildingFloorChange}
              showAll={showAllBuildingSpots}
              onShowAllChange={onShowAllBuildingSpotsChange}
              hideFloorSwitcher={compactBuildingPeek}
            /> : <SpotDetailsContent
              key={entry.spot.id}
              onDirections={deck ? () => {
                collapseToPeek();
                deck.onChoose(true);
              } : undefined}
              spot={entry.spot}
              condition={entry.condition}
              schedule={entry.schedule}
              nowMs={nowMs}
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
  peekSection: {
    paddingBottom: 16,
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
    gap: 4,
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
  badgesRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 6,
  },
  footerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: SPACING.sm,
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
