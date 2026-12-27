import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  FlatList,
  Keyboard,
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
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { BlurView } from "expo-blur";
import * as Haptics from "expo-haptics";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { STUDY_VIBES } from "@/lib/spots/constants";
import { searchFilterOptions } from "@/lib/spots/filterOptions";
import { VibeArtwork } from "./VibeArtwork";
import { createSearchSplit, SEARCH_PILL_HEIGHT, SearchPillSurface } from "./SearchPillSplit";
import { SpotResultCard } from "./BuildingSpots";
import { EmptyMatches, FilterStrip } from "./DiscoveryFilters";
import type { ScheduleEvaluation, SpotFilters, StudySpot, StudyVibe } from "@/lib/spots/types";
import { useAccessibilityPreferences } from "../hooks/useAccessibilityPreferences";
import { COLORS, RADII, SPACING, TYPE } from "../theme";

const VELOCITY_PROJECTION_MS = 180;
const BASE_MINIMIZED_CARD_HEIGHT = 68;
const DEFAULT_EXPANDED_CARD_HEIGHT = 384;
const FLOATING_HORIZONTAL_INSET = 12;
const MINIMIZED_CARD_RADIUS = 34;
const SEARCH_PILL_FILL = "rgba(255, 255, 255, 0.09)";

export function getWelcomeCardBottomOffset(bottomInset: number): number {
  return Math.max(12, bottomInset > 0 ? bottomInset - 10 : 12);
}

export function getWelcomeMinimizedVisibleHeight(bottomInset: number): number {
  return getWelcomeCardBottomOffset(bottomInset) + BASE_MINIMIZED_CARD_HEIGHT;
}

type WelcomeCardProps = {
  filters: SpotFilters;
  matches: StudySpot[];
  schedules: Map<string, ScheduleEvaluation>;
  countMatches: (filters: SpotFilters) => number;
  onOpenSpot: (id: string) => void;
  activeFilterCount: number;
  headerBottom: number | null;
  visibleHeight: Animated.Value;
  collapseSignal?: number;
  onChangeFilters: (next: SpotFilters) => void;
  onOpenAllFilters: () => void;
  onStartDeck: (nextFilters?: SpotFilters) => void;
  onPeekHeightChange?: (height: number) => void;
  onExpandedChange?: (expanded: boolean) => void;
};

