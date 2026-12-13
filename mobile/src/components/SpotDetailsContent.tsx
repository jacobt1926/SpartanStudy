import React, { useState } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import * as Haptics from "expo-haptics";
import { Ionicons } from "@expo/vector-icons";
import {
  ACCESS_LABELS,
  COORDINATE_ACCURACY_LABELS,
  GROUP_LABELS,
  NOISE_LABELS,
  OCCUPANCY_LABELS,
  OUTLET_LABELS,
  POSTED_QUIET_RULE_LABELS,
  PRIVACY_LABELS,
  SPOT_TYPE_LABELS,
  TRI_STATE_LABELS,
} from "@/lib/spots/constants";
import { createObservationEvent } from "@/lib/spots/observations";
import type {
  CurrentConditionSummary,
  NoiseLevel,
  ObservationEvent,
  OccupancyLevel,
  ScheduleEvaluation,
  StudySpot,
  TriState,
} from "@/lib/spots/types";
import { COLORS, RADII } from "../theme";
import {
  formatCapacity,
  getAccessibilitySummaryText,
  getConditionSubtext,
  openDirectionsToSpot,
} from "../utils/spotFormatting";
import { VerificationBadge } from "./SpotBadges";

const OCCUPANCY_CHOICES: Exclude<OccupancyLevel, "unknown">[] = [
  "empty",
  "low",
  "moderate",
  "high",
  "full",
];

const NOISE_CHOICES: Exclude<NoiseLevel, "unknown">[] = [
  "silent",
  "quiet",
  "conversational",
  "loud",
];

function TriStateTile({ label, value }: { label: string; value: TriState }) {
  const color =
    value === "yes"
      ? COLORS.accent
      : value === "no"
        ? COLORS.red
        : COLORS.textSecondary;

  return (
    <View style={styles.detailTile}>
      <Text style={styles.detailTileLabel}>{label}</Text>
      <Text style={[styles.detailTileValue, { color }]}>
        {TRI_STATE_LABELS[value]}
      </Text>
    </View>
  );
}

function Accordion({
  title,
  hint,
  rightBadge,
  children,
}: {
  title: string;
  hint?: string;
  rightBadge?: React.ReactNode;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);

  return (
    <View style={styles.accordion}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => {
          Haptics.selectionAsync().catch(() => {});
          setOpen((prev) => !prev);
        }}
        style={styles.accordionHeader}
      >
        <View style={styles.accordionTitleCol}>
          <Text style={styles.accordionTitle}>{title}</Text>
          {hint ? <Text style={styles.accordionHint}>{hint}</Text> : null}
        </View>
        <View style={styles.accordionRight}>
          {rightBadge}
          <Ionicons
            name={open ? "chevron-up" : "chevron-down"}
            size={18}
            color={COLORS.textMuted}
          />
        </View>
      </Pressable>
      {open && <View style={styles.accordionBody}>{children}</View>}
    </View>
  );
}

