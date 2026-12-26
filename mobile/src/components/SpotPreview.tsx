import React from "react";
import { Image, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { scheduleHeadline } from "@/lib/spots/discovery";
import { NOISE_LABELS, PRIVACY_LABELS } from "@/lib/spots/constants";
import { hasPhotoReference, selectPrimaryPhoto } from "@/lib/spots/photos";
import type { ScheduleEvaluation, StudySpot } from "@/lib/spots/types";
import { COLORS, RADII, TYPE } from "../theme";
import { getBuildingModelForSpot } from "./buildingModels";
import { VibeArtwork } from "./VibeArtwork";
import { SpotThumbnail } from "./SpotPhotoGallery";
import { SaveButton, type SaveControls } from "./SaveButton";

export function SpotArtwork({ spot, building = false, size = 60 }: {
  spot: StudySpot;
  building?: boolean;
  size?: number;
}) {
  if (!building && hasPhotoReference(selectPrimaryPhoto(spot))) {
    return <SpotThumbnail spot={spot} size={size} />;
  }
  const model = getBuildingModelForSpot(spot.id);
  const icon = spot.buildingId === "main-library" ? "library-outline"
    : building ? "business-outline"
    : spot.spotType === "cafe_area" ? "cafe-outline"
    : spot.spotType === "outdoor" ? "leaf-outline" : "book-outline";
  return (
    <View style={[styles.art, { width: size, height: size }]}>
      {!building && spot.verificationStatus === "source_checked" ? (
        <VibeArtwork vibe={spot.bookingUrl ? "group_work" : "lock_in"} size={size} />
      ) : model ? (
        <Image accessible={false} source={model.poster} style={StyleSheet.absoluteFill} resizeMode="cover" />
      ) : (
        <Ionicons name={icon} size={size * 0.48} color={COLORS.brandGlow} />
      )}
    </View>
  );
}

export function SpotPreview({ spot, schedule, onOpen, saves, minutes }: {
  spot: StudySpot;
  schedule?: ScheduleEvaluation;
  onOpen: (id: string) => void;
  saves?: SaveControls;
  minutes?: number | null;
}) {
  const { width, fontScale } = useWindowDimensions();
  const compact = fontScale > 1.3 || width < 360;
  const [building, area] = spot.name.split(" — ");
  const status = schedule?.status;
  const hours = schedule && scheduleHeadline(schedule);
  const color = (schedule?.studyMinutes ?? 60) < 30 ? COLORS.statusAmberText
    : status === "open" ? COLORS.statusOpenText
    : status === "closed" ? COLORS.statusClosedText : COLORS.textMuted;
  const meta = [area || spot.floorLabel, minutes && `~${minutes} min walk`].filter(Boolean);
  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        onPress={() => onOpen(spot.id)}
        style={({ pressed }) => [styles.open, pressed && styles.pressed]}
      >
        {!compact && <SpotArtwork spot={spot} />}
        <View style={styles.copy}>
          <Text style={styles.title}>{building}</Text>
          <Text style={styles.subtitle}>{meta.join(" · ")}</Text>
          <Text style={styles.facts}>
            {hours && <Text style={{ color }}>{hours} · </Text>}
            {spot.bookingUrl && spot.maxGroupSize ? `Reserve · Up to ${spot.maxGroupSize}` : spot.typicalNoise === "unknown" ? "Noise unknown" : `Usually ${NOISE_LABELS[spot.typicalNoise].toLowerCase()}`}
            {saves && spot.privacy !== "unknown" && ` · ${spot.privacy === "open" ? "Open seating" : PRIVACY_LABELS[spot.privacy]}`}
            {spot.isSampleData && " · Sample"}
          </Text>
        </View>
        {!saves && <Ionicons name="chevron-forward" size={16} color={COLORS.textMuted} />}
      </Pressable>
      {saves && <SaveButton spot={spot} saves={saves} />}
    </View>
  );
}

const styles = StyleSheet.create({
  art: { borderRadius: RADII.md, overflow: "hidden", backgroundColor: COLORS.brandForest, alignItems: "center", justifyContent: "center" },
  row: { flexDirection: "row", alignItems: "center" },
  open: { flex: 1, flexDirection: "row", gap: 12, alignItems: "center", paddingVertical: 12 },
  copy: { flex: 1, gap: 3 },
  title: { ...TYPE.headline, color: COLORS.textPrimary },
  subtitle: { ...TYPE.subhead, color: COLORS.textSecondary },
  facts: { ...TYPE.footnote, color: COLORS.textSecondary },
  pressed: { opacity: 0.65 },
});
