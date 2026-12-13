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
import MapView, { Marker, PROVIDER_DEFAULT, type Region } from "react-native-maps";
import * as Haptics from "expo-haptics";
import * as Location from "expo-location";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { StudySpot } from "@/lib/spots/types";
import { COLORS, RADII } from "../theme";
import { getSheetPeekVisibleHeight } from "./SpotBottomSheet";

type CampusMapViewProps = {
  spots: StudySpot[];
  selectedSpotId: string | null;
  sheetVisibleHeight: Animated.Value;
  onSelectSpot: (spotId: string | null) => void;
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
  spots,
  selectedSpotId,
  sheetVisibleHeight,
  onSelectSpot,
}: CampusMapViewProps) {
  const mapRef = useRef<MapView | null>(null);
  const insets = useSafeAreaInsets();
  const [hasLocationPermission, setHasLocationPermission] = useState(false);
  const [locating, setLocating] = useState(false);

  const selectedSpot = spots.find((spot) => spot.id === selectedSpotId) ?? null;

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
    onSelectSpot(null);
    mapRef.current?.animateToRegion(MSU_INITIAL_REGION, 350);
  };

  const handleRegionChangeComplete = (region: Region) => {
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
  const peekVisibleHeight = getSheetPeekVisibleHeight(insets.bottom);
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
        initialRegion={MSU_INITIAL_REGION}
        cameraZoomRange={
          Platform.OS === "ios" ? IOS_CAMERA_ZOOM_RANGE : undefined
        }
        minZoomLevel={Platform.OS === "android" ? 12.5 : undefined}
        maxZoomLevel={Platform.OS === "android" ? 19 : undefined}
        userInterfaceStyle="dark"
        showsUserLocation={hasLocationPermission}
        showsMyLocationButton={false}
        showsCompass={false}
        rotateEnabled={false}
        pitchEnabled={false}
        onRegionChangeComplete={handleRegionChangeComplete}
        onPress={() => {
          if (selectedSpotId !== null) {
            onSelectSpot(null);
          }
        }}
      >
        {spots.map((spot) => {
          const [lng, lat] = spot.lngLat;
          const isSelected = spot.id === selectedSpotId;

          return (
            <Marker
              key={spot.id}
              coordinate={{ latitude: lat, longitude: lng }}
              anchor={isSelected ? { x: 0.5, y: 0.9 } : { x: 0.5, y: 0.5 }}
              zIndex={isSelected ? 10 : 1}
              onPress={(event) => {
                event.stopPropagation();
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
                  () => {},
                );
                onSelectSpot(spot.id);
              }}
              accessibilityLabel={`Select ${spot.name}`}
            >
              {isSelected ? (
                <View style={styles.selectedPinWrap}>
                  <Image
                    source={BRAND_SYMBOL_LOGO}
                    style={styles.selectedPinImage}
                    resizeMode="contain"
                  />
                </View>
              ) : (
                <View style={styles.markerOuter}>
                  <View style={styles.markerDot} />
                </View>
              )}
            </Marker>
          );
        })}
      </MapView>

      {spots.length === 0 && (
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
  markerOuter: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "rgba(48, 209, 88, 0.24)",
    alignItems: "center",
    justifyContent: "center",
  },
  selectedPinWrap: {
    width: 44,
    height: 44,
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
  selectedPinImage: {
    width: 38,
    height: 38,
  },
  markerDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: COLORS.accent,
    borderWidth: 2.5,
    borderColor: COLORS.white,
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOpacity: 0.45,
        shadowRadius: 4,
        shadowOffset: { width: 0, height: 2 },
      },
      android: { elevation: 4 },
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
