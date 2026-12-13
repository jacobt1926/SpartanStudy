import React, { useEffect, useRef, useState } from "react";
import {
  Alert,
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

type CampusMapViewProps = {
  spots: StudySpot[];
  selectedSpotId: string | null;
  hasBottomSheet: boolean;
  onSelectSpot: (spotId: string | null) => void;
};

const MSU_INITIAL_REGION: Region = {
  latitude: 42.7285,
  longitude: -84.4818,
  latitudeDelta: 0.017,
  longitudeDelta: 0.017,
};

/**
 * Native map boundary using Apple Maps (iOS) / Google Maps (Android) in Expo Go.
 * Replace this wrapper with `@rnmapbox/maps` when using a custom native dev build.
 */
export function CampusMapView({
  spots,
  selectedSpotId,
  hasBottomSheet,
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

  return (
    <View style={styles.container}>
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        provider={PROVIDER_DEFAULT}
        initialRegion={MSU_INITIAL_REGION}
        userInterfaceStyle="dark"
        showsUserLocation={hasLocationPermission}
        showsMyLocationButton={false}
        showsCompass={false}
        rotateEnabled={false}
        pitchEnabled={false}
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
              anchor={{ x: 0.5, y: 0.5 }}
              onPress={(event) => {
                event.stopPropagation();
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
                  () => {},
                );
                onSelectSpot(spot.id);
              }}
              accessibilityLabel={`Select ${spot.name}`}
            >
              <View
                style={[
                  styles.markerOuter,
                  isSelected && styles.markerOuterSelected,
                ]}
              >
                <View
                  style={[
                    styles.markerDot,
                    isSelected && styles.markerDotSelected,
                  ]}
                />
              </View>
            </Marker>
          );
        })}
      </MapView>

      {spots.length === 0 && (
        <View style={[styles.emptyPill, { top: Math.max(insets.top, 12) + 114 }]}>
          <Text style={styles.emptyPillText}>
            No spots match the current filters.
          </Text>
        </View>
      )}

      <View
        pointerEvents="box-none"
        style={[
          styles.floatingButtons,
          {
            bottom: hasBottomSheet
              ? Math.max(insets.bottom, 12) + 245
              : Math.max(insets.bottom, 18) + 18,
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
          <Ionicons name="school-outline" size={20} color={COLORS.textPrimary} />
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
      </View>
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
  markerOuterSelected: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(48, 209, 88, 0.36)",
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
  markerDotSelected: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: COLORS.white,
    borderWidth: 4,
    borderColor: COLORS.accent,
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
});
