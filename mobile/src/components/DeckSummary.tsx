import React, { useEffect, useState } from "react";
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import * as Location from "expo-location";
import { ACCESS_LABELS } from "@/lib/spots/constants";
import type { CurrentConditionSummary, StudySpot } from "@/lib/spots/types";
import { COLORS, TYPE } from "../theme";
import { formatCapacity } from "../utils/spotFormatting";

function useWalkEstimate(spot: StudySpot, navigating: boolean) {
  const [origin, setOrigin] = useState<Location.LocationObjectCoords>();
  useEffect(() => {
    let active = true;
    async function locate() {
      if (navigating) return;
      if (!(await Location.getForegroundPermissionsAsync()).granted || !active) return;
      const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      if (active) setOrigin(position.coords);
    }
    void locate().catch(() => {}); // The card works without location services.
    return () => { active = false; };
  }, [navigating]);

  if (!origin) return null;
  // Local straight-line approximation at 80 metres per minute. Maps computes the route.
  const [lng, lat] = spot.lngLat;
  const metres = 111320 * Math.hypot(lat - origin.latitude,
    (lng - origin.longitude) * Math.cos(lat * Math.PI / 180));
  return metres < 5000 ? Math.max(1, Math.round(metres / 80)) : null;
}

export function DeckSummary({ spot, condition, navigating }: {
  spot: StudySpot;
  condition: CurrentConditionSummary;
  navigating: boolean;
}) {
  const { height } = useWindowDimensions();
  const minutes = useWalkEstimate(spot, navigating);
  const capacity = formatCapacity(spot);
  const access = spot.access.filter(rule => rule !== "public").map(rule => ACCESS_LABELS[rule]);
  const facts = [
    minutes && !navigating && `~${minutes} min walk`,
    ...access,
    !navigating && capacity !== "Unknown" && capacity,
  ].filter(Boolean).join(" \u00b7 ");

  return (
    <ScrollView key={navigating ? "destination" : spot.id} style={{ maxHeight: height * 0.31 }} bounces={false}
      contentContainerStyle={styles.content}>
      {navigating && <Text style={styles.highlight}>Your destination</Text>}
      {!!facts && <Text style={styles.primary}>{facts}</Text>}
      {!navigating && (
        <Text style={styles.secondary}>{spot.isSampleData ? "Sample data \u00b7 " : ""}{condition.statusLabel}</Text>
      )}
      {!navigating && spot.amenitiesNote && (
        <Text style={styles.secondary} numberOfLines={2}>{spot.amenitiesNote}</Text>
      )}
      <View style={styles.route}>
        <Text style={styles.primary}>{spot.entranceNote} {spot.indoorDirections}</Text>
        {spot.verificationStatus !== "verified" && (
          <Text style={styles.secondary}>Unverified directions. Check signs on site.</Text>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { gap: 5 },
  highlight: { ...TYPE.footnoteEmphasized, color: COLORS.statusOpenText },
  primary: { ...TYPE.subhead, color: COLORS.textPrimary },
  secondary: { ...TYPE.footnote, color: COLORS.textSecondary },
  route: { borderLeftWidth: 2, borderColor: COLORS.brandGlow, paddingLeft: 10, marginTop: 4, gap: 4 },
});
