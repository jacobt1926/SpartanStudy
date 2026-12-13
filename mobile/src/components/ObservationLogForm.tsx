import React, { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import * as Haptics from "expo-haptics";
import { NOISE_LABELS, OCCUPANCY_LABELS } from "@/lib/spots/constants";
import { createObservationEvent } from "@/lib/spots/observations";
import type {
  NoiseLevel,
  ObservationEvent,
  OccupancyLevel,
  StudySpot,
} from "@/lib/spots/types";
import { COLORS, RADII } from "../theme";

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

/**
 * Preserved observation logging form for verifier/student check-ins.
 * Temporarily detached from SpotDetailsContent until live reporting is ready.
 */
export function ObservationLogForm({
  spot,
  onAddObservation,
}: {
  spot: StudySpot;
  onAddObservation: (event: ObservationEvent) => void;
}) {
  const [occInput, setOccInput] = useState<OccupancyLevel | null>(null);
  const [noiseInput, setNoiseInput] = useState<NoiseLevel | null>(null);
  const [countInput, setCountInput] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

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

      <Text style={styles.fieldLabel}>Approximate headcount (optional)</Text>
      <TextInput
        value={countInput}
        onChangeText={setCountInput}
        keyboardType="number-pad"
        placeholder="Leave blank if not counted"
        placeholderTextColor={COLORS.textMuted}
        style={styles.numberInput}
      />

      {formError && <Text style={styles.feedbackError}>{formError}</Text>}
      {formSuccess && <Text style={styles.feedbackSuccess}>{formSuccess}</Text>}

      <Pressable
        accessibilityRole="button"
        onPress={handleSubmitCheck}
        style={styles.submitBtn}
      >
        <Text style={styles.submitBtnText}>Save observation</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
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
