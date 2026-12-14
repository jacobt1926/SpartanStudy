import React, { useState } from "react";
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import * as Haptics from "expo-haptics";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type {
  CurrentConditionSummary,
  ObservationEvent,
  ScheduleEvaluation,
  StudySpot,
} from "@/lib/spots/types";
import { useAccessibilityPreferences } from "../hooks/useAccessibilityPreferences";
import { COLORS, SPACING, TYPE } from "../theme";
import { ScheduleBadge, SpotAttributeChips } from "./SpotBadges";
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

type DetailEntry = {
  spot: StudySpot;
  condition: CurrentConditionSummary;
  schedule: ScheduleEvaluation;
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
  const { reduceMotion, increaseContrast } = useAccessibilityPreferences();
  const activeEntry: DetailEntry | null =
    spot && condition && schedule ? { spot, condition, schedule } : null;
  const [cachedEntry, setCachedEntry] = useState<DetailEntry | null>(
    activeEntry,
  );

  if (
    activeEntry &&
    (cachedEntry?.spot !== activeEntry.spot ||
      cachedEntry.condition !== activeEntry.condition ||
      cachedEntry.schedule !== activeEntry.schedule)
  ) {
    setCachedEntry(activeEntry);
  }

  const entry = activeEntry ?? cachedEntry;
  const isOpen = Boolean(activeEntry);
  const dividerColor = increaseContrast
    ? COLORS.separatorHighContrast
    : COLORS.separator;

  return (
    <Modal
      visible={isOpen}
      animationType={reduceMotion ? "fade" : "slide"}
      presentationStyle={Platform.OS === "ios" ? "pageSheet" : "overFullScreen"}
      onRequestClose={onClose}
      onDismiss={() => {
        if (!isOpen) {
          setCachedEntry(null);
        }
      }}
    >
      <View
        style={[
          styles.container,
          Platform.OS !== "ios" && { paddingTop: insets.top },
        ]}
      >
        {entry && (
          <>
            <View style={styles.handleWrap}>
              <View style={styles.handle} />
            </View>

            <View style={[styles.header, { borderBottomColor: dividerColor }]}>
              <View style={styles.headerTop}>
                <View style={styles.heading}>
                  <Text style={styles.title}>{entry.spot.name}</Text>
                  <Text style={styles.subtitle}>
                    {entry.spot.buildingName} · {entry.spot.floorLabel} ·{" "}
                    {entry.spot.campusArea}
                    {entry.spot.isSampleData ? " · Sample" : ""}
                  </Text>
                </View>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Close spot details"
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    onClose();
                  }}
                  style={({ pressed }) => [
                    styles.closeBtn,
                    increaseContrast && styles.closeBtnHighContrast,
                    pressed && styles.closeBtnPressed,
                  ]}
                >
                  <Ionicons name="close" size={20} color={COLORS.textSecondary} />
                </Pressable>
              </View>

              <View style={styles.statusRow}>
                <ScheduleBadge
                  schedule={entry.schedule}
                  increaseContrast={increaseContrast}
                />
                <Text style={styles.statusDetail}>{entry.schedule.detail}</Text>
              </View>

              <SpotAttributeChips
                spot={entry.spot}
                increaseContrast={increaseContrast}
              />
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
                spot={entry.spot}
                condition={entry.condition}
                schedule={entry.schedule}
                showOnMapButton={showOnMapButton}
                onShowOnMap={onShowOnMap}
                onAddObservation={onAddObservation}
              />
            </ScrollView>
          </>
        )}
      </View>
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
    height: 5,
    borderRadius: 2.5,
    backgroundColor: "rgba(235, 235, 245, 0.34)",
  },
  header: {
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING.sm,
    paddingBottom: 14,
    gap: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: SPACING.md,
  },
  heading: {
    flex: 1,
    gap: 3,
  },
  title: {
    ...TYPE.title2,
    color: COLORS.textPrimary,
  },
  subtitle: {
    ...TYPE.subhead,
    color: COLORS.textSecondary,
  },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: SPACING.sm,
  },
  statusDetail: {
    ...TYPE.footnote,
    color: COLORS.textSecondary,
    flexShrink: 1,
  },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.surfaceControl,
    alignItems: "center",
    justifyContent: "center",
  },
  closeBtnHighContrast: {
    borderWidth: 1,
    borderColor: COLORS.separatorHighContrast,
  },
  closeBtnPressed: {
    backgroundColor: COLORS.surfaceControlPressed,
    transform: [{ scale: 0.95 }],
  },
  body: {
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING.lg,
  },
});
