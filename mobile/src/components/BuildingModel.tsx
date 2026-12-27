import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type GestureResponderEvent,
} from "react-native";
import { BlurView } from "expo-blur";
import * as Haptics from "expo-haptics";
import { requireOptionalNativeModule } from "expo";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAccessibilityPreferences } from "../hooks/useAccessibilityPreferences";
import { COLORS, RADII, TYPE } from "../theme";
import {
  SHEET_DISMISSED_HEIGHT,
  getSheetPeekVisibleHeight,
} from "./SpotBottomSheet";
import type {
  BuildingModelSpec,
  loadBuildingScene,
} from "./buildingScene";

const available =
  Platform.OS !== "web" && !!requireOptionalNativeModule("ExpoGL");
type Scene = Awaited<ReturnType<typeof loadBuildingScene>>;

function touch(event: GestureResponderEvent) {
  const [a, b] = event.nativeEvent.touches;
  if (!a) return;
  return {
    x: a.pageX,
    y: a.pageY,
    span: b ? Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY) : 0,
  };
}

export type BuildingMapOverlayProps = {
  model: BuildingModelSpec;
  spotId: string;
  spotIds?: readonly string[];
  floorId?: string | null;
  onFloorChange?: (floorId: string | null) => void;
  hideFloorControls?: boolean;
  interactive: boolean;
  hidden: boolean;
  hideModelDuringDismiss?: boolean;
  headerBottom: number | null;
  sheetPeekHeight: number | null;
  sheetVisibleHeight: Animated.Value;
  blurTargetRef?: React.RefObject<React.ComponentRef<typeof View> | null>;
};

