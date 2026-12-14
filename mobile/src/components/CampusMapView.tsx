import React, { useEffect, useRef, useState } from "react";
import {
  Alert,
  Animated,
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import MapView, {
  Marker,
  PROVIDER_DEFAULT,
  type MKPointOfInterestCategoryType,
  type Region,
} from "react-native-maps";
import * as Haptics from "expo-haptics";
import * as Location from "expo-location";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { SpotGroup } from "@/lib/spots/buildings";
import { COLORS, RADII } from "../theme";
import { getSheetPeekVisibleHeight } from "./SpotBottomSheet";

type CampusMapViewProps = {
  groups: SpotGroup[];
  selectedGroupId: string | null;
  sheetVisibleHeight: Animated.Value;
  sheetPeekHeight?: number | null;
  onSelectGroup: (group: SpotGroup | null) => void;
};

const MSU_INITIAL_REGION: Region = {
  latitude: 42.7285,
  longitude: -84.4818,
  latitudeDelta: 0.017,
  longitudeDelta: 0.017,
};

// Keep the camera within Greater MSU / East Lansing (matching the original web bounds).
const MSU_BOUNDS = {
  minLatitude: 42.695,
  maxLatitude: 42.752,
  minLongitude: -84.525,
  maxLongitude: -84.438,
} as const;

const BOUNDS_EPSILON = 0.0001;
const BRAND_SYMBOL_LOGO = require("../../assets/brand/SpartanStudy-symbol-on-dark.png");

const IOS_CAMERA_ZOOM_RANGE = {
  minCenterCoordinateDistance: 250,
  maxCenterCoordinateDistance: 15000,
  animated: false,
} as const;

// In react-native-maps Fabric iOS, `mapType` updates after `showsPointsOfInterests`,
// which can reset the iOS 16+ configuration; `pointsOfInterestFilter` runs after `mapType`
// and keeps only a category absent from campus so Apple Maps POI labels stay hidden.
const IOS_HIDDEN_POI_FILTER: MKPointOfInterestCategoryType[] = ["aquarium"];

function isWithinCampusBounds(latitude: number, longitude: number) {
  return (
    latitude >= MSU_BOUNDS.minLatitude &&
    latitude <= MSU_BOUNDS.maxLatitude &&
    longitude >= MSU_BOUNDS.minLongitude &&
    longitude <= MSU_BOUNDS.maxLongitude
  );
}

function clampCoordinateToBounds(latitude: number, longitude: number) {
  return {
    latitude: Math.min(
      MSU_BOUNDS.maxLatitude,
      Math.max(MSU_BOUNDS.minLatitude, latitude),
    ),
    longitude: Math.min(
      MSU_BOUNDS.maxLongitude,
      Math.max(MSU_BOUNDS.minLongitude, longitude),
    ),
  };
}

/**
 * Native map boundary using Apple Maps (iOS) / Google Maps (Android) in Expo Go.
 * Replace this wrapper with `@rnmapbox/maps` when using a custom native dev build.
 */
export function CampusMapView({
  groups,
  selectedGroupId,
  sheetVisibleHeight,
  sheetPeekHeight,
  onSelectGroup,
}: CampusMapViewProps) {
  const mapRef = useRef<MapView | null>(null);
  const insets = useSafeAreaInsets();
  const [hasLocationPermission, setHasLocationPermission] = useState(false);
  const [locating, setLocating] = useState(false);
  const [showLabels, setShowLabels] = useState(false);

  const selectedSpot = groups.find((group) => group.id === selectedGroupId)?.anchor;

  useEffect(() => {
    if (!selectedSpot || !mapRef.current) return;
    const [lng, lat] = selectedSpot.lngLat;

    // Offset center slightly south so the selected marker sits clearly above the peek sheet.
    const latOffset = 0.0011;
    mapRef.current.animateToRegion(
      {
        latitude: lat - latOffset,
        longitude: lng,
        latitudeDelta: 0.0075,
        longitudeDelta: 0.0075,
      },
      300,
    );
  }, [selectedSpot]);

  const handleCenterOnUser = async () => {
    if (locating) return;
    setLocating(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});

    try {
      const existing = await Location.getForegroundPermissionsAsync();
      let granted = existing.status === "granted";

      if (!granted) {
        const requested = await Location.requestForegroundPermissionsAsync();
        granted = requested.status === "granted";
      }

      if (!granted) {
        Alert.alert(
          "Location unavailable",
          "Allow foreground location in Settings to center the map on your campus position, or browse spots manually.",
        );
        return;
      }

      setHasLocationPermission(true);
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      if (!isWithinCampusBounds(pos.coords.latitude, pos.coords.longitude)) {
        Alert.alert(
          "Outside MSU campus area",
          "Your current location is outside the MSU campus map bounds.",
        );
        return;
      }

      mapRef.current?.animateToRegion(
        {
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          latitudeDelta: 0.009,
          longitudeDelta: 0.009,
        },
        350,
      );
    } catch {
      Alert.alert(
        "Unable to locate",
        "Could not read your current location right now.",
      );
    } finally {
      setLocating(false);
    }
  };

  const handleResetCampus = () => {
    Haptics.selectionAsync().catch(() => {});
    onSelectGroup(null);
    mapRef.current?.animateToRegion(MSU_INITIAL_REGION, 350);
  };

  const handleRegionChangeComplete = (region: Region) => {
    setShowLabels((visible) => region.longitudeDelta < (visible ? 0.009 : 0.007));
    const outOfLat =
      region.latitude < MSU_BOUNDS.minLatitude - BOUNDS_EPSILON ||
      region.latitude > MSU_BOUNDS.maxLatitude + BOUNDS_EPSILON;
    const outOfLng =
      region.longitude < MSU_BOUNDS.minLongitude - BOUNDS_EPSILON ||
      region.longitude > MSU_BOUNDS.maxLongitude + BOUNDS_EPSILON;

    if (!outOfLat && !outOfLng) return;

    const clamped = clampCoordinateToBounds(region.latitude, region.longitude);
    mapRef.current?.animateToRegion(
      {
        latitude: clamped.latitude,
        longitude: clamped.longitude,
        latitudeDelta: region.latitudeDelta,
        longitudeDelta: region.longitudeDelta,
      },
      250,
    );
  };

  const restingBottom = Math.max(insets.bottom, 18) + 18;
  const peekVisibleHeight =
    sheetPeekHeight ?? getSheetPeekVisibleHeight(insets.bottom);
  const peekBottom = peekVisibleHeight + 16;
  const buttonLift = Math.max(0, peekBottom - restingBottom);
  const liftStartHeight = Math.min(restingBottom - 16, peekVisibleHeight - 1);

  const buttonsTranslateY = sheetVisibleHeight.interpolate({
    inputRange: [liftStartHeight, peekVisibleHeight],
    outputRange: [0, -buttonLift],
    extrapolate: "clamp",
  });

  return (
    <View style={styles.container}>
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        provider={PROVIDER_DEFAULT}
        mapType={Platform.OS === "ios" ? "mutedStandard" : "standard"}
        initialRegion={MSU_INITIAL_REGION}
        cameraZoomRange={
          Platform.OS === "ios" ? IOS_CAMERA_ZOOM_RANGE : undefined
        }
        minZoomLevel={Platform.OS === "android" ? 12.5 : undefined}
        maxZoomLevel={Platform.OS === "android" ? 19 : undefined}
        userInterfaceStyle="dark"
        showsPointsOfInterests={false}
        pointsOfInterestFilter={
          Platform.OS === "ios" ? IOS_HIDDEN_POI_FILTER : undefined
        }
        showsUserLocation={hasLocationPermission}
        showsMyLocationButton={false}
        showsCompass={false}
        rotateEnabled={false}
        pitchEnabled={false}
        onRegionChangeComplete={handleRegionChangeComplete}
        onPress={() => {
          if (selectedGroupId !== null) {
            onSelectGroup(null);
          }
        }}
      >
        {groups.map((group) => {
          const spot = group.anchor;
          const multiple = group.spots.length > 1;
          const [lng, lat] = spot.lngLat;
          const isSelected = group.id === selectedGroupId;
          const labeled = isSelected || showLabels;
          const label = spot.spotType === "outdoor" ? spot.name : spot.buildingName;

          return (
            <Marker
              key={group.id}
              coordinate={{ latitude: lat, longitude: lng }}
              anchor={{ x: 0.5, y: labeled ? 22 / 84 : 0.5 }}
              centerOffset={{ x: 0, y: labeled ? 20 : 0 }}
              zIndex={isSelected ? 10 : 1}
              onPress={(event) => {
                event.stopPropagation();
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
                  () => {},
                );
                onSelectGroup(group);
              }}
              accessibilityLabel={multiple ? `${spot.buildingName}, ${group.matches.length} of ${group.spots.length} spots` : `Select ${spot.name}`}
            >
              <View style={styles.markerStack}>
                <View style={styles.pinTarget}>
                  <View style={[styles.countPin, !multiple && styles.singlePin, isSelected && styles.activePin]}>
                    {multiple ? (
                      <Text maxFontSizeMultiplier={1.3} style={[styles.count, isSelected && styles.activeText]}>
                        {group.matches.length}
                      </Text>
                    ) : (
                      <Ionicons name={spot.spotType === "outdoor" ? "leaf" : "book"}
                        size={16} color={isSelected ? COLORS.brandInkOnAccent : COLORS.white} />
                    )}
                  </View>
                </View>
                {labeled && (
                  <View style={styles.labelSlot}>
                    <Text numberOfLines={2} maxFontSizeMultiplier={1.1}
                      style={[styles.pinLabel, isSelected && styles.selectedLabel]}>
                      {label}
                    </Text>
                  </View>
                )}
              </View>
            </Marker>
          );
        })}
      </MapView>

      {groups.length === 0 && (
        <View style={[styles.emptyPill, { top: Math.max(insets.top, 12) + 102 }]}>
          <Text style={styles.emptyPillText}>
            No spots match the current filters.
          </Text>
        </View>
      )}

      <Animated.View
        pointerEvents="box-none"
        style={[
          styles.floatingButtons,
          {
            bottom: restingBottom,
            transform: [{ translateY: buttonsTranslateY }],
          },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Reset map to MSU campus"
          onPress={handleResetCampus}
          style={({ pressed }) => [
            styles.mapActionBtn,
            pressed && styles.mapActionBtnPressed,
          ]}
        >
          <Image
            source={BRAND_SYMBOL_LOGO}
            style={styles.campusResetIcon}
            resizeMode="contain"
          />
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Center map on my location"
          onPress={handleCenterOnUser}
          style={({ pressed }) => [
            styles.mapActionBtn,
            pressed && styles.mapActionBtnPressed,
          ]}
        >
          <Ionicons
            name={locating ? "locate" : "navigate"}
            size={20}
            color={hasLocationPermission ? COLORS.accent : COLORS.textPrimary}
          />
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  markerStack: { alignItems: "center" },
  pinTarget: { minWidth: 44, height: 44, alignItems: "center", justifyContent: "center" },
  count: { fontWeight: "800", color: COLORS.white, fontSize: 16 },
  activeText: { color: COLORS.brandInkOnAccent },
  labelSlot: { height: 40, maxWidth: 144, alignItems: "center" },
  pinLabel: {
    color: COLORS.white,
    backgroundColor: COLORS.glassPill,
    fontSize: 12,
    lineHeight: 15,
    fontWeight: "600",
    textAlign: "center",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 9,
    overflow: "hidden",
  },
  selectedLabel: { backgroundColor: COLORS.brandForest, color: COLORS.brandGlow },
  singlePin: { minWidth: 30, height: 30, paddingHorizontal: 5 },
  activePin: { backgroundColor: COLORS.brandGlow, borderColor: COLORS.brandForest, minWidth: 40, height: 40 },
  countPin: {
    minWidth: 36,
    paddingHorizontal: 8,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: COLORS.white,
    backgroundColor: COLORS.brandForest,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOpacity: 0.5,
        shadowRadius: 5,
        shadowOffset: { width: 0, height: 3 },
      },
      android: { elevation: 6 },
    }),
  },
  emptyPill: {
    position: "absolute",
    alignSelf: "center",
    backgroundColor: COLORS.glassPill,
    borderColor: COLORS.borderGlass,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADII.pill,
  },
  emptyPillText: {
    fontSize: 13,
    fontWeight: "500",
    color: COLORS.textPrimary,
  },
  floatingButtons: {
    position: "absolute",
    right: 14,
    gap: 10,
  },
  mapActionBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.glassPill,
    borderWidth: 1,
    borderColor: COLORS.borderGlass,
    alignItems: "center",
    justifyContent: "center",
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOpacity: 0.35,
        shadowRadius: 8,
        shadowOffset: { width: 0, height: 4 },
      },
      android: { elevation: 5 },
    }),
  },
  mapActionBtnPressed: {
    opacity: 0.8,
    transform: [{ scale: 0.96 }],
  },
  campusResetIcon: {
    width: 22,
    height: 22,
  },
});