export function SpotDetailsContent({
  spot,
  condition,
  schedule,
  showOnMapButton = false,
  onShowOnMap,
  onAddObservation,
}: {
  spot: StudySpot;
  condition: CurrentConditionSummary;
  schedule: ScheduleEvaluation;
  showOnMapButton?: boolean;
  onShowOnMap?: () => void;
  onAddObservation: (event: ObservationEvent) => void;
}) {
  const [occInput, setOccInput] = useState<OccupancyLevel | null>(null);
  const [noiseInput, setNoiseInput] = useState<NoiseLevel | null>(null);
  const [countInput, setCountInput] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  const primaryPhoto = spot.photos[0];
  const occupancyHeadline = condition.hasDisagreement
    ? "Disputed"
    : condition.occupancy === "unknown"
      ? "Unknown"
      : OCCUPANCY_LABELS[condition.occupancy].replace(" occupancy", "");

  const isPublicAccess =
    spot.access.length === 1 && spot.access[0] === "public";

  const handleSubmitCheck = () => {
    setFormError(null);
    setFormSuccess(null);

    const parsedCount =
      countInput.trim() === "" ? null : Number(countInput.trim());

    const result = createObservationEvent({
      spot,
      occupancy: occInput,
      noise: noiseInput,
      approximateCount: parsedCount,
      sourceClass: "trained_verifier",
      contributorRef: "local-verifier-session",
    });

    if (!result.ok) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(
        () => {},
      );
      setFormError(result.error);
      return;
    }

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
      () => {},
    );
    onAddObservation(result.event);
    setOccInput(null);
    setNoiseInput(null);
    setCountInput("");
    setFormSuccess("Observation saved to this session.");
  };

  return (
    <View style={styles.root}>
      {/* Quick-glance 2x2 tiles */}
      <View style={styles.glanceGrid}>
        <View style={styles.glanceTile}>
          <Text style={styles.glanceLabel}>OCCUPANCY</Text>
          <Text style={styles.glanceValue}>{occupancyHeadline}</Text>
          <Text style={styles.glanceSub}>{getConditionSubtext(condition)}</Text>
        </View>

        <View style={styles.glanceTile}>
          <Text style={styles.glanceLabel}>NOISE</Text>
          <Text style={styles.glanceValue}>
            {NOISE_LABELS[spot.typicalNoise]}
          </Text>
          <Text style={styles.glanceSub}>
            {condition.noise !== "unknown" &&
            condition.noise !== spot.typicalNoise
              ? `Now: ${NOISE_LABELS[condition.noise]}`
              : "Typical level"}
          </Text>
        </View>

        <View style={styles.glanceTile}>
          <Text style={styles.glanceLabel}>PRIVACY</Text>
          <Text style={styles.glanceValue}>{PRIVACY_LABELS[spot.privacy]}</Text>
          <Text style={styles.glanceSub}>
            {GROUP_LABELS[spot.groupSuitability]}
          </Text>
        </View>

        <View style={styles.glanceTile}>
          <Text style={styles.glanceLabel}>OUTLETS</Text>
          <Text style={styles.glanceValue}>
            {OUTLET_LABELS[spot.outlets].replace("Outlets ", "")}
          </Text>
          <Text style={styles.glanceSub}>{formatCapacity(spot)}</Text>
        </View>
      </View>

      <Text style={styles.description}>{spot.description}</Text>

      <View style={styles.photoPlaceholder}>
        <Ionicons name="image-outline" size={20} color={COLORS.textMuted} />
        <Text style={styles.photoCaption}>
          {primaryPhoto?.caption ?? "No verified photo yet"}
        </Text>
      </View>

      <View style={styles.factsBox}>
        <View style={styles.factRow}>
          <Text style={styles.factLabel}>Hours</Text>
          <Text style={styles.factText}>
            <Text style={styles.factBold}>{schedule.label}</Text> ·{" "}
            {schedule.detail}
          </Text>
        </View>

        <View style={styles.factRow}>
          <Text style={styles.factLabel}>Getting there</Text>
          <Text style={styles.factText}>
            {spot.entranceNote} {spot.indoorDirections}
          </Text>
        </View>

        {!isPublicAccess && (
          <View style={styles.factRow}>
            <Text style={styles.factLabel}>Access</Text>
            <Text style={styles.factText}>
              {spot.access.map((item) => ACCESS_LABELS[item]).join(", ")} —{" "}
              {spot.accessDetails}
            </Text>
          </View>
        )}

        <View style={styles.actionRow}>
          <Pressable
            accessibilityRole="button"
            onPress={() => openDirectionsToSpot(spot)}
            style={styles.actionSecondaryBtn}
          >
            <Ionicons name="walk-outline" size={16} color={COLORS.textPrimary} />
            <Text style={styles.actionSecondaryText}>Directions in Maps</Text>
          </Pressable>

          {showOnMapButton && onShowOnMap && (
            <Pressable
              accessibilityRole="button"
              onPress={onShowOnMap}
              style={styles.actionSecondaryBtn}
            >
              <Ionicons name="map-outline" size={16} color={COLORS.accent} />
              <Text style={[styles.actionSecondaryText, { color: COLORS.accent }]}>
                Show on map
              </Text>
            </Pressable>
          )}
        </View>
      </View>

      <Accordion
        title="Space, hours & amenities"
        hint={SPOT_TYPE_LABELS[spot.spotType]}
      >
        <View style={styles.detailGrid}>
          <View style={styles.detailTile}>
            <Text style={styles.detailTileLabel}>Area / room</Text>
            <Text style={styles.detailTileValue}>{spot.roomOrArea}</Text>
          </View>
          <View style={styles.detailTile}>
            <Text style={styles.detailTileLabel}>Quiet policy</Text>
            <Text style={styles.detailTileValue}>
              {POSTED_QUIET_RULE_LABELS[spot.postedQuietRule]}
            </Text>
          </View>
          <View style={styles.detailTile}>
            <Text style={styles.detailTileLabel}>Access</Text>
            <Text style={styles.detailTileValue}>
              {spot.access.map((item) => ACCESS_LABELS[item]).join(", ")}
            </Text>
          </View>
          <View style={styles.detailTile}>
            <Text style={styles.detailTileLabel}>Capacity</Text>
            <Text style={styles.detailTileValue}>{formatCapacity(spot)}</Text>
          </View>
        </View>
        <Text style={styles.noteText}>
          <Text style={styles.factBold}>
            Weekly hours ({spot.hours.timezone}):{" "}
          </Text>
          {spot.hours.displaySummary}
        </Text>
        <Text style={styles.noteText}>{spot.accessDetails}</Text>
        {spot.amenitiesNote && (
          <Text style={styles.noteText}>{spot.amenitiesNote}</Text>
        )}
        <Text style={styles.noteText}>{spot.capacity.boundaryNote}</Text>
      </Accordion>

      <Accordion
        title="Accessibility features"
        hint={getAccessibilitySummaryText(spot)}
      >
        <View style={styles.detailGrid}>
          <TriStateTile
            label="Step-free entrance"
            value={spot.accessibility.stepFreeEntrance}
          />
          <TriStateTile
            label="Step-free route"
            value={spot.accessibility.stepFreeRoute}
          />
          <TriStateTile
            label="Elevator needed"
            value={spot.accessibility.elevatorNeeded}
          />
          <TriStateTile
            label="Elevator available"
            value={spot.accessibility.elevatorAvailable}
          />
          <TriStateTile
            label="Accessible seating"
            value={spot.accessibility.accessibleSeating}
          />
          <TriStateTile
            label="Accessible restroom"
            value={spot.accessibility.accessibleRestroomNearby}
          />
        </View>
        <Text style={styles.noteText}>{spot.accessibility.details}</Text>
        {spot.accessibility.sensoryNotes && (
          <Text style={styles.noteText}>
            Sensory notes: {spot.accessibility.sensoryNotes}
          </Text>
        )}
      </Accordion>

      <Accordion
        title="Data trust & verifier check"
        rightBadge={<VerificationBadge spot={spot} />}
      >
        <Text style={styles.noteText}>
          <Text style={styles.factBold}>Condition evidence: </Text>
          {condition.statusLabel} — {condition.detailNote}
        </Text>
        <Text style={styles.noteText}>
          <Text style={styles.factBold}>Pin precision: </Text>
          {COORDINATE_ACCURACY_LABELS[spot.coordinateAccuracy]}
        </Text>
        <Text style={styles.noteText}>
          <Text style={styles.factBold}>Source: </Text>
          {spot.verificationSource}
        </Text>

        <View style={styles.checkForm}>
          <Text style={styles.checkHint}>
            Log a timestamped verifier check in this local session:
          </Text>

          <Text style={styles.fieldLabel}>Occupancy</Text>
          <View style={styles.pillRow}>
            {OCCUPANCY_CHOICES.map((level) => {
              const active = occInput === level;
              return (
                <Pressable
                  key={level}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() =>
                    setOccInput((prev) => (prev === level ? null : level))
                  }
                  style={[styles.choicePill, active && styles.choicePillActive]}
                >
                  <Text
                    style={[
                      styles.choicePillText,
                      active && styles.choicePillTextActive,
                    ]}
                  >
                    {OCCUPANCY_LABELS[level].replace(" occupancy", "")}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.fieldLabel}>Observed noise</Text>
          <View style={styles.pillRow}>
            {NOISE_CHOICES.map((level) => {
              const active = noiseInput === level;
              return (
                <Pressable
                  key={level}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() =>
                    setNoiseInput((prev) => (prev === level ? null : level))
                  }
                  style={[styles.choicePill, active && styles.choicePillActive]}
                >
                  <Text
                    style={[
                      styles.choicePillText,
                      active && styles.choicePillTextActive,
                    ]}
                  >
                    {NOISE_LABELS[level]}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.fieldLabel}>
            Approximate headcount (optional)
          </Text>
          <TextInput
            value={countInput}
            onChangeText={setCountInput}
            keyboardType="number-pad"
            placeholder="Leave blank if not counted"
            placeholderTextColor={COLORS.textMuted}
            style={styles.numberInput}
          />

          {formError && (
            <Text style={styles.feedbackError}>{formError}</Text>
          )}
          {formSuccess && (
            <Text style={styles.feedbackSuccess}>{formSuccess}</Text>
          )}

          <Pressable
            accessibilityRole="button"
            onPress={handleSubmitCheck}
            style={styles.submitBtn}
          >
            <Text style={styles.submitBtnText}>Save observation</Text>
          </Pressable>
        </View>
      </Accordion>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: 14,
  },
  glanceGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  glanceTile: {
    width: "48.6%",
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADII.md,
    padding: 12,
    gap: 3,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.borderSubtle,
  },
  glanceLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: COLORS.textMuted,
    letterSpacing: 0.4,
  },
  glanceValue: {
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.textPrimary,
  },
  glanceSub: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  description: {
    fontSize: 15,
    lineHeight: 22,
    color: COLORS.textPrimary,
  },
  photoPlaceholder: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADII.md,
    padding: 14,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: COLORS.borderSubtle,
  },
  photoCaption: {
    flex: 1,
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  factsBox: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADII.md,
    padding: 14,
    gap: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.borderSubtle,
  },
  factRow: {
    gap: 3,
  },
  factLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.textMuted,
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  factText: {
    fontSize: 14,
    lineHeight: 20,
    color: COLORS.textPrimary,
  },
  factBold: {
    fontWeight: "700",
    color: COLORS.white,
  },
  actionRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    paddingTop: 4,
  },
  actionSecondaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(255, 255, 255, 0.08)",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADII.pill,
  },
  actionSecondaryText: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.textPrimary,
  },
  accordion: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADII.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.borderSubtle,
    overflow: "hidden",
  },
  accordionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 14,
    gap: 10,
  },
  accordionTitleCol: {
    flex: 1,
    gap: 2,
  },
  accordionTitle: {
    fontSize: 15,
    fontWeight: "600",
    color: COLORS.textPrimary,
  },
  accordionHint: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  accordionRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  accordionBody: {
    paddingHorizontal: 14,
    paddingBottom: 14,
    gap: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.borderSubtle,
    paddingTop: 12,
  },
  detailGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  detailTile: {
    width: "48.5%",
    backgroundColor: COLORS.surfaceGrouped,
    borderRadius: RADII.sm,
    padding: 10,
    gap: 2,
  },
  detailTileLabel: {
    fontSize: 11,
    color: COLORS.textMuted,
  },
  detailTileValue: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.textPrimary,
  },
  noteText: {
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.textSecondary,
  },
  checkForm: {
    marginTop: 4,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.borderSubtle,
    gap: 10,
  },
  checkHint: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.textMuted,
  },
  pillRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 7,
  },
  choicePill: {
    backgroundColor: COLORS.surfaceGrouped,
    borderRadius: RADII.pill,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  choicePillActive: {
    backgroundColor: COLORS.accentTint,
    borderColor: COLORS.accent,
  },
  choicePillText: {
    fontSize: 13,
    fontWeight: "500",
    color: COLORS.textSecondary,
  },
  choicePillTextActive: {
    color: COLORS.accent,
    fontWeight: "700",
  },
  numberInput: {
    backgroundColor: COLORS.surfaceGrouped,
    borderRadius: RADII.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: COLORS.textPrimary,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  feedbackError: {
    fontSize: 13,
    color: COLORS.red,
  },
  feedbackSuccess: {
    fontSize: 13,
    color: COLORS.accent,
  },
  submitBtn: {
    backgroundColor: COLORS.accent,
    borderRadius: RADII.pill,
    paddingVertical: 11,
    alignItems: "center",
    marginTop: 2,
  },
  submitBtnText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#04160A",
  },
});
