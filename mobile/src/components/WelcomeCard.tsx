import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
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
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { DEFAULT_FILTERS, STUDY_VIBES } from "@/lib/spots/constants";
import {
  type FilterOptionItem,
  getActiveFilterChips,
} from "@/lib/spots/filterOptions";
import type { SpotFilters, StudyVibe } from "@/lib/spots/types";
import { useAccessibilityPreferences } from "../hooks/useAccessibilityPreferences";
import { COLORS, RADII, SPACING, TYPE } from "../theme";

const VELOCITY_PROJECTION_MS = 180;
const BASE_MINIMIZED_CARD_HEIGHT = 68;
const DEFAULT_EXPANDED_CARD_HEIGHT = 384;
const FLOATING_HORIZONTAL_INSET = 12;
const MINIMIZED_CARD_RADIUS = 34;

export function getWelcomeCardBottomOffset(bottomInset: number): number {
  return Math.max(12, bottomInset > 0 ? bottomInset - 10 : 12);
}

export function getWelcomeMinimizedVisibleHeight(bottomInset: number): number {
  return getWelcomeCardBottomOffset(bottomInset) + BASE_MINIMIZED_CARD_HEIGHT;
}

type WelcomeCardProps = {
  filters: SpotFilters;
  matchCount: number;
  activeFilterCount: number;
  headerBottom: number | null;
  visibleHeight: Animated.Value;
  collapseSignal?: number;
  onChangeFilters: (next: SpotFilters) => void;
  onOpenAllFilters: () => void;
  onStartDeck: () => void;
  onReview: () => void;
  savedCount: number;
  onPeekHeightChange?: (height: number) => void;
  onExpandedChange?: (expanded: boolean) => void;
};

