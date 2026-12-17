import React from "react";
import {
  Image,
  Platform,
  Pressable,
  type StyleProp,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from "react-native";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import MaskedView from "@react-native-masked-view/masked-view";
import * as Haptics from "expo-haptics";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { COLORS, RADII } from "../theme";

const NAVBAR_BLUR_INTENSITY = 50;
const BRAND_HORIZONTAL_LOGO = require("../../assets/brand/SpartanStudy-horizontal-on-dark.png");

type ProgressiveMaskViewProps = React.ComponentProps<typeof View> & {
  maskElement: React.ReactElement;
};
const ProgressiveMaskView =
  MaskedView as unknown as React.ComponentType<ProgressiveMaskViewProps>;

export type DiscoveryViewMode = "map" | "list";

const VIEW_MODES: readonly {
  mode: DiscoveryViewMode;
  label: string;
  accessibilityLabel: string;
}[] = [
  { mode: "map", label: "Map", accessibilityLabel: "Map view" },
  { mode: "list", label: "List", accessibilityLabel: "List view" },
];

type DiscoveryHeaderProps = {
  viewMode: DiscoveryViewMode;
  onViewModeChange: (mode: DiscoveryViewMode) => void;
  onHeaderBottomChange?: (bottom: number) => void;
  onLogoPress?: () => void;
};

function GlassPill({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  if (Platform.OS === "ios") {
    return (
      <BlurView intensity={65} tint="dark" style={[styles.glassFallback, style]}>
        {children}
      </BlurView>
    );
  }
  return <View style={[styles.glassFallback, style]}>{children}</View>;
}

export function DiscoveryHeader({
  viewMode,
  onViewModeChange,
  onHeaderBottomChange,
  onLogoPress,
}: DiscoveryHeaderProps) {
  const insets = useSafeAreaInsets();
  const isOverlay = viewMode === "map";

  const handleModePress = (mode: DiscoveryViewMode) => {
    if (mode === viewMode) return;
    Haptics.selectionAsync().catch(() => {});
    onViewModeChange(mode);
  };

  return (
    <View
      pointerEvents="box-none"
      style={isOverlay ? styles.overlayContainer : styles.solidContainer}
    >
      {isOverlay && (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          {Platform.OS === "ios" && (
            <ProgressiveMaskView
              style={StyleSheet.absoluteFill}
              maskElement={
                <LinearGradient
                  colors={[
                    "#000000",
                    "#000000",
                    "rgba(0, 0, 0, 0.55)",
                    "rgba(0, 0, 0, 0)",
                  ]}
                  locations={[0, 0.56, 0.82, 1]}
                  style={StyleSheet.absoluteFill}
                />
              }
            >
              <BlurView
                intensity={NAVBAR_BLUR_INTENSITY}
                tint="dark"
                style={StyleSheet.absoluteFill}
              />
            </ProgressiveMaskView>
          )}
          <LinearGradient
            colors={[
              "rgba(0, 0, 0, 0.44)",
              "rgba(0, 0, 0, 0.18)",
              "rgba(0, 0, 0, 0)",
            ]}
            locations={[0, 0.72, 1]}
            style={StyleSheet.absoluteFill}
          />
        </View>
      )}

      <View
        pointerEvents="box-none"
        onLayout={
          isOverlay && onHeaderBottomChange
            ? (event) => {
                const { y, height } = event.nativeEvent.layout;
                onHeaderBottomChange(Math.ceil(y + height));
              }
            : undefined
        }
        style={[
          styles.navbarArea,
          isOverlay ? styles.navbarAreaOverlay : styles.navbarAreaSolid,
          { paddingTop: Math.max(insets.top, 12) + 6 },
        ]}
      >
        <View style={styles.topRow} pointerEvents="box-none">
          {onLogoPress ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Center map on MSU campus"
              onPress={onLogoPress}
              hitSlop={8}
              style={({ pressed }) => [
                styles.brandWrap,
                pressed && styles.brandPressed,
              ]}
            >
              <Image
                source={BRAND_HORIZONTAL_LOGO}
                style={styles.brandLogo}
                resizeMode="contain"
              />
            </Pressable>
          ) : (
            <View pointerEvents="none" style={styles.brandWrap}>
              <Image
                source={BRAND_HORIZONTAL_LOGO}
                style={styles.brandLogo}
                resizeMode="contain"
                accessibilityRole="image"
                accessibilityLabel="SpartanStudy"
              />
            </View>
          )}

          <GlassPill style={styles.segmentedWrap}>
            {VIEW_MODES.map(({ mode, label, accessibilityLabel }) => {
              const isActive = viewMode === mode;
              return (
                <Pressable
                  key={mode}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isActive }}
                  accessibilityLabel={accessibilityLabel}
                  onPress={() => handleModePress(mode)}
                  style={({ pressed }) => [
                    styles.segmentBtn,
                    isActive && styles.segmentBtnActive,
                    pressed && !isActive && styles.segmentBtnPressed,
                  ]}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      isActive && styles.segmentTextActive,
                    ]}
                  >
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </GlassPill>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlayContainer: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    paddingBottom: 14,
    zIndex: 20,
  },
  solidContainer: {
    zIndex: 20,
    backgroundColor: "rgba(14, 14, 16, 0.94)",
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.borderSubtle,
  },
  navbarArea: {
    paddingHorizontal: 14,
  },
  navbarAreaOverlay: {
    paddingBottom: 6,
  },
  navbarAreaSolid: {
    paddingBottom: 10,
  },
  glassFallback: {
    backgroundColor: COLORS.glassPill,
    borderWidth: 1,
    borderColor: COLORS.borderGlass,
    overflow: "hidden",
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  brandWrap: {
    flexShrink: 1,
    alignItems: "flex-start",
  },
  brandPressed: {
    opacity: 0.72,
  },
  brandLogo: {
    height: 22,
    width: undefined,
    aspectRatio: 2560 / 442,
  },
  segmentedWrap: {
    flexShrink: 0,
    flexDirection: "row",
    alignItems: "center",
    height: 38,
    padding: 3,
    borderRadius: RADII.pill,
    gap: 2,
  },
  segmentBtn: {
    height: "100%",
    paddingHorizontal: 11,
    borderRadius: RADII.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  segmentBtnActive: {
    backgroundColor: "rgba(255, 255, 255, 0.18)",
  },
  segmentBtnPressed: {
    opacity: 0.72,
  },
  segmentText: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.textMuted,
  },
  segmentTextActive: {
    color: COLORS.white,
  },
});