export function WelcomeCard({
  filters,
  matches,
  schedules,
  countMatches,
  onOpenSpot,
  activeFilterCount,
  headerBottom,
  visibleHeight,
  collapseSignal = 0,
  onChangeFilters,
  onOpenAllFilters,
  onStartDeck,
  onPeekHeightChange,
  onExpandedChange,
}: WelcomeCardProps) {
  const matchCount = matches.length;
  const query = filters.searchQuery.trim();
  const suggestions = query.length >= 2
    ? searchFilterOptions(query).filter(option => option.category !== "Occupancy" && !option.isActive(filters)).slice(0, 3)
    : [];
  const { width: screenWidth, height: windowHeight, fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { reduceMotion, reduceTransparency, increaseContrast } =
    useAccessibilityPreferences();

  const [isExpanded, setIsExpanded] = useState(matchCount === 0);
  useEffect(() => {
    if (!matchCount) setIsExpanded(true);
  }, [matchCount]);
  const [searchSize, setSearchSize] = useState(SEARCH_PILL_HEIGHT);
  const [isInputFocused, setIsInputFocused] = useState(false);
  const [isSearchMode, setIsSearchMode] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [measuredTopHeight, setMeasuredTopHeight] = useState(
    BASE_MINIMIZED_CARD_HEIGHT,
  );
  const [measuredBodyHeight, setMeasuredBodyHeight] = useState(0);
  const [isScrolledFromTop, setIsScrolledFromTop] = useState(false);
  const layoutHeightRef = useRef(windowHeight);
  if (keyboardHeight === 0) layoutHeightRef.current = windowHeight;
  const screenHeight = Math.max(windowHeight, layoutHeightRef.current);

  const inputRef = useRef<React.ComponentRef<typeof TextInput> | null>(null);
  const scrollViewRef = useRef<React.ComponentRef<typeof ScrollView> | null>(
    null,
  );
  const resultsListRef = useRef<React.ComponentRef<typeof FlatList<StudySpot>> | null>(
    null,
  );

  const restingBottom = getWelcomeCardBottomOffset(insets.bottom);
  // Keep the sheet docked; the keyboard may cover the lower results.
  const overlayKeyboardHeight = Platform.OS === "ios" ? keyboardHeight : 0;
  const activeBottom = isExpanded || isSearchMode ? 0 : restingBottom;
  const effectiveHeaderBottom = headerBottom ?? insets.top + 98;
  const maxCardHeight = Math.max(
    measuredTopHeight + 120,
    screenHeight - effectiveHeaderBottom - activeBottom - 12,
  );
  const searchFullHeight = Math.max(
    measuredTopHeight + 120,
    screenHeight - effectiveHeaderBottom - 8,
  );

  const targetExpandedHeight = Math.min(
    measuredBodyHeight > 0
      ? Math.max(measuredTopHeight + 200, measuredTopHeight + measuredBodyHeight)
      : DEFAULT_EXPANDED_CARD_HEIGHT,
    maxCardHeight,
  );

  const minimizedHeight = measuredTopHeight;
  const expandedHeight = Math.max(minimizedHeight + 48, targetExpandedHeight);

  const cardHeight = useRef(
    new Animated.Value(BASE_MINIMIZED_CARD_HEIGHT),
  ).current;

  const currentCardHeightRef = useRef(BASE_MINIMIZED_CARD_HEIGHT);
  const dragStartHeightRef = useRef(BASE_MINIMIZED_CARD_HEIGHT);
  const minimizedHeightRef = useRef(minimizedHeight);
  const expandedHeightRef = useRef(expandedHeight);
  const searchFullHeightRef = useRef(searchFullHeight);
  const isExpandedRef = useRef(isExpanded);
  const isSearchModeRef = useRef(isSearchMode);
  const reduceMotionRef = useRef(reduceMotion);
  const scrollOffsetYRef = useRef(0);
  const isScrolledFromTopRef = useRef(false);
  const activeDragSourceRef = useRef<"top" | "scroll" | null>(null);

  minimizedHeightRef.current = minimizedHeight;
  expandedHeightRef.current = expandedHeight;
  searchFullHeightRef.current = searchFullHeight;
  isExpandedRef.current = isExpanded;
  isSearchModeRef.current = isSearchMode;
  reduceMotionRef.current = reduceMotion;

  useEffect(() => {
    onPeekHeightChange?.(restingBottom + minimizedHeight);
  }, [restingBottom, minimizedHeight, onPeekHeightChange]);

  useEffect(() => {
    onExpandedChange?.(isExpanded || isSearchMode);
  }, [isExpanded, isSearchMode, onExpandedChange]);

  const getDockBottomForHeight = useCallback(
    (height: number) => {
      const minH = minimizedHeightRef.current;
      const maxH = Math.max(minH + 1, expandedHeightRef.current);
      const t = Math.max(0, Math.min(1, (height - minH) / (maxH - minH)));
      return restingBottom * (1 - t);
    },
    [restingBottom],
  );

  useEffect(() => {
    visibleHeight.setValue(
      currentCardHeightRef.current +
        getDockBottomForHeight(currentCardHeightRef.current),
    );
    const heightSub = cardHeight.addListener(({ value }) => {
      currentCardHeightRef.current = value;
      visibleHeight.setValue(value + getDockBottomForHeight(value));
    });
    return () => {
      cardHeight.removeListener(heightSub);
    };
  }, [cardHeight, visibleHeight, getDockBottomForHeight]);

  const animateHeightTo = useCallback(
    (target: number) => {
      if (reduceMotionRef.current) {
        Animated.timing(cardHeight, {
          toValue: target,
          duration: 140,
          useNativeDriver: false,
        }).start();
        return;
      }
      Animated.spring(cardHeight, {
        toValue: target,
        useNativeDriver: false,
        damping: 26,
        stiffness: 260,
        mass: 0.9,
      }).start();
    },
    [cardHeight],
  );

  useEffect(() => {
    if (activeDragSourceRef.current !== null) return;
    animateHeightTo(
      isSearchMode
        ? searchFullHeight
        : isExpanded
          ? expandedHeight
          : minimizedHeight,
    );
  }, [
    isSearchMode,
    isExpanded,
    searchFullHeight,
    expandedHeight,
    minimizedHeight,
    animateHeightTo,
  ]);

  useEffect(() => {
    const showEvent =
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent =
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";

    const showSub = Keyboard.addListener(showEvent, (event) => {
      setKeyboardHeight(event.endCoordinates?.height ?? 0);
    });

    const hideSub = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const resetListScroll = useCallback(() => {
    scrollOffsetYRef.current = 0;
    isScrolledFromTopRef.current = false;
    setIsScrolledFromTop(false);
    scrollViewRef.current?.scrollTo({ y: 0, animated: false });
    resultsListRef.current?.scrollToOffset({ offset: 0, animated: false });
  }, []);

  const enterSearchMode = useCallback(() => {
    if (!isSearchModeRef.current) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    setIsSearchMode(true);
    setIsExpanded(true);
    animateHeightTo(searchFullHeightRef.current);
  }, [animateHeightTo]);

  const exitSearchMode = useCallback(
    (nextExpanded: boolean) => {
      Keyboard.dismiss();
      inputRef.current?.blur();
      setIsInputFocused(false);
      setIsSearchMode(false);
      if (!nextExpanded) resetListScroll();
      setIsExpanded(nextExpanded);
      animateHeightTo(
        nextExpanded ? expandedHeightRef.current : minimizedHeightRef.current,
      );
    },
    [animateHeightTo, resetListScroll],
  );

  const seenCollapse = useRef(collapseSignal);
  useEffect(() => {
    if (seenCollapse.current !== collapseSignal) {
      seenCollapse.current = collapseSignal;
      exitSearchMode(false);
    }
  }, [collapseSignal, exitSearchMode]);

  const setExpandedState = useCallback(
    (nextExpanded: boolean) => {
      if (isSearchModeRef.current) {
        if (nextExpanded !== isExpandedRef.current || !nextExpanded) {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        }
        exitSearchMode(nextExpanded);
        return;
      }
      if (nextExpanded !== isExpandedRef.current) {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      }
      if (!nextExpanded) {
        Keyboard.dismiss();
        inputRef.current?.blur();
        setIsInputFocused(false);
        resetListScroll();
      }
      setIsExpanded(nextExpanded);
      animateHeightTo(
        nextExpanded ? expandedHeightRef.current : minimizedHeightRef.current,
      );
    },
    [animateHeightTo, exitSearchMode, resetListScroll],
  );

  const createPanCallbacks = (source: "top" | "scroll") => ({
    onPanResponderGrant: () => {
      if (activeDragSourceRef.current !== null) return;
      activeDragSourceRef.current = source;
      dragStartHeightRef.current = currentCardHeightRef.current;
      cardHeight.stopAnimation((value) => {
        dragStartHeightRef.current = value;
        currentCardHeightRef.current = value;
      });
    },
    onPanResponderMove: (_: unknown, gesture: PanResponderGestureState) => {
      if (activeDragSourceRef.current !== source) return;
      const minH = minimizedHeightRef.current;
      const maxH = isSearchModeRef.current
        ? searchFullHeightRef.current
        : expandedHeightRef.current;
      const raw = dragStartHeightRef.current - gesture.dy;
      const clamped =
        raw < minH
          ? minH - Math.min(10, (minH - raw) * 0.2)
          : Math.min(maxH + 18, raw);
      currentCardHeightRef.current = clamped;
      cardHeight.setValue(clamped);
    },
    onPanResponderRelease: (_: unknown, gesture: PanResponderGestureState) => {
      if (activeDragSourceRef.current !== source) return;
      activeDragSourceRef.current = null;

      const minH = minimizedHeightRef.current;
      const expandedH = expandedHeightRef.current;
      const projected =
        currentCardHeightRef.current - gesture.vy * VELOCITY_PROJECTION_MS;

      if (isSearchModeRef.current) {
        const fullH = searchFullHeightRef.current;
        const stayInSearch =
          gesture.vy < -0.35 ||
          (gesture.vy <= 0.35 && projected >= (expandedH + fullH) / 2);
        if (stayInSearch) {
          animateHeightTo(fullH);
          return;
        }
        const shouldExpand =
          gesture.vy < -0.35 ||
          (gesture.vy <= 0.35 && projected >= (minH + expandedH) / 2);
        setExpandedState(shouldExpand);
        return;
      }

      const midpoint = (minH + expandedH) / 2;
      const shouldExpand =
        gesture.vy < -0.35 ||
        (gesture.vy <= 0.35 && projected >= midpoint);

      setExpandedState(shouldExpand);
    },
    onPanResponderTerminate: () => {
      if (activeDragSourceRef.current !== source) return;
      activeDragSourceRef.current = null;
      animateHeightTo(
        isSearchModeRef.current
          ? searchFullHeightRef.current
          : isExpandedRef.current
            ? expandedHeightRef.current
            : minimizedHeightRef.current,
      );
    },
    onPanResponderTerminationRequest: () => false,
    onShouldBlockNativeResponder: () => true,
  });

  const topPanResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, gesture) =>
        activeDragSourceRef.current === null &&
        Math.abs(gesture.dy) > 6 &&
        Math.abs(gesture.dy) > Math.abs(gesture.dx),
      ...createPanCallbacks("top"),
    }),
  ).current;

  const scrollPanResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, gesture) =>
        activeDragSourceRef.current === null &&
        isExpandedRef.current &&
        scrollOffsetYRef.current <= 1.5 &&
        gesture.dy > 6 &&
        Math.abs(gesture.dy) > Math.abs(gesture.dx),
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

  const handleTopLayout = useCallback((event: LayoutChangeEvent) => {
    const nextHeight = Math.ceil(event.nativeEvent.layout.height);
    setMeasuredTopHeight((prev) =>
      Math.abs(prev - nextHeight) > 1 ? nextHeight : prev,
    );
  }, []);

  const handleBodyContentLayout = useCallback((event: LayoutChangeEvent) => {
    const nextHeight = Math.ceil(event.nativeEvent.layout.height);
    setMeasuredBodyHeight((prev) =>
      Math.abs(prev - nextHeight) > 2 ? nextHeight : prev,
    );
  }, []);

  const handleSelectVibe = (vibeId: StudyVibe) => {
    Haptics.selectionAsync().catch(() => {});
    Keyboard.dismiss();
    const nextFilters: SpotFilters = {
      ...filters,
      vibe: vibeId,
    };
    onChangeFilters(nextFilters);
    onStartDeck(nextFilters);
  };

  const handleSearchChange = (searchQuery: string) => {
    scrollViewRef.current?.scrollTo({ y: 0, animated: false });
    resultsListRef.current?.scrollToOffset({ offset: 0, animated: false });
    onChangeFilters({ ...filters, searchQuery });
  };

  const handleFocusInput = () => {
    setIsInputFocused(true);
    enterSearchMode();
  };

  const handleBlurInput = () => {
    setIsInputFocused(false);
  };

  const contentRevealOpacity = cardHeight.interpolate({
    inputRange: [minimizedHeight, Math.min(expandedHeight, minimizedHeight + 36)],
    outputRange: [0, 1],
    extrapolate: "clamp",
  });
  const split = useMemo(
    () => createSearchSplit(cardHeight, minimizedHeight, expandedHeight, searchSize, reduceMotion),
    [cardHeight, minimizedHeight, expandedHeight, searchSize, reduceMotion],
  );

  const isRegularWidth = screenWidth >= 680;
  const tabletWidth = Math.min(440, Math.max(320, screenWidth - 32));
  const useGlassChrome = Platform.OS === "ios" && !reduceTransparency;
  const dividerColor = increaseContrast
    ? COLORS.separatorHighContrast
    : COLORS.separator;

  const dockHeight = Math.max(minimizedHeight + 1, expandedHeight);
  const hasRoundedScreenCorners = insets.bottom > 0;
  const minimizedRadius = Math.min(
    MINIMIZED_CARD_RADIUS,
    Math.round(minimizedHeight / 2),
  );
  const fullBottomRadius = hasRoundedScreenCorners
    ? Math.max(RADII.sheet, 44) + FLOATING_HORIZONTAL_INSET
    : 0;

  const dockBottomOffset = cardHeight.interpolate({
    inputRange: [minimizedHeight, dockHeight],
    outputRange: [restingBottom, 0],
    extrapolate: "clamp",
  });
  const cardBottom = dockBottomOffset;
  const cardHorizontalInset = cardHeight.interpolate({
    inputRange: [minimizedHeight, dockHeight],
    outputRange: [FLOATING_HORIZONTAL_INSET, 0],
    extrapolate: "clamp",
  });
  // Keep the same inset from the card edges in every detent so the search
  // row and filter button grow with the card as its side margins collapse.
  const contentHorizontalPadding = isRegularWidth ? SPACING.lg : SPACING.md;
  const cardTopRadius = cardHeight.interpolate({
    inputRange: [minimizedHeight, dockHeight],
    outputRange: [minimizedRadius, RADII.sheet],
    extrapolate: "clamp",
  });
  const cardBottomRadius = cardHeight.interpolate({
    inputRange: [minimizedHeight, dockHeight],
    outputRange: [minimizedRadius, fullBottomRadius],
    extrapolate: "clamp",
  });
  const showSearchResults = isSearchMode || query.length > 0;
  const bodyBottomPadding =
    Math.max(insets.bottom, SPACING.lg) +
    (isSearchMode ? overlayKeyboardHeight : 0);
  const resultCompact = screenHeight < 700 || fontScale >= 1.3;

  return (
    <View style={[StyleSheet.absoluteFill, styles.layer]} pointerEvents="box-none">
      <Animated.View
        pointerEvents="auto"
        style={[
          styles.card,
          isRegularWidth
            ? {
                left: 16,
                right: undefined,
                width: tabletWidth,
              }
            : {
                left: cardHorizontalInset,
                right: cardHorizontalInset,
              },
          {
            bottom: cardBottom,
            height: cardHeight,
            borderTopLeftRadius: cardTopRadius,
            borderTopRightRadius: cardTopRadius,
            borderBottomLeftRadius: cardBottomRadius,
            borderBottomRightRadius: cardBottomRadius,
            backgroundColor: useGlassChrome
              ? "transparent"
              : COLORS.surfaceGrouped,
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

        {/* Minimized / pinned top section: grabber + search pill */}
        <Animated.View
          {...topPanResponder.panHandlers}
          onLayout={handleTopLayout}
          style={[
            styles.topSection,
            { paddingHorizontal: contentHorizontalPadding },
            isExpanded && {
              borderBottomWidth: StyleSheet.hairlineWidth,
              borderBottomColor: dividerColor,
            },
          ]}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              isSearchMode
                ? "Exit search"
                : isExpanded
                  ? "Minimize welcome card"
                  : "Pull up to search spots by vibe"
            }
            accessibilityHint="Double tap or drag vertically to resize"
            hitSlop={{ top: 12, bottom: 2, left: 80, right: 80 }}
            onPress={() => {
              if (isSearchMode) {
                exitSearchMode(true);
                return;
              }
              setExpandedState(!isExpanded);
            }}
            style={styles.handleWrap}
          >
            <View style={styles.handle} />
          </Pressable>

          <View style={styles.searchRow}>
            <SearchPillSurface split={split} focused={isInputFocused} />
            <View
              onLayout={event => setSearchSize(event.nativeEvent.layout.height)}
              style={styles.searchPill}
            >
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.searchOutline,
                  isInputFocused && styles.searchPillFocused,
                  increaseContrast && styles.searchPillHighContrast,
                  { opacity: split.trailingOpacity },
                ]}
              />
              <View style={styles.searchInputArea}>
                <Ionicons
                  name="search"
                  size={16}
                  color={isInputFocused ? COLORS.brandGlow : COLORS.textMuted}
                  style={styles.searchIcon}
                />
                <TextInput
                  ref={inputRef}
                  value={filters.searchQuery}
                  onChangeText={handleSearchChange}
                  onFocus={handleFocusInput}
                  onBlur={handleBlurInput}
                  onSubmitEditing={() => {
                    Keyboard.dismiss();
                    if (query && matches.length === 1) onOpenSpot(matches[0].id);
                  }}
                  placeholder="SpartanStudy"
                  placeholderTextColor={COLORS.textMuted}
                  style={styles.searchInput}
                  returnKeyType="search"
                  clearButtonMode="never"
                  autoCorrect={false}
                  autoCapitalize="none"
                  accessibilityLabel="Search study spots by name, building, or area"
                />
                {!isInputFocused && (
                  <Pressable
                    accessibilityRole="search"
                    accessibilityLabel="Search study spots by name, building, or area"
                    accessibilityHint="Tap to search, or drag vertically to resize the card"
                    hitSlop={{ left: 14, top: 6, bottom: 6 }}
                    onPress={() => inputRef.current?.focus()}
                    style={StyleSheet.absoluteFill}
                  />
                )}
              </View>
              {filters.searchQuery.length > 0 ? (
                <Animated.View style={{ opacity: split.trailingOpacity }}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Clear search"
                    hitSlop={10}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      handleSearchChange("");
                    }}
                    style={styles.clearBtn}
                  >
                    <Ionicons name="close-circle" size={18} color={COLORS.textMuted} />
                  </Pressable>
                </Animated.View>
              ) : null}
              {isSearchMode ? (
                <Animated.View style={{ opacity: split.trailingOpacity }}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Done searching"
                    hitSlop={8}
                    onPress={() => {
                      exitSearchMode(true);
                    }}
                    style={styles.doneBtn}
                  >
                    <Text style={styles.doneBtnText}>Done</Text>
                  </Pressable>
                </Animated.View>
              ) : !isInputFocused && activeFilterCount > 0 && screenWidth >= 365 && fontScale < 1.25 ? (
                <Animated.View style={{ opacity: split.trailingOpacity }}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${activeFilterCount} active filters, ${matchCount} matching spots. Tap to view`}
                    hitSlop={6}
                    onPress={() => setExpandedState(true)}
                    style={styles.activePillBadge}
                  >
                    <View style={styles.activeDot} />
                    <Text style={styles.activePillBadgeText}>
                      {matchCount} {matchCount === 1 ? "spot" : "spots"}
                    </Text>
                  </Pressable>
                </Animated.View>
              ) : null}
            </View>

            <Animated.View
              pointerEvents={isExpanded ? "auto" : "none"}
              accessibilityElementsHidden={!isExpanded}
              importantForAccessibility={
                isExpanded ? "auto" : "no-hide-descendants"
              }
              style={[styles.filterSlot, { width: split.slotWidth }]}
            >
              <Animated.View style={{ opacity: split.filterOpacity, transform: split.transform }}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={
                    activeFilterCount > 0
                      ? `Open all filters, ${activeFilterCount} active`
                      : "Open all filters"
                  }
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    Keyboard.dismiss();
                    onOpenAllFilters();
                  }}
                  style={({ pressed }) => [pressed && styles.tilePressed]}
                >
                  <View
                    style={[
                      styles.filterCircleBtn,
                      { width: searchSize, height: searchSize },
                      activeFilterCount > 0 && styles.filterCircleBtnActive,
                      increaseContrast && activeFilterCount === 0 && styles.searchPillHighContrast,
                    ]}
                  >
                    <Ionicons
                      name="options-outline"
                      size={19}
                      color={activeFilterCount > 0 ? COLORS.brandGlow : COLORS.textPrimary}
                    />
                  </View>
                </Pressable>
              </Animated.View>
            </Animated.View>
          </View>
        </Animated.View>

        {/* Search results and discovery share the same set of applied filters. */}
        <Animated.View
          {...scrollPanResponder.panHandlers}
          pointerEvents={isExpanded ? "auto" : "none"}
          accessibilityElementsHidden={!isExpanded}
          importantForAccessibility={isExpanded ? "auto" : "no-hide-descendants"}
          style={[styles.bodyWrap, { opacity: contentRevealOpacity }]}
        >
          {showSearchResults ? (
            <FlatList
              ref={resultsListRef}
              data={matches}
              keyExtractor={spot => spot.id}
              scrollEnabled={isExpanded}
              bounces={isScrolledFromTop}
              overScrollMode={isScrolledFromTop ? "auto" : "never"}
              scrollEventThrottle={16}
              onScroll={handleScroll}
              showsVerticalScrollIndicator={isExpanded}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              style={styles.scrollView}
              contentContainerStyle={[
                styles.bodyContent,
                styles.resultsContent,
                {
                  paddingHorizontal: contentHorizontalPadding,
                  paddingBottom: bodyBottomPadding,
                },
              ]}
              ListHeaderComponent={
                <View style={styles.vibeSection}>
                  <FilterStrip filters={filters} onChangeFilters={onChangeFilters} />
                  {!!suggestions.length && (
                    <ScrollView horizontal showsHorizontalScrollIndicator={false}
                      keyboardShouldPersistTaps="handled" contentContainerStyle={styles.suggestions}>
                      {suggestions.map(option => (
                        <Pressable key={option.id} accessibilityRole="button"
                          accessibilityLabel={`Replace search with filter, ${option.category}, ${option.label}`}
                          onPress={() => {
                            onChangeFilters(option.toggle({ ...filters, searchQuery: "" }));
                          }}
                          style={({ pressed }) => [styles.suggestion, pressed && styles.tilePressed]}>
                          <Ionicons name="add-circle-outline" size={18} color={COLORS.brandGlow} />
                          <Text style={styles.footerSecondaryText}>{option.category} · {option.label}</Text>
                        </Pressable>
                      ))}
                    </ScrollView>
                  )}
                  {!matchCount && <EmptyMatches filters={filters} onChangeFilters={onChangeFilters} />}
                  {matchCount > 0 && (
                    <Text style={styles.summary} accessibilityLiveRegion="polite">
                      {matchCount} {matchCount === 1 ? "spot" : "spots"}
                    </Text>
                  )}
                </View>
              }
              renderItem={({ item: spot }) => (
                <SpotResultCard
                  spot={spot}
                  schedule={schedules.get(spot.id)}
                  onOpen={id => {
                    Keyboard.dismiss();
                    onOpenSpot(id);
                  }}
                  increaseContrast={increaseContrast}
                  compact={resultCompact}
                />
              )}
            />
          ) : (
            <ScrollView
              ref={scrollViewRef}
              scrollEnabled={isExpanded}
              bounces={isScrolledFromTop}
              overScrollMode={isScrolledFromTop ? "auto" : "never"}
              scrollEventThrottle={16}
              onScroll={handleScroll}
              showsVerticalScrollIndicator={isExpanded}
              keyboardShouldPersistTaps="handled"
              style={styles.scrollView}
            >
              <Animated.View
                onLayout={handleBodyContentLayout}
                style={[
                  styles.bodyContent,
                  {
                    paddingHorizontal: contentHorizontalPadding,
                    paddingBottom: bodyBottomPadding,
                  },
                ]}
              >
                <View style={styles.vibeSection}>
                  <FilterStrip filters={filters} onChangeFilters={onChangeFilters} />
                  {!matchCount && <EmptyMatches filters={filters} onChangeFilters={onChangeFilters} />}
                  <Text style={styles.welcomeTitle} accessibilityRole="header">How are we studying?</Text>
                  <View style={styles.vibeGrid}>
                    {STUDY_VIBES.map(vibe => {
                      const active = filters.vibe === vibe.id;
                      const count = countMatches({ ...filters, vibe: vibe.id });
                      return (
                        <Pressable key={vibe.id} accessibilityRole="button"
                          accessibilityState={{ selected: active, disabled: !count }}
                          accessibilityLabel={`${vibe.label}, ${vibe.description}, ${count} matches`}
                          disabled={!count} onPress={() => handleSelectVibe(vibe.id)}
                          style={({ pressed }) => [
                            styles.vibeTile,
                            fontScale >= 1.35 && styles.vibeTileWide,
                            active && styles.vibeTileActive,
                            increaseContrast && !active && styles.vibeTileHighContrast,
                            !count && styles.unavailable,
                            pressed && styles.tilePressed,
                          ]}>
                          <View style={styles.vibeTileTop}>
                            <VibeArtwork vibe={vibe.id} size={screenWidth < 350 ? 46 : 56} />
                            <Text style={styles.count}>
                              {active && <Ionicons name="checkmark-circle" size={14} color={COLORS.brandGlow} />}
                              {active ? " " : ""}{count} {count === 1 ? "spot" : "spots"}
                            </Text>
                          </View>
                          <Text style={styles.vibeLabel}>{vibe.label}</Text>
                          <Text style={styles.vibeDescription}>{vibe.description}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  {matchCount > 0 && (
                    <Pressable accessibilityRole="button"
                      onPress={() => { Keyboard.dismiss(); onStartDeck(); }}
                      style={({ pressed }) => [styles.footerPrimaryBtn, pressed && styles.tilePressed]}>
                      <Ionicons name="albums-outline" size={18} color={COLORS.brandInkOnAccent} />
                      <Text style={styles.footerPrimaryText}>
                        Browse {matchCount} {matchCount === 1 ? "spot" : "spots"} as cards
                      </Text>
                    </Pressable>
                  )}
                  <Text style={styles.summary}>Check hours and access before you go.</Text>
                </View>
              </Animated.View>
            </ScrollView>
          )}
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  layer: {
    zIndex: 25,
  },
  card: {
    position: "absolute",
    overflow: "hidden",
    ...Platform.select({
      ios: {
        shadowColor: "#000000",
        shadowOpacity: 0.4,
        shadowRadius: 18,
        shadowOffset: { width: 0, height: -4 },
      },
      android: { elevation: 14 },
    }),
  },
  topSection: {
    paddingTop: SPACING.md,
    paddingBottom: SPACING.md,
    overflow: "visible",
  },
  handleWrap: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: SPACING.md,
    zIndex: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: "rgba(235, 235, 245, 0.34)",
  },
  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    overflow: "visible",
  },
  filterSlot: {
    alignItems: "flex-end",
  },
  searchPill: {
    flex: 1,
    minWidth: 0,
    minHeight: SEARCH_PILL_HEIGHT,
    borderRadius: RADII.pill,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    overflow: "hidden",
  },
  searchOutline: {
    ...StyleSheet.absoluteFill,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  filterCircleBtn: {
    borderRadius: RADII.pill,
    backgroundColor: SEARCH_PILL_FILL,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    alignItems: "center",
    justifyContent: "center",
  },
  filterCircleBtnActive: {
    backgroundColor: COLORS.accentTint,
    borderColor: "rgba(48, 209, 88, 0.38)",
  },
  searchPillFocused: {
    borderColor: COLORS.accent,
  },
  searchPillHighContrast: {
    borderColor: COLORS.separatorHighContrast,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInputArea: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "stretch",
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    fontSize: 15,
    color: COLORS.textPrimary,
    paddingVertical: 10,
  },
  clearBtn: {
    paddingLeft: 8,
    minHeight: 36,
    justifyContent: "center",
  },
  doneBtn: {
    paddingLeft: 10,
    minHeight: 36,
    justifyContent: "center",
  },
  doneBtnText: {
    ...TYPE.subheadEmphasized,
    color: COLORS.brandGlow,
  },
  activePillBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: COLORS.accentTint,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(48, 209, 88, 0.38)",
    borderRadius: RADII.pill,
    paddingHorizontal: 9,
    paddingVertical: 4,
    marginLeft: 8,
  },
  activeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.brandGlow,
  },
  activePillBadgeText: {
    ...TYPE.caption1,
    color: COLORS.statusOpenText,
    fontWeight: "600",
  },
  bodyWrap: {
    flex: 1,
    backgroundColor: "transparent",
  },
  scrollView: {
    flex: 1,
  },
  bodyContent: {
    paddingTop: SPACING.md,
  },
  resultsContent: {
    gap: 10,
  },
  vibeSection: {
    gap: SPACING.md,
  },
  welcomeTitle: {
    ...TYPE.title3,
    color: COLORS.textPrimary,
  },
  summary: { ...TYPE.footnote, color: COLORS.textMuted },
  suggestions: { gap: 8 },
  suggestion: { flexDirection: "row", alignItems: "center", minHeight: 44, borderRadius: RADII.pill, paddingHorizontal: 12, gap: 6, backgroundColor: COLORS.surfaceControl },
  count: { ...TYPE.caption1, color: COLORS.textSecondary, flexShrink: 1 },
  unavailable: { opacity: 0.6 },
  vibeTileWide: { flexBasis: "100%" },
  vibeGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  vibeTile: {
    flexGrow: 1,
    flexBasis: "46%",
    minHeight: 118,
    borderRadius: RADII.lg,
    backgroundColor: COLORS.surfaceControl,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    paddingHorizontal: 12,
    paddingTop: 6,
    paddingBottom: 12,
    gap: 2,
    justifyContent: "space-between",
  },
  vibeTileActive: {
    backgroundColor: COLORS.brandForestSurface,
    borderColor: COLORS.accent,
    borderWidth: 1.5,
  },
  vibeTileHighContrast: {
    borderColor: COLORS.separatorHighContrast,
  },
  tilePressed: {
    opacity: 0.86,
    transform: [{ scale: 0.98 }],
  },
  vibeTileTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    justifyContent: "space-between",
  },
  vibeLabel: {
    ...TYPE.calloutEmphasized,
    color: COLORS.textPrimary,
  },
  vibeDescription: {
    ...TYPE.footnote,
    color: COLORS.textSecondary,
  },
  footerSecondaryText: {
    ...TYPE.footnoteEmphasized,
    color: COLORS.textPrimary,
  },
  footerPrimaryBtn: {
    flexDirection: "row",
    gap: 8,
    minHeight: 48,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.accent,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
  },
  footerPrimaryText: {
    ...TYPE.calloutEmphasized,
    flexShrink: 1,
    color: COLORS.brandInkOnAccent,
  },
});