export function WelcomeCard({
  filters,
  matchCount,
  activeFilterCount,
  headerBottom,
  visibleHeight,
  collapseSignal = 0,
  onChangeFilters,
  onOpenAllFilters,
  onStartDeck,
  onReview,
  savedCount,
  onPeekHeightChange,
  onExpandedChange,
}: WelcomeCardProps) {
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { reduceMotion, reduceTransparency, increaseContrast } =
    useAccessibilityPreferences();

  const [isExpanded, setIsExpanded] = useState(false);
  const [isInputFocused, setIsInputFocused] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [keyboardDuration, setKeyboardDuration] = useState(220);
  const [measuredTopHeight, setMeasuredTopHeight] = useState(
    BASE_MINIMIZED_CARD_HEIGHT,
  );
  const [measuredBodyHeight, setMeasuredBodyHeight] = useState(0);
  const [isScrolledFromTop, setIsScrolledFromTop] = useState(false);

  const inputRef = useRef<React.ComponentRef<typeof TextInput> | null>(null);
  const scrollViewRef = useRef<React.ComponentRef<typeof ScrollView> | null>(
    null,
  );

  const restingBottom = getWelcomeCardBottomOffset(insets.bottom);
  const effectiveKeyboardHeight = isInputFocused ? keyboardHeight : 0;
  const keyboardOffset =
    effectiveKeyboardHeight > 0 ? effectiveKeyboardHeight + 8 : 0;
  const activeBottom =
    keyboardOffset > 0 ? keyboardOffset : isExpanded ? 0 : restingBottom;
  const effectiveHeaderBottom = headerBottom ?? insets.top + 98;
  const maxCardHeight = Math.max(
    measuredTopHeight + 120,
    screenHeight - effectiveHeaderBottom - activeBottom - 12,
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
  const keyboardOffsetAnim = useRef(new Animated.Value(0)).current;

  const currentCardHeightRef = useRef(BASE_MINIMIZED_CARD_HEIGHT);
  const currentKeyboardOffsetRef = useRef(0);
  const dragStartHeightRef = useRef(BASE_MINIMIZED_CARD_HEIGHT);
  const minimizedHeightRef = useRef(minimizedHeight);
  const expandedHeightRef = useRef(expandedHeight);
  const isExpandedRef = useRef(isExpanded);
  const isInputFocusedRef = useRef(isInputFocused);
  const reduceMotionRef = useRef(reduceMotion);
  const scrollOffsetYRef = useRef(0);
  const isScrolledFromTopRef = useRef(false);
  const activeDragSourceRef = useRef<"top" | "scroll" | null>(null);

  minimizedHeightRef.current = minimizedHeight;
  expandedHeightRef.current = expandedHeight;
  isExpandedRef.current = isExpanded;
  isInputFocusedRef.current = isInputFocused;
  reduceMotionRef.current = reduceMotion;

  useEffect(() => {
    onPeekHeightChange?.(restingBottom + minimizedHeight);
  }, [restingBottom, minimizedHeight, onPeekHeightChange]);

  useEffect(() => {
    onExpandedChange?.(isExpanded || effectiveKeyboardHeight > 0);
  }, [isExpanded, effectiveKeyboardHeight, onExpandedChange]);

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
        getDockBottomForHeight(currentCardHeightRef.current) +
        currentKeyboardOffsetRef.current,
    );
    const heightSub = cardHeight.addListener(({ value }) => {
      currentCardHeightRef.current = value;
      visibleHeight.setValue(
        value + getDockBottomForHeight(value) + currentKeyboardOffsetRef.current,
      );
    });
    const keyboardSub = keyboardOffsetAnim.addListener(({ value }) => {
      currentKeyboardOffsetRef.current = value;
      visibleHeight.setValue(
        currentCardHeightRef.current +
          getDockBottomForHeight(currentCardHeightRef.current) +
          value,
      );
    });
    return () => {
      cardHeight.removeListener(heightSub);
      keyboardOffsetAnim.removeListener(keyboardSub);
    };
  }, [cardHeight, keyboardOffsetAnim, visibleHeight, getDockBottomForHeight]);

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

  const animateKeyboardOffsetTo = useCallback(
    (target: number, durationMs = 220) => {
      if (reduceMotionRef.current || durationMs <= 0) {
        keyboardOffsetAnim.setValue(target);
        return;
      }
      Animated.timing(keyboardOffsetAnim, {
        toValue: target,
        duration: durationMs,
        useNativeDriver: false,
      }).start();
    },
    [keyboardOffsetAnim],
  );

  useEffect(() => {
    if (activeDragSourceRef.current !== null) return;
    animateHeightTo(isExpanded ? expandedHeight : minimizedHeight);
  }, [isExpanded, expandedHeight, minimizedHeight, animateHeightTo]);

  useEffect(() => {
    animateKeyboardOffsetTo(keyboardOffset, keyboardDuration);
  }, [keyboardOffset, keyboardDuration, animateKeyboardOffsetTo]);

  useEffect(() => {
    const showEvent =
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent =
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";

    const showSub = Keyboard.addListener(showEvent, (event) => {
      setKeyboardHeight(event.endCoordinates?.height ?? 0);
      setKeyboardDuration(event.duration ?? 220);
    });

    const hideSub = Keyboard.addListener(hideEvent, (event) => {
      setKeyboardHeight(0);
      setKeyboardDuration(event.duration ?? 200);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  useEffect(() => {
    if (collapseSignal > 0) {
      Keyboard.dismiss();
      inputRef.current?.blur();
      setIsInputFocused(false);
      setIsExpanded(false);
    }
  }, [collapseSignal]);

  const setExpandedState = useCallback(
    (nextExpanded: boolean) => {
      if (nextExpanded !== isExpandedRef.current) {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      }
      if (!nextExpanded) {
        Keyboard.dismiss();
        inputRef.current?.blur();
        setIsInputFocused(false);
        scrollOffsetYRef.current = 0;
        isScrolledFromTopRef.current = false;
        setIsScrolledFromTop(false);
        scrollViewRef.current?.scrollTo({ y: 0, animated: false });
      }
      setIsExpanded(nextExpanded);
      animateHeightTo(
        nextExpanded ? expandedHeightRef.current : minimizedHeightRef.current,
      );
    },
    [animateHeightTo],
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
      const maxH = expandedHeightRef.current;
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
      const maxH = expandedHeightRef.current;
      const projected =
        currentCardHeightRef.current - gesture.vy * VELOCITY_PROJECTION_MS;
      const midpoint = (minH + maxH) / 2;
      const shouldExpand =
        gesture.vy < -0.35 ||
        (gesture.vy <= 0.35 && projected >= midpoint);

      setExpandedState(shouldExpand);
    },
    onPanResponderTerminate: () => {
      if (activeDragSourceRef.current !== source) return;
      activeDragSourceRef.current = null;
      animateHeightTo(
        isExpandedRef.current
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

  const activeFilterChips = useMemo(
    () => getActiveFilterChips(filters),
    [filters],
  );

  const handleToggleVibe = (vibeId: StudyVibe) => {
    Haptics.selectionAsync().catch(() => {});
    onChangeFilters({
      ...filters,
      vibe: filters.vibe === vibeId ? "all" : vibeId,
    });
  };

  const handleToggleFilterOption = (option: FilterOptionItem) => {
    Haptics.selectionAsync().catch(() => {});
    onChangeFilters(option.toggle(filters));
  };

  const handleSearchChange = (searchQuery: string) => {
    onChangeFilters({ ...filters, searchQuery });
  };

  const handleFocusInput = () => {
    setIsInputFocused(true);
  };

  const handleBlurInput = () => {
    setIsInputFocused(false);
  };

  const handleResetAllFilters = () => {
    Haptics.selectionAsync().catch(() => {});
    onChangeFilters({ ...DEFAULT_FILTERS });
  };

  const contentRevealOpacity = cardHeight.interpolate({
    inputRange: [minimizedHeight, Math.min(expandedHeight, minimizedHeight + 36)],
    outputRange: [0, 1],
    extrapolate: "clamp",
  });

  const isRegularWidth = screenWidth >= 680;
  const tabletWidth = Math.min(440, Math.max(320, screenWidth - 32));
  const useGlassChrome = Platform.OS === "ios" && !reduceTransparency;
  const borderColor = increaseContrast
    ? COLORS.separatorHighContrast
    : COLORS.borderGlass;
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
  const cardBottom = Animated.add(dockBottomOffset, keyboardOffsetAnim);
  const cardHorizontalInset = cardHeight.interpolate({
    inputRange: [minimizedHeight, dockHeight],
    outputRange: [FLOATING_HORIZONTAL_INSET, 0],
    extrapolate: "clamp",
  });
  // Compensate inner padding as cardHorizontalInset shrinks to 0 so content
  // width stays constant and text does not re-wrap during expansion.
  const contentHorizontalPadding = isRegularWidth
    ? SPACING.lg
    : cardHeight.interpolate({
        inputRange: [minimizedHeight, dockHeight],
        outputRange: [SPACING.md, SPACING.md + FLOATING_HORIZONTAL_INSET],
        extrapolate: "clamp",
      });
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
  const cardSideBorderWidth = isRegularWidth
    ? 1
    : cardHeight.interpolate({
        inputRange: [minimizedHeight, dockHeight],
        outputRange: [1, 0],
        extrapolate: "clamp",
      });
  const bodyBottomPadding =
    effectiveKeyboardHeight > 0
      ? SPACING.lg
      : Math.max(insets.bottom, SPACING.lg);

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
            borderLeftWidth: cardSideBorderWidth,
            borderRightWidth: cardSideBorderWidth,
            borderBottomWidth: cardSideBorderWidth,
            borderColor,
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
              isExpanded
                ? "Minimize welcome card"
                : "Pull up to search spots by vibe"
            }
            accessibilityHint="Double tap or drag vertically to resize"
            hitSlop={{ top: 12, bottom: 2, left: 80, right: 80 }}
            onPress={() => setExpandedState(!isExpanded)}
            style={styles.handleWrap}
          >
            <View style={styles.handle} />
          </Pressable>

          <View
            style={[
              styles.searchPill,
              isInputFocused && styles.searchPillFocused,
              increaseContrast && styles.searchPillHighContrast,
            ]}
          >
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
                onSubmitEditing={() => Keyboard.dismiss()}
                placeholder="Search spots"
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
            ) : isInputFocused ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Done searching"
                hitSlop={8}
                onPress={() => {
                  Keyboard.dismiss();
                  inputRef.current?.blur();
                }}
                style={styles.doneBtn}
              >
                <Text style={styles.doneBtnText}>Done</Text>
              </Pressable>
            ) : activeFilterCount > 0 ? (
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
            ) : null}
          </View>
        </Animated.View>

        {/* Expanded body: filter-option search results OR vibe discovery */}
        <Animated.View
          {...scrollPanResponder.panHandlers}
          pointerEvents={isExpanded ? "auto" : "none"}
          accessibilityElementsHidden={!isExpanded}
          importantForAccessibility={isExpanded ? "auto" : "no-hide-descendants"}
          style={[styles.bodyWrap, { opacity: contentRevealOpacity }]}
        >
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
                  <View style={styles.welcomeHeader}>
                    <View style={styles.welcomeTitleCol}>
                      <Text style={styles.welcomeEyebrow}>
                        Welcome to SpartanStudy
                      </Text>
                      <Text style={styles.welcomeTitle}>
                        Search a spot by vibe
                      </Text>
                    </View>

                    <View
                      style={[
                        styles.matchBadge,
                        matchCount === 0 && styles.matchBadgeEmpty,
                      ]}
                    >
                      <Text
                        style={[
                          styles.matchBadgeText,
                          matchCount === 0 && styles.matchBadgeTextEmpty,
                        ]}
                      >
                        {matchCount} {matchCount === 1 ? "spot" : "spots"}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.vibeGrid}>
                    {[STUDY_VIBES.slice(0, 2), STUDY_VIBES.slice(2, 4)].map(
                      (row, rowIdx) => (
                        <View key={rowIdx} style={styles.vibeRow}>
                          {row.map((vibe) => {
                            const active = filters.vibe === vibe.id;
                            return (
                              <Pressable
                                key={vibe.id}
                                accessibilityRole="button"
                                accessibilityState={{ selected: active }}
                                accessibilityLabel={`${vibe.label}, ${vibe.description}`}
                                onPress={() => handleToggleVibe(vibe.id)}
                                style={({ pressed }) => [
                                  styles.vibeTile,
                                  active && styles.vibeTileActive,
                                  increaseContrast &&
                                    !active &&
                                    styles.vibeTileHighContrast,
                                  pressed && styles.tilePressed,
                                ]}
                              >
                                <View style={styles.vibeTileTop}>
                                  <Text style={styles.vibeEmoji}>
                                    {vibe.emoji}
                                  </Text>
                                  {active && (
                                    <Ionicons
                                      name="checkmark-circle"
                                      size={18}
                                      color={COLORS.brandGlow}
                                    />
                                  )}
                                </View>
                                <Text
                                  style={[
                                    styles.vibeLabel,
                                    active && styles.vibeLabelActive,
                                  ]}
                                  numberOfLines={1}
                                >
                                  {vibe.label}
                                </Text>
                                <Text
                                  style={styles.vibeDescription}
                                  numberOfLines={2}
                                >
                                  {vibe.description}
                                </Text>
                              </Pressable>
                            );
                          })}
                        </View>
                      ),
                    )}
                  </View>

                  {activeFilterChips.length > 0 && (
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.activeChipsRow}
                    >
                      {activeFilterChips.map((chip) => (
                        <Pressable
                          key={chip.id}
                          accessibilityRole="button"
                          accessibilityLabel={`Remove filter ${chip.label}`}
                          onPress={() => handleToggleFilterOption(chip)}
                          style={({ pressed }) => [
                            styles.activeChip,
                            pressed && styles.tilePressed,
                          ]}
                        >
                          <Text style={styles.activeChipText}>
                            {chip.emoji
                              ? `${chip.emoji} ${chip.label}`
                              : chip.label}
                          </Text>
                          <Ionicons
                            name="close"
                            size={13}
                            color={COLORS.statusOpenText}
                          />
                        </Pressable>
                      ))}
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Reset all filters"
                        onPress={handleResetAllFilters}
                        style={({ pressed }) => [
                          styles.resetChip,
                          pressed && styles.tilePressed,
                        ]}
                      >
                        <Text style={styles.resetChipText}>Reset all</Text>
                      </Pressable>
                    </ScrollView>
                  )}

                  {savedCount > 0 && (
                    <Pressable accessibilityRole="button" onPress={onReview}
                      style={[styles.footerSecondaryBtn, { flex: 0 }]}>
                      <Ionicons name="bookmark" size={15} color={COLORS.brandGlow} />
                      <Text style={styles.footerSecondaryText}>Shortlist ({savedCount})</Text>
                    </Pressable>
                  )}
                  {matchCount === 0 ? (
                    <View style={styles.footerRow}>
                      {!filters.includeUnknown && (
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => {
                            Haptics.selectionAsync().catch(() => {});
                            onChangeFilters({
                              ...filters,
                              includeUnknown: true,
                            });
                          }}
                          style={({ pressed }) => [
                            styles.footerSecondaryBtn,
                            pressed && styles.tilePressed,
                          ]}
                        >
                          <Text style={styles.footerSecondaryText}>
                            Include unknown
                          </Text>
                        </Pressable>
                      )}
                      <Pressable
                        accessibilityRole="button"
                        onPress={handleResetAllFilters}
                        style={({ pressed }) => [
                          styles.footerPrimaryBtn,
                          pressed && styles.tilePressed,
                        ]}
                      >
                        <Text style={styles.footerPrimaryText}>
                          Reset filters
                        </Text>
                      </Pressable>
                    </View>
                  ) : (
                    <View style={styles.footerRow}>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Open all filters"
                        onPress={() => {
                          Haptics.selectionAsync().catch(() => {});
                          onOpenAllFilters();
                        }}
                        style={({ pressed }) => [
                          styles.footerSecondaryBtn,
                          pressed && styles.tilePressed,
                        ]}
                      >
                        <Ionicons
                          name="options-outline"
                          size={15}
                          color={COLORS.textPrimary}
                        />
                        <Text style={styles.footerSecondaryText}>
                          All filters
                        </Text>
                      </Pressable>

                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Browse ${matchCount} matching ${
                          matchCount === 1 ? "spot" : "spots"
                        } as swipe cards`}
                        onPress={() => {
                          Haptics.selectionAsync().catch(() => {});
                          Keyboard.dismiss();
                          onStartDeck();
                        }}
                        style={({ pressed }) => [
                          styles.footerSecondaryBtn,
                          styles.footerListBtn,
                          pressed && styles.tilePressed,
                        ]}
                      >
                        <Ionicons
                          name="albums-outline"
                          size={15}
                          color={COLORS.brandGlow}
                        />
                        <Text
                          style={[
                            styles.footerSecondaryText,
                            { color: COLORS.brandGlow },
                          ]}
                        >
                          Swipe {matchCount}{" "}
                          {matchCount === 1 ? "spot" : "spots"}
                        </Text>
                      </Pressable>
                    </View>
                  )}
              </View>
            </Animated.View>
          </ScrollView>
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
    borderTopWidth: 1,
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
  searchPill: {
    height: 44,
    borderRadius: RADII.pill,
    backgroundColor: "rgba(255, 255, 255, 0.09)",
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
  },
  searchPillFocused: {
    borderColor: COLORS.accent,
    backgroundColor: "rgba(255, 255, 255, 0.12)",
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
  vibeSection: {
    gap: SPACING.md,
  },
  welcomeHeader: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: SPACING.sm,
  },
  welcomeTitleCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  welcomeEyebrow: {
    ...TYPE.caption1,
    color: COLORS.brandGlow,
    fontWeight: "600",
    letterSpacing: 0.2,
  },
  welcomeTitle: {
    ...TYPE.title3,
    color: COLORS.textPrimary,
  },
  matchBadge: {
    backgroundColor: COLORS.accentTint,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(48, 209, 88, 0.34)",
    borderRadius: RADII.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  matchBadgeEmpty: {
    backgroundColor: COLORS.redTint,
    borderColor: "rgba(255, 69, 58, 0.34)",
  },
  matchBadgeText: {
    ...TYPE.footnoteEmphasized,
    color: COLORS.statusOpenText,
  },
  matchBadgeTextEmpty: {
    color: COLORS.statusClosedText,
  },
  vibeGrid: {
    gap: 10,
  },
  vibeRow: {
    flexDirection: "row",
    gap: 10,
  },
  vibeTile: {
    flex: 1,
    minWidth: 0,
    minHeight: 82,
    borderRadius: RADII.lg,
    backgroundColor: COLORS.surfaceControl,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    padding: 12,
    gap: 4,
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
    justifyContent: "space-between",
  },
  vibeEmoji: {
    fontSize: 20,
    lineHeight: 24,
  },
  vibeLabel: {
    ...TYPE.subheadEmphasized,
    color: COLORS.textPrimary,
  },
  vibeLabelActive: {
    color: COLORS.white,
  },
  vibeDescription: {
    ...TYPE.caption1,
    color: COLORS.textSecondary,
  },
  activeChipsRow: {
    gap: 8,
    paddingVertical: 2,
  },
  activeChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    minHeight: 34,
    backgroundColor: COLORS.accentTint,
    borderWidth: 1,
    borderColor: "rgba(48, 209, 88, 0.36)",
    borderRadius: RADII.pill,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  activeChipText: {
    ...TYPE.footnoteEmphasized,
    color: COLORS.statusOpenText,
  },
  resetChip: {
    justifyContent: "center",
    minHeight: 34,
    backgroundColor: COLORS.surfaceControl,
    borderRadius: RADII.pill,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  resetChipText: {
    ...TYPE.footnoteEmphasized,
    color: COLORS.textSecondary,
  },
  footerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  footerSecondaryBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.surfaceControl,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.borderSubtle,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 12,
  },
  footerListBtn: {
    borderColor: "rgba(81, 229, 130, 0.28)",
  },
  footerSecondaryText: {
    ...TYPE.footnoteEmphasized,
    color: COLORS.textPrimary,
  },
  footerPrimaryBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.accent,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
  },
  footerPrimaryText: {
    ...TYPE.footnoteEmphasized,
    color: COLORS.brandInkOnAccent,
  },
});