export function BuildingMapOverlay({
  model,
  spotId,
  spotIds,
  floorId,
  onFloorChange,
  hideFloorControls = false,
  interactive,
  hidden,
  hideModelDuringDismiss = false,
  headerBottom,
  sheetPeekHeight,
  sheetVisibleHeight,
  blurTargetRef,
}: BuildingMapOverlayProps) {
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { reduceMotion, reduceTransparency, increaseContrast } =
    useAccessibilityPreferences();
  const reduceMotionRef = useRef(reduceMotion);
  reduceMotionRef.current = reduceMotion;
  const [status, setStatus] = useState<"loading" | "ready" | "failed">(
    "loading",
  );
  const [uncontrolledFloorId, setUncontrolledFloorId] = useState<string | null>(
    null,
  );
  const activeFloorId =
    floorId !== undefined ? floorId : uncontrolledFloorId;
  const [room, setRoom] = useState<string>();
  const [retryCount, setRetryCount] = useState(0);
  const scene = useRef<Scene>(undefined);
  const request = useRef<AbortController | null>(null);
  const tap = useRef<{ x: number; y: number } | undefined>(undefined);
  const last = useRef<ReturnType<typeof touch>>(undefined);
  const wasVisibleRef = useRef(false);
  const latestSheetHeightRef = useRef(SHEET_DISMISSED_HEIGHT);
  const activeSpotIds = spotIds && spotIds.length > 0 ? spotIds : [spotId];
  const activeSpotIdsKey = activeSpotIds.join("|");
  const latestSpotIdsRef = useRef<readonly string[]>(activeSpotIds);
  const activeFloorIdRef = useRef(activeFloorId);
  const lastShownFloorRef = useRef<string | null>(null);
  const roomRef = useRef(room);
  latestSpotIdsRef.current = activeSpotIds;
  activeFloorIdRef.current = activeFloorId;
  roomRef.current = room;
  const activeFloor = model.floors.find((entry) => entry.id === activeFloorId);

  // Keep the GL surface size independent of sheet measurements so detents never reload the model.
  // Use full screen height for the GL surface so scaling/zooming at half-sheet never clips the model.
  const canvasWidth = Math.max(240, Math.round(screenWidth));
  const refCanvasHeight = Math.max(
    220,
    Math.round(Math.min(screenHeight * 0.44, 380)),
  );
  const canvasHeight = Math.max(refCanvasHeight, Math.round(screenHeight));
  const cameraHalfHeight =
    model.baseHalfHeight * (canvasHeight / refCanvasHeight);
  const canvasKey = `${model.key}-${canvasWidth}x${canvasHeight}-${retryCount}`;
  const gestureSize = Math.min(canvasWidth, refCanvasHeight);

  useEffect(() => () => request.current?.abort(), [canvasKey]);
  useEffect(() => {
    scene.current?.setSpot(latestSpotIdsRef.current);
  }, [activeSpotIdsKey]);
  useEffect(() => {
    const nextFloor = model.floors.find((entry) => entry.id === activeFloorId);
    const nextRoom = nextFloor?.featuredRooms?.[0];
    setRoom(nextRoom);
    if (!scene.current || lastShownFloorRef.current === activeFloorId) return;
    lastShownFloorRef.current = activeFloorId;
    scene.current.showFloor(activeFloorId, nextRoom);
  }, [activeFloorId, model]);
  useEffect(() => {
    if (!available || status !== "loading") return;
    const timeout = setTimeout(() => {
      request.current?.abort();
      setStatus("failed");
    }, 15000);
    return () => clearTimeout(timeout);
  }, [available, status, canvasKey]);

  const resolvedHeaderBottom = headerBottom ?? Math.max(insets.top, 12) + 82;
  const peekHeight =
    sheetPeekHeight ?? getSheetPeekVisibleHeight(insets.bottom);
  const fullHeight = Math.round(screenHeight * 0.88);
  const candidateHalfHeight = Math.round(screenHeight * 0.5);
  const hasHalfDetent =
    candidateHalfHeight > peekHeight + 80 &&
    candidateHalfHeight < fullHeight - 80;
  const midDetentHeight = hasHalfDetent ? candidateHalfHeight : peekHeight;

  const showFloorControls =
    !hideFloorControls &&
    available &&
    status === "ready" &&
    model.floors.length > 0;
  const showRetryControl = available && status === "failed";
  const peekSheetTop = screenHeight - (peekHeight + 8);
  const halfSheetTop = hasHalfDetent
    ? screenHeight - (candidateHalfHeight + 4)
    : peekSheetTop;
  const controlsReserve = showFloorControls || showRetryControl ? 72 : 16;
  const topBound = resolvedHeaderBottom + 40;
  const peekSpace = Math.max(120, peekSheetTop - controlsReserve - topBound);
  const halfSpace = Math.max(96, halfSheetTop - controlsReserve - topBound);
  const peekCenterY = topBound + peekSpace / 2;
  const halfCenterY = topBound + halfSpace / 2;

  const visualModelRatio = 0.72;
  const minPeekScale = hasHalfDetent ? 0.68 : 0.52;
  const peekScale = Math.min(
    1,
    Math.max(minPeekScale, peekSpace / (refCanvasHeight * visualModelRatio)),
  );
  const halfScale = hasHalfDetent
    ? Math.min(
        peekScale,
        Math.max(0.52, halfSpace / (refCanvasHeight * visualModelRatio)),
      )
    : peekScale;

  const blurEnd = Math.max(SHEET_DISMISSED_HEIGHT + 1, peekHeight);
  const blurOpacity = sheetVisibleHeight.interpolate({
    inputRange: [SHEET_DISMISSED_HEIGHT, blurEnd],
    outputRange: [0, 1],
    extrapolate: "clamp",
  });

  const r0 = SHEET_DISMISSED_HEIGHT;
  const r1 = Math.max(r0 + 1, Math.round(peekHeight * 0.4));
  const r2 = Math.max(r1 + 1, peekHeight);
  const r3 = Math.max(
    r2 + 1,
    Math.round(
      midDetentHeight + Math.max(8, (fullHeight - midDetentHeight) * 0.16),
    ),
  );
  const r4 = Math.max(
    r3 + 1,
    Math.round(
      midDetentHeight + Math.max(24, (fullHeight - midDetentHeight) * 0.65),
    ),
  );
  const modelOpacity = sheetVisibleHeight.interpolate({
    inputRange: [r0, r1, r2, r3, r4],
    outputRange: [0, 0, 1, 1, 0],
    extrapolate: "clamp",
  });

  const s0 = peekHeight;
  const s1 = Math.max(s0 + 1, midDetentHeight);
  const s2 = Math.max(s1 + 1, fullHeight);

  const getFramingForSheetHeight = (sheetHeightValue: number) => {
    let centerY = peekCenterY;
    let scale = peekScale;
    if (sheetHeightValue > s0 && sheetHeightValue < s1) {
      const t = (sheetHeightValue - s0) / (s1 - s0);
      centerY = peekCenterY + (halfCenterY - peekCenterY) * t;
      scale = peekScale + (halfScale - peekScale) * t;
    } else if (sheetHeightValue >= s1 && sheetHeightValue < s2) {
      const t = (sheetHeightValue - s1) / (s2 - s1);
      centerY = halfCenterY - 16 * t;
      scale = halfScale + (halfScale * 0.9 - halfScale) * t;
    } else if (sheetHeightValue >= s2) {
      centerY = halfCenterY - 16;
      scale = halfScale * 0.9;
    }
    return {
      centerYRatio: centerY / canvasHeight,
      scale,
    };
  };

  const framingRef = useRef(getFramingForSheetHeight);
  framingRef.current = getFramingForSheetHeight;

  // Re-present the unretained CAEAGLLayer/TextureView frame once visible on screen
  // (e.g. after sheet open spring or when pulling back down from full).
  useEffect(() => {
    if (status !== "ready" || hidden) return;
    const framing = framingRef.current(latestSheetHeightRef.current);
    scene.current?.setFraming(framing.centerYRatio, framing.scale);
    const frame = requestAnimationFrame(() => scene.current?.redraw());
    const settleTimer = setTimeout(() => scene.current?.redraw(), 260);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(settleTimer);
    };
  }, [
    status,
    hidden,
    peekCenterY,
    halfCenterY,
    peekScale,
    halfScale,
    canvasHeight,
    s0,
    s1,
    s2,
  ]);

  useEffect(() => {
    const currentVal = (
      sheetVisibleHeight as unknown as { __getValue?: () => number }
    ).__getValue?.();
    if (typeof currentVal === "number") {
      latestSheetHeightRef.current = currentVal;
    }
    const id = sheetVisibleHeight.addListener(({ value }) => {
      latestSheetHeightRef.current = value;
      const isVisibleRange = value >= peekHeight - 2 && value <= r3;
      if (value < r4 && scene.current) {
        const framing = framingRef.current(value);
        scene.current.setFraming(framing.centerYRatio, framing.scale);
      }
      if (isVisibleRange && !wasVisibleRef.current) {
        wasVisibleRef.current = true;
        scene.current?.redraw();
      } else if (!isVisibleRange) {
        wasVisibleRef.current = false;
      }
    });
    return () => sheetVisibleHeight.removeListener(id);
  }, [sheetVisibleHeight, peekHeight, r3, r4]);

  const modelTranslateY = sheetVisibleHeight.interpolate({
    inputRange: [s0, s1, s2],
    outputRange: [0, halfCenterY - peekCenterY, halfCenterY - peekCenterY - 16],
    extrapolate: "clamp",
  });
  const modelScale = sheetVisibleHeight.interpolate({
    inputRange: [s0, s1, s2],
    outputRange: [peekScale, halfScale, halfScale * 0.9],
    extrapolate: "clamp",
  });

  const c0 = SHEET_DISMISSED_HEIGHT;
  const c1 = Math.max(c0 + 1, peekHeight);
  const cMid = Math.max(c1 + 1, midDetentHeight);
  const c2 = Math.max(cMid + 1, fullHeight);
  const controlsBottom = hasHalfDetent
    ? sheetVisibleHeight.interpolate({
        inputRange: [c0, c1, cMid, c2],
        outputRange: [
          SHEET_DISMISSED_HEIGHT + 20,
          peekHeight + 20,
          midDetentHeight + 14,
          fullHeight + 12,
        ],
        extrapolate: "clamp",
      })
    : sheetVisibleHeight.interpolate({
        inputRange: [c0, c1, c2],
        outputRange: [
          SHEET_DISMISSED_HEIGHT + 20,
          peekHeight + 20,
          fullHeight + 12,
        ],
        extrapolate: "clamp",
      });

  const GLView = available
    ? (require("expo-gl") as typeof import("expo-gl")).GLView
    : null;

  const isStageInteractive = interactive && !hidden;
  const fallbackWidth = Math.min(screenWidth - 48, 250);
  const fallbackHeight = Math.round(fallbackWidth * 0.78);
  const hudBorderColor = increaseContrast
    ? COLORS.separatorHighContrast
    : COLORS.borderGlass;
  const useGlassPills = Platform.OS === "ios" && !reduceTransparency;

  const floorOptions = [
    { id: null as string | null, label: "Exterior" },
    ...model.floors.map((entry) => ({
      id: entry.id,
      label: entry.label,
    })),
  ];

  return (
    <>
      {/* Blurred campus map backdrop */}
      <Animated.View
        pointerEvents={isStageInteractive ? "auto" : "none"}
        style={[
          StyleSheet.absoluteFill,
          styles.blurLayer,
          { opacity: blurOpacity },
        ]}
      >
        {reduceTransparency ? (
          <View style={[StyleSheet.absoluteFill, styles.blurFallbackOpaque]} />
        ) : Platform.OS === "ios" ? (
          <>
            <BlurView
              intensity={70}
              tint="systemChromeMaterialDark"
              style={StyleSheet.absoluteFill}
            />
            <View style={[StyleSheet.absoluteFill, styles.blurTintIos]} />
          </>
        ) : (
          <>
            <BlurView
              blurTarget={blurTargetRef}
              blurMethod="dimezisBlurViewSdk31Plus"
              intensity={72}
              tint="dark"
              style={StyleSheet.absoluteFill}
            />
            <View style={[StyleSheet.absoluteFill, styles.blurTintAndroid]} />
          </>
        )}
      </Animated.View>

      {/* Interactive 3D model stage & floating floor pills */}
      {!hideModelDuringDismiss && (
        <Animated.View
          pointerEvents={isStageInteractive ? "auto" : "none"}
          accessibilityElementsHidden={hidden}
          importantForAccessibility={hidden ? "no-hide-descendants" : "auto"}
          style={[
            StyleSheet.absoluteFill,
            styles.modelStage,
            { opacity: modelOpacity },
          ]}
        >
          {/* Full-stage orbit/pinch surface */}
          <View
            style={StyleSheet.absoluteFill}
            onStartShouldSetResponder={() => isStageInteractive}
            onMoveShouldSetResponder={() => isStageInteractive}
            onResponderTerminationRequest={() => false}
            onTouchStart={(e) => {
              last.current = touch(e);
            }}
            onTouchEnd={(e) => {
              last.current = touch(e);
            }}
            onResponderGrant={(e) => {
              tap.current = touch(e);
              last.current = touch(e);
            }}
            onResponderRelease={({ nativeEvent: e }) => {
              if (
                activeFloor &&
                tap.current &&
                Math.hypot(e.pageX - tap.current.x, e.pageY - tap.current.y) < 8
              ) {
                const picked = scene.current?.pickRoom(
                  (2 * e.locationX) / canvasWidth - 1,
                  1 - (2 * e.locationY) / canvasHeight,
                );
                setRoom(picked ?? activeFloor.featuredRooms?.[0]);
              }
            }}
            onResponderMove={(e) => {
              if (e.nativeEvent.touches.length > 1) tap.current = undefined;
              const prev = last.current;
              const next = touch(e);
              last.current = next;
              if (!prev || !next || !!prev.span !== !!next.span) return;
              if (next.span) {
                scene.current?.move(0, 0, next.span / prev.span);
              } else {
                scene.current?.move(
                  ((next.x - prev.x) * 5) / gestureSize,
                  ((next.y - prev.y) * 3) / gestureSize,
                );
              }
            }}
          >
            {available && GLView && status !== "failed" && (
              <View
                pointerEvents="none"
                collapsable={false}
                style={[
                  styles.glSurface,
                  { width: canvasWidth, height: canvasHeight },
                ]}
              >
                <GLView
                  key={canvasKey}
                  style={{ width: canvasWidth, height: canvasHeight }}
                  onContextCreate={async (gl) => {
                    request.current?.abort();
                    const controller = new AbortController();
                    request.current = controller;
                    setStatus("loading");
                    try {
                      const { loadBuildingScene } =
                        require("./buildingScene") as typeof import("./buildingScene");
                      const initialFraming = framingRef.current(
                        latestSheetHeightRef.current,
                      );
                      const loaded = await loadBuildingScene(
                        gl,
                        controller.signal,
                        model,
                        {
                          spotIds: latestSpotIdsRef.current,
                          reduceMotion: () => reduceMotionRef.current,
                          transparent: true,
                          cameraHalfHeight,
                          fallbackWidth: canvasWidth,
                          fallbackHeight: canvasHeight,
                          initialCenterYRatio: initialFraming.centerYRatio,
                          initialScale: initialFraming.scale,
                        },
                      );
                      if (controller.signal.aborted) return;
                      scene.current = loaded;
                      if (loaded) {
                        loaded.setSpot(latestSpotIdsRef.current);
                        lastShownFloorRef.current = activeFloorIdRef.current;
                        if (activeFloorIdRef.current) {
                          const initialFloor = model.floors.find(
                            (entry) => entry.id === activeFloorIdRef.current,
                          );
                          loaded.showFloor(
                            activeFloorIdRef.current,
                            roomRef.current ?? initialFloor?.featuredRooms?.[0],
                          );
                        }
                        const currentFraming = framingRef.current(
                          latestSheetHeightRef.current,
                        );
                        loaded.setFraming(
                          currentFraming.centerYRatio,
                          currentFraming.scale,
                        );
                      }
                      setStatus(loaded ? "ready" : "failed");
                    } catch (error) {
                      if (controller.signal.aborted) return;
                      controller.abort();
                      if (__DEV__) {
                        console.warn(`${model.title} model unavailable`, error);
                      }
                      setStatus("failed");
                    }
                  }}
                />
              </View>
            )}

            <Animated.View
              pointerEvents="none"
              style={[
                styles.canvasSlot,
                {
                  top: peekCenterY - refCanvasHeight / 2,
                  width: canvasWidth,
                  height: refCanvasHeight,
                  transform: [
                    { translateY: modelTranslateY },
                    { scale: modelScale },
                  ],
                },
              ]}
            >
              {available && GLView && status !== "failed"
                ? status === "loading" && (
                    <View style={[StyleSheet.absoluteFill, styles.loadingWrap]}>
                      <ActivityIndicator
                        size="large"
                        color={COLORS.brandGlow}
                      />
                      <Text style={styles.loadingText}>Loading 3D model…</Text>
                    </View>
                  )
                : (
                    <View
                      style={[
                        styles.fallbackCard,
                        {
                          width: fallbackWidth,
                          height: fallbackHeight,
                          borderColor: hudBorderColor,
                        },
                      ]}
                    >
                      <Image
                        source={model.poster}
                        accessibilityLabel={`${model.title} study area`}
                        style={styles.image}
                        resizeMode="contain"
                      />
                    </View>
                  )}
            </Animated.View>
          </View>

          {/* Floor selector pills (or retry action on load failure) below the model */}
          {(showRetryControl || showFloorControls) && (
            <Animated.View
              pointerEvents="box-none"
              style={[styles.hudRow, { bottom: controlsBottom }]}
            >
              {showRetryControl && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Retry loading 3D model"
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    setStatus("loading");
                    setRetryCount((c) => c + 1);
                  }}
                  style={({ pressed }) => [
                    styles.hudButton,
                    {
                      borderColor: hudBorderColor,
                      backgroundColor: reduceTransparency
                        ? COLORS.surfaceElevated
                        : COLORS.glassPill,
                    },
                    pressed && styles.hudButtonPressed,
                  ]}
                >
                  <Ionicons name="reload" size={18} color={COLORS.brandGlow} />
                </Pressable>
              )}

              {showFloorControls && (
                <View style={styles.floorPillsRow} pointerEvents="box-none">
                  {floorOptions.map((tab) => {
                    const selected = activeFloorId === tab.id;
                    return (
                      <Pressable
                        key={tab.id ?? "exterior"}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        accessibilityLabel={`Show ${tab.label}`}
                        hitSlop={4}
                        onPress={() => {
                          Haptics.selectionAsync().catch(() => {});
                          const nextFloor = model.floors.find(
                            (entry) => entry.id === tab.id,
                          );
                          const nextRoom = nextFloor?.featuredRooms?.[0];
                          if (floorId === undefined) {
                            setUncontrolledFloorId(tab.id);
                          } else {
                            onFloorChange?.(tab.id);
                          }
                          setRoom(nextRoom);
                          lastShownFloorRef.current = tab.id;
                          scene.current?.showFloor(tab.id, nextRoom);
                        }}
                        style={({ pressed }) => [
                          styles.floorPill,
                          {
                            borderColor: selected
                              ? increaseContrast
                                ? COLORS.brandGlow
                                : COLORS.accent
                              : hudBorderColor,
                            backgroundColor: useGlassPills
                              ? "transparent"
                              : selected
                                ? reduceTransparency
                                  ? COLORS.surfaceElevated
                                  : "rgba(18, 42, 26, 0.90)"
                                : reduceTransparency
                                  ? COLORS.surfaceElevated
                                  : COLORS.glassPill,
                          },
                          pressed && styles.floorPillPressed,
                        ]}
                      >
                        {useGlassPills && (
                          <View
                            pointerEvents="none"
                            style={StyleSheet.absoluteFill}
                          >
                            <BlurView
                              intensity={65}
                              tint="systemChromeMaterialDark"
                              style={StyleSheet.absoluteFill}
                            />
                            <View
                              style={[
                                StyleSheet.absoluteFill,
                                {
                                  backgroundColor: selected
                                    ? COLORS.accentTint
                                    : COLORS.surfaceSheetGlass,
                                },
                              ]}
                            />
                          </View>
                        )}
                        <Text
                          style={[
                            styles.floorPillText,
                            {
                              color: selected
                                ? COLORS.brandGlow
                                : COLORS.textPrimary,
                            },
                          ]}
                        >
                          {tab.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </Animated.View>
          )}
        </Animated.View>
      )}

      {/* Building name in the top-left corner below the search bar */}
      {!hideModelDuringDismiss && (
        <Animated.View
          pointerEvents="none"
          accessibilityElementsHidden={hidden}
          importantForAccessibility={hidden ? "no-hide-descendants" : "auto"}
          style={[
            styles.buildingHeader,
            {
              top: resolvedHeaderBottom + 8,
              opacity: modelOpacity,
            },
          ]}
        >
          <Text style={styles.buildingTitle} numberOfLines={1}>
            {model.title}
          </Text>
        </Animated.View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  blurLayer: {
    zIndex: 15,
  },
  modelStage: {
    zIndex: 16,
  },
  buildingHeader: {
    position: "absolute",
    left: 14,
    right: 14,
    zIndex: 21,
  },
  buildingTitle: {
    ...TYPE.title3,
    color: COLORS.textPrimary,
  },
  blurFallbackOpaque: {
    backgroundColor: "rgba(12, 24, 20, 0.94)",
  },
  blurTintIos: {
    backgroundColor: "rgba(9, 20, 16, 0.34)",
  },
  blurTintAndroid: {
    backgroundColor: "rgba(10, 22, 18, 0.68)",
  },
  glSurface: {
    position: "absolute",
    top: 0,
    left: 0,
  },
  canvasSlot: {
    position: "absolute",
    left: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  loadingWrap: {
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  loadingText: {
    ...TYPE.footnoteEmphasized,
    color: COLORS.textSecondary,
  },
  fallbackCard: {
    borderRadius: RADII.xl,
    borderWidth: 1,
    overflow: "hidden",
    backgroundColor: COLORS.brandForestSurface,
  },
  image: {
    width: "100%",
    height: "100%",
  },
  hudRow: {
    position: "absolute",
    left: 14,
    right: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  floorPillsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  floorPill: {
    minHeight: 36,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADII.pill,
    borderWidth: 1,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  floorPillPressed: {
    opacity: 0.78,
    transform: [{ scale: 0.96 }],
  },
  floorPillText: {
    ...TYPE.footnoteEmphasized,
  },
  hudButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  hudButtonPressed: {
    opacity: 0.78,
    transform: [{ scale: 0.95 }],
  },
});
