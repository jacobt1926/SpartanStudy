import React from "react";
import { StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { scheduleHeadline } from "@/lib/spots/discovery";
import { NOISE_LABELS, PRIVACY_LABELS } from "@/lib/spots/constants";
import type {
  CurrentConditionSummary,
  NoiseLevel,
  PrivacyLevel,
  ScheduleEvaluation,
  StudySpot,
} from "@/lib/spots/types";
import { COLORS, RADII, TYPE } from "../theme";

type IoniconName = React.ComponentProps<typeof Ionicons>["name"];

export function getNoiseIconName(noise: NoiseLevel): IoniconName {
  switch (noise) {
    case "silent":
      return "volume-mute-outline";
    case "quiet":
      return "volume-low-outline";
    case "conversational":
      return "chatbubbles-outline";
    case "loud":
      return "megaphone-outline";
    default:
      return "help-circle-outline";
  }
}

export function getPrivacyIconName(privacy: PrivacyLevel): IoniconName {
  switch (privacy) {
    case "private":
      return "lock-closed-outline";
    case "semi_private":
      return "shield-checkmark-outline";
    case "shared":
      return "people-outline";
    case "open":
      return "globe-outline";
    default:
      return "help-circle-outline";
  }
}

export function ScheduleBadge({
  schedule,
  increaseContrast = false,
  compact = false,
  statusOnly = false,
}: {
  schedule: ScheduleEvaluation;
  increaseContrast?: boolean;
  compact?: boolean;
  statusOnly?: boolean;
}) {
  const palette =
    (schedule.studyMinutes ?? 60) < 30
      ? { bg: COLORS.amberTint, border: COLORS.amber, text: COLORS.statusAmberText, icon: "time-outline" as IoniconName }
      : schedule.status === "open"
      ? {
          bg: COLORS.accentTint,
          border: "rgba(48, 209, 88, 0.34)",
          text: COLORS.statusOpenText,
          icon: "checkmark-circle" as IoniconName,
        }
      : schedule.status === "closed"
        ? {
            bg: COLORS.redTint,
            border: "rgba(255, 69, 58, 0.34)",
            text: COLORS.statusClosedText,
            icon: "close-circle" as IoniconName,
          }
        : {
            bg: COLORS.neutralChip,
            border: COLORS.separator,
            text: COLORS.textSecondary,
            icon: "help-circle-outline" as IoniconName,
          };

  const headline = scheduleHeadline(schedule);
  const label = statusOnly
    ? schedule.status === "open"
      ? "Open"
      : schedule.status === "closed"
        ? "Closed"
        : "Unknown"
    : compact
      ? headline.replace(/ now$/i, "")
      : headline;

  return (
    <View
      accessible
      accessibilityRole="text"
      accessibilityLabel={label}
      style={[
        styles.badge,
        {
          backgroundColor: palette.bg,
          borderColor: increaseContrast ? palette.text : palette.border,
          borderWidth: increaseContrast ? 1 : StyleSheet.hairlineWidth,
        },
      ]}
    >
      {!compact && <Ionicons name={palette.icon} size={14} color={palette.text} />}
      <Text style={[styles.badgeText, { color: palette.text }]}>
        {label}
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
          borderColor: isVerified
            ? "rgba(10, 132, 255, 0.34)"
            : COLORS.separator,
          borderWidth: StyleSheet.hairlineWidth,
        },
      ]}
    >
      <Ionicons
        name={isVerified ? "shield-checkmark" : "flask-outline"}
        size={13}
        color={isVerified ? COLORS.statusBlueText : COLORS.textSecondary}
      />
      <Text
        style={[
          styles.badgeText,
          { color: isVerified ? COLORS.statusBlueText : COLORS.textSecondary },
        ]}
      >
        {isVerified ? "Verified" : spot.isSampleData ? "Sample" : "MSU listing"}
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
        <Text style={styles.conditionStatus}>
          {condition.statusLabel}
        </Text>
        {!compact && (
          <Text style={styles.conditionDetail}>
            {condition.detailNote}
          </Text>
        )}
      </View>
    </View>
  );
}

export function SpotAttributeChips({
  spot,
  increaseContrast = false,
  compact = false,
}: {
  spot: StudySpot;
  increaseContrast?: boolean;
  compact?: boolean;
}) {
  const chips: { label: string; icon: IoniconName }[] = [];
  if (spot.bookingUrl && spot.maxGroupSize) {
    chips.push({ label: `Up to ${spot.maxGroupSize}`, icon: "people-outline" });
  }
  if (spot.bookingUrl) chips.push({ label: "Reserve", icon: "calendar-outline" });
  if (spot.typicalNoise !== "unknown") {
    chips.push({ label: NOISE_LABELS[spot.typicalNoise], icon: getNoiseIconName(spot.typicalNoise) });
  }
  if (!spot.bookingUrl && spot.privacy !== "unknown") {
    chips.push({ label: PRIVACY_LABELS[spot.privacy], icon: getPrivacyIconName(spot.privacy) });
  }

  return (
    <View style={[styles.chipsRow, compact && styles.chipsRowCompact]}>
      {chips.map(({ label, icon }) => (
        <View
          key={label}
          style={[
            styles.chip,
            compact && styles.chipCompact,
            increaseContrast && styles.chipHighContrast,
          ]}
        >
          <Ionicons
            name={icon}
            size={compact ? 12 : 14}
            color={COLORS.textSecondary}
          />
          <Text style={[styles.chipText, compact && styles.chipTextCompact]}>
            {label}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    maxWidth: "100%",
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.pill,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  badgeText: {
    flexShrink: 1,
    ...TYPE.footnoteEmphasized,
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
    ...TYPE.footnoteEmphasized,
    color: COLORS.textPrimary,
  },
  conditionDetail: {
    ...TYPE.caption1,
    color: COLORS.textMuted,
  },
  chipsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    flexShrink: 1,
  },
  chipsRowCompact: {
    maxWidth: "100%",
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: COLORS.neutralChip,
    borderRadius: RADII.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  chipCompact: {
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    flexShrink: 1,
  },
  chipHighContrast: {
    borderWidth: 1,
    borderColor: COLORS.separatorHighContrast,
  },
  chipText: {
    ...TYPE.footnote,
    fontWeight: "500",
    color: COLORS.textSecondary,
  },
  chipTextCompact: {
    ...TYPE.caption1,
    flexShrink: 1,
  },
});
