import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { NOISE_LABELS, PRIVACY_LABELS } from "@/lib/spots/constants";
import type {
  CurrentConditionSummary,
  OutletAvailability,
  ScheduleEvaluation,
  StudySpot,
} from "@/lib/spots/types";
import { COLORS, RADII } from "../theme";

const COMPACT_OUTLET_LABELS: Record<OutletAvailability, string> = {
  widely_available: "Many outlets",
  limited: "Some outlets",
  none: "No outlets",
  unknown: "Outlets unknown",
};

export function ScheduleBadge({ schedule }: { schedule: ScheduleEvaluation }) {
  const palette =
    schedule.status === "open"
      ? { bg: COLORS.accentTint, dot: COLORS.accent, text: "#70F091" }
      : schedule.status === "closed"
        ? { bg: COLORS.redTint, dot: COLORS.red, text: "#FF8982" }
        : { bg: COLORS.neutralChip, dot: COLORS.textMuted, text: COLORS.textSecondary };

  return (
    <View style={[styles.badge, { backgroundColor: palette.bg }]}>
      <View style={[styles.dot, { backgroundColor: palette.dot }]} />
      <Text style={[styles.badgeText, { color: palette.text }]} numberOfLines={1}>
        {schedule.label}
      </Text>
    </View>
  );
}

export function VerificationBadge({ spot }: { spot: StudySpot }) {
  const isVerified = spot.verificationStatus === "verified";
  return (
    <View
      style={[
        styles.badge,
        {
          backgroundColor: isVerified ? COLORS.blueTint : COLORS.neutralChip,
        },
      ]}
    >
      <Text
        style={[
          styles.badgeText,
          { color: isVerified ? "#6BB4FF" : COLORS.textSecondary },
        ]}
      >
        {isVerified ? "Verified" : "Sample"}
      </Text>
    </View>
  );
}

export function ConditionNotice({
  condition,
  compact = false,
}: {
  condition: CurrentConditionSummary;
  compact?: boolean;
}) {
  const dotColor =
    condition.evidenceType === "reported"
      ? condition.freshness === "aging"
        ? COLORS.amber
        : COLORS.accent
      : condition.hasDisagreement
        ? COLORS.amber
        : COLORS.textMuted;

  return (
    <View style={styles.conditionRow}>
      <View style={[styles.dot, { backgroundColor: dotColor }]} />
      <View style={styles.conditionTextWrap}>
        <Text style={styles.conditionStatus} numberOfLines={1}>
          {condition.statusLabel}
        </Text>
        {!compact && (
          <Text style={styles.conditionDetail} numberOfLines={2}>
            {condition.detailNote}
          </Text>
        )}
      </View>
    </View>
  );
}

export function SpotAttributeChips({ spot }: { spot: StudySpot }) {
  const chips = [
    NOISE_LABELS[spot.typicalNoise],
    PRIVACY_LABELS[spot.privacy],
    COMPACT_OUTLET_LABELS[spot.outlets],
  ];

  return (
    <View style={styles.chipsRow}>
      {chips.map((label) => (
        <View key={label} style={styles.chip}>
          <Text style={styles.chipText} numberOfLines={1}>
            {label}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADII.pill,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: "600",
    letterSpacing: -0.1,
  },
  conditionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    flexShrink: 1,
  },
  conditionTextWrap: {
    flexShrink: 1,
    gap: 2,
  },
  conditionStatus: {
    fontSize: 13,
    fontWeight: "500",
    color: COLORS.textPrimary,
  },
  conditionDetail: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  chipsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    flexShrink: 1,
  },
  chip: {
    backgroundColor: COLORS.neutralChip,
    borderRadius: RADII.pill,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.borderSubtle,
  },
  chipText: {
    fontSize: 12,
    fontWeight: "500",
    color: COLORS.textSecondary,
  },
});
