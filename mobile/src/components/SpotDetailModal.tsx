import React from "react";
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type {
  CurrentConditionSummary,
  ObservationEvent,
  ScheduleEvaluation,
  StudySpot,
} from "@/lib/spots/types";
import { COLORS } from "../theme";
import { ScheduleBadge } from "./SpotBadges";
import { SpotDetailsContent } from "./SpotDetailsContent";

type SpotDetailModalProps = {
  spot: StudySpot | null;
  condition?: CurrentConditionSummary;
  schedule?: ScheduleEvaluation;
  showOnMapButton: boolean;
  onClose: () => void;
  onShowOnMap: () => void;
  onAddObservation: (event: ObservationEvent) => void;
};

export function SpotDetailModal({
  spot,
  condition,
  schedule,
  showOnMapButton,
  onClose,
  onShowOnMap,
  onAddObservation,
}: SpotDetailModalProps) {
  const insets = useSafeAreaInsets();
  const isOpen = Boolean(spot && condition && schedule);

  return (
    <Modal
      visible={isOpen}
      animationType="slide"
      presentationStyle={Platform.OS === "ios" ? "pageSheet" : "overFullScreen"}
      onRequestClose={onClose}
    >
      {spot && condition && schedule && (
        <View style={styles.container}>
          <View style={styles.handleWrap}>
            <View style={styles.handle} />
          </View>

          <View style={styles.header}>
            <View style={styles.heading}>
              <View style={styles.badgeRow}>
                <ScheduleBadge schedule={schedule} />
              </View>
              <Text style={styles.title}>{spot.name}</Text>
              <Text style={styles.subtitle}>
                {spot.buildingName} · {spot.floorLabel} · {spot.campusArea}
              </Text>
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close spot details"
              hitSlop={10}
              onPress={onClose}
              style={styles.closeBtn}
            >
              <Ionicons name="close" size={18} color={COLORS.textSecondary} />
            </Pressable>
          </View>

          <ScrollView
            automaticallyAdjustKeyboardInsets={Platform.OS === "ios"}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={[
              styles.body,
              { paddingBottom: Math.max(insets.bottom, 16) + 28 },
            ]}
          >
            <SpotDetailsContent
              spot={spot}
              condition={condition}
              schedule={schedule}
              showOnMapButton={showOnMapButton}
              onShowOnMap={onShowOnMap}
              onAddObservation={onAddObservation}
            />
          </ScrollView>
        </View>
      )}
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.surfaceGrouped,
  },
  handleWrap: {
    alignItems: "center",
    paddingTop: 10,
    paddingBottom: 4,
  },
  handle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: "rgba(255, 255, 255, 0.28)",
  },
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.borderSubtle,
  },
  heading: {
    flex: 1,
    gap: 4,
  },
  badgeRow: {
    flexDirection: "row",
    marginBottom: 2,
  },
  title: {
    fontSize: 20,
    fontWeight: "700",
    color: COLORS.white,
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: "center",
    justifyContent: "center",
  },
  body: {
    padding: 16,
  },
});
