import React, { useState } from "react";
import {
  AccessibilityInfo,
  Keyboard,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import * as Haptics from "expo-haptics";
import Ionicons from "@expo/vector-icons/Ionicons";
import { NOISE_LABELS, OCCUPANCY_LABELS } from "@/lib/spots/constants";
import { createObservationEvent } from "@/lib/spots/observations";
import type {
  NoiseLevel,
  ObservationEvent,
  OccupancyLevel,
  StudySpot,
} from "@/lib/spots/types";
import { useAccessibilityPreferences } from "../hooks/useAccessibilityPreferences";
import { COLORS, RADII, SPACING, TYPE } from "../theme";
import { getNoiseIconName } from "./SpotBadges";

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

type ParsedHeadcount =
  | { valid: true; value: number | null; error: null }
  | { valid: false; value: null; error: string };

type SavedConfirmation = {
  summary: string;
  timeLabel: string;
};

function parseHeadcount(raw: string): ParsedHeadcount {
  const trimmed = raw.trim();
  if (trimmed === "") {
    return { valid: true, value: null, error: null };
  }
  if (!/^\d+$/.test(trimmed)) {
    return {
      valid: false,
      value: null,
      error: "Enter a whole number (0 or more), or leave blank.",
    };
  }
  const parsed = Number(trimmed);
  if (!Number.isSafeInteger(parsed) || parsed < 0) {
    return {
      valid: false,
      value: null,
      error: "Enter a whole number (0 or more).",
    };
  }
  return { valid: true, value: parsed, error: null };
}

function formatOccupancyShort(level: Exclude<OccupancyLevel, "unknown">): string {
  return OCCUPANCY_LABELS[level].replace(" occupancy", "");
}

function formatSummary(
  occupancy: OccupancyLevel | null,
  noise: NoiseLevel | null,
  approximateCount: number | null,
): string {
  const parts: string[] = [];
  if (occupancy && occupancy !== "unknown") {
    parts.push(formatOccupancyShort(occupancy));
  }
  if (noise && noise !== "unknown") {
    parts.push(NOISE_LABELS[noise]);
  }
  if (approximateCount !== null) {
    parts.push(
      `~${approximateCount} ${approximateCount === 1 ? "person" : "people"}`,
    );
  }
  return parts.join(" · ");
}

function formatTimeLabel(isoTimestamp: string): string {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) {
    return "just now";
  }
  return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

function CategoryField<T extends string>({ title, choices, selected, onSelect, labels, icon }: {
  title: string;
  choices: T[];
  selected: T | null;
  onSelect: (level: T) => void;
  labels: Record<T, string>;
  icon: (level: T) => React.ComponentProps<typeof Ionicons>["name"];
}) {
  const { increaseContrast } = useAccessibilityPreferences();
  return (
    <View style={styles.fieldGroup}>
      <Text accessibilityRole="header" style={styles.fieldLabel}>{title}</Text>
      <View style={styles.pillRow}>
        {choices.map(level => {
          const active = selected === level;
          return (
            <Pressable key={level} accessibilityRole="button" accessibilityLabel={labels[level]}
              accessibilityState={{ selected: active }} onPress={() => onSelect(level)}
              style={({ pressed }) => [
                styles.choicePill,
                { borderColor: active ? COLORS.accent : increaseContrast ? COLORS.separatorHighContrast : COLORS.borderSubtle },
                active && { backgroundColor: COLORS.accentTint },
                pressed && styles.controlPressed,
              ]}>
              <Ionicons name={active ? "checkmark" : icon(level)} size={16}
                color={active ? COLORS.brandGlow : COLORS.textMuted} />
              <Text style={{ ...TYPE.footnoteEmphasized, color: active ? COLORS.statusOpenText : COLORS.textPrimary }}>
                {labels[level].replace(" occupancy", "")}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function ObservationLogForm({
  spot,
  onAddObservation,
}: {
  spot: StudySpot;
  onAddObservation: (event: ObservationEvent) => void;
}) {
  const { increaseContrast, reduceMotion } = useAccessibilityPreferences();
  const [occInput, setOccInput] = useState<Exclude<OccupancyLevel, "unknown"> | null>(null);
  const [noiseInput, setNoiseInput] = useState<Exclude<NoiseLevel, "unknown"> | null>(null);
  const [countInput, setCountInput] = useState("");
  const [isCountFocused, setIsCountFocused] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [savedConfirmation, setSavedConfirmation] =
    useState<SavedConfirmation | null>(null);

  const parsedCount = parseHeadcount(countInput);
  const hasCategory = occInput !== null || noiseInput !== null;
  const hasAnyInput = hasCategory || countInput.trim().length > 0;
  const canSubmit = hasCategory && parsedCount.valid;

  const selectionSummary = formatSummary(occInput, noiseInput, parsedCount.valid ? parsedCount.value : null);

  const separatorColor = increaseContrast
    ? COLORS.separatorHighContrast
    : COLORS.separator;
  const unselectedBorderColor = increaseContrast
    ? COLORS.separatorHighContrast
    : COLORS.borderSubtle;

  const clearFeedback = () => {
    setFormError(null);
    setSavedConfirmation(null);
  };

  const handleSelectOccupancy = (level: Exclude<OccupancyLevel, "unknown">) => {
    Haptics.selectionAsync().catch(() => {});
    clearFeedback();
    setOccInput((prev) => (prev === level ? null : level));
  };

  const handleSelectNoise = (level: Exclude<NoiseLevel, "unknown">) => {
    Haptics.selectionAsync().catch(() => {});
    clearFeedback();
    setNoiseInput((prev) => (prev === level ? null : level));
  };

  const handleChangeCount = (next: string) => {
    clearFeedback();
    setCountInput(next);
  };

  const handleClearAll = () => {
    Haptics.selectionAsync().catch(() => {});
    setOccInput(null);
    setNoiseInput(null);
    setCountInput("");
    clearFeedback();
  };

  const handleSubmitCheck = () => {
    clearFeedback();

    if (!parsedCount.valid) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(
        () => {},
      );
      setFormError(parsedCount.error);
      AccessibilityInfo.announceForAccessibility(parsedCount.error);
      return;
    }

    const result = createObservationEvent({
      spot,
      occupancy: occInput,
      noise: noiseInput,
      approximateCount: parsedCount.value,
      sourceClass: "student_report",
      contributorRef: "local-student-session",
    });

    if (!result.ok) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(
        () => {},
      );
      setFormError(result.error);
      AccessibilityInfo.announceForAccessibility(result.error);
      return;
    }

    Keyboard.dismiss();
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
      () => {},
    );
    onAddObservation(result.event);

    const summary = formatSummary(
      result.event.occupancy,
      result.event.noise,
      result.event.approximateCount,
    );
    const timeLabel = formatTimeLabel(result.event.observedAt);
    setSavedConfirmation({ summary, timeLabel });
    AccessibilityInfo.announceForAccessibility(
      `Saved to this session at ${timeLabel}. ${summary}.`,
    );

    setOccInput(null);
    setNoiseInput(null);
    setCountInput("");
  };

  const helperText = savedConfirmation || !parsedCount.valid
    ? null
    : !hasCategory
      ? countInput.trim().length > 0
        ? "Select occupancy or noise to save this headcount."
        : "Select occupancy, noise, or both to save."
      : selectionSummary;

  const submitAccessibilityHint = !parsedCount.valid
    ? "Fix the headcount value to enable saving"
    : !hasCategory
      ? "Select occupancy or noise to enable saving"
      : `Saves ${selectionSummary} to this local session only`;

  return (
    <View style={[styles.root, { borderTopColor: separatorColor }]}>
      <View style={styles.headerRow}>
        <Text style={[styles.hint, { flex: 1 }]}>Only you can see this check-in. It clears when the app restarts.</Text>
        {hasAnyInput && (
          <Pressable accessibilityRole="button" accessibilityLabel="Clear check-in"
            style={styles.inputClearBtn} onPress={handleClearAll}>
            <Text style={styles.clearLinkText}>Clear</Text>
          </Pressable>
        )}
      </View>
      <CategoryField title="Occupancy" choices={OCCUPANCY_CHOICES} selected={occInput}
        onSelect={handleSelectOccupancy} labels={OCCUPANCY_LABELS} icon={() => "people-outline"} />
      <CategoryField title="Noise" choices={NOISE_CHOICES} selected={noiseInput}
        onSelect={handleSelectNoise} labels={NOISE_LABELS} icon={getNoiseIconName} />

      <View style={styles.fieldGroup}>
        <View style={styles.fieldLabelRow}>
          <Ionicons name="person-outline" size={14} color={COLORS.textMuted} />
          <Text style={styles.fieldLabel}>Approximate headcount (optional)</Text>
        </View>

        <View
          style={[
            styles.inputWrap,
            {
              borderColor: !parsedCount.valid
                ? COLORS.red
                : isCountFocused
                  ? COLORS.accent
                  : unselectedBorderColor,
              borderWidth:
                !parsedCount.valid || isCountFocused || increaseContrast
                  ? 1
                  : StyleSheet.hairlineWidth,
            },
          ]}
        >
          <TextInput
            value={countInput}
            onChangeText={handleChangeCount}
            onFocus={() => setIsCountFocused(true)}
            onBlur={() => setIsCountFocused(false)}
            onSubmitEditing={() => Keyboard.dismiss()}
            keyboardType="number-pad"
            returnKeyType="done"
            maxLength={4}
            textContentType="none"
            autoCorrect={false}
            placeholder="Leave blank if not counted"
            placeholderTextColor={COLORS.textMuted}
            accessibilityLabel="Approximate headcount, optional"
            accessibilityHint="Enter a whole number of people, or leave blank"
            style={styles.numberInput}
          />
          {countInput.length > 0 && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Clear headcount"
              onPress={() => handleChangeCount("")}
              style={({ pressed }) => [
                styles.inputClearBtn,
                pressed && styles.controlPressed,
              ]}
            >
              <Ionicons
                name="close-circle"
                size={18}
                color={COLORS.textMuted}
              />
            </Pressable>
          )}
        </View>

        {!parsedCount.valid && (
          <View
            accessibilityLiveRegion="polite"
            accessibilityRole="text"
            style={styles.inlineErrorRow}
          >
            <Ionicons
              name="alert-circle"
              size={15}
              color={COLORS.statusClosedText}
            />
            <Text style={styles.inlineErrorText}>{parsedCount.error}</Text>
          </View>
        )}
      </View>

      {formError && (
        <View
          accessibilityLiveRegion="polite"
          style={[
            styles.feedbackBanner,
            styles.errorBanner,
            increaseContrast && { borderColor: COLORS.red, borderWidth: 1 },
          ]}
        >
          <Ionicons
            name="alert-circle"
            size={18}
            color={COLORS.statusClosedText}
            style={styles.bannerIcon}
          />
          <Text style={styles.errorBannerText}>{formError}</Text>
        </View>
      )}

      {savedConfirmation && (
        <View
          accessibilityLiveRegion="polite"
          style={[
            styles.feedbackBanner,
            styles.successBanner,
            increaseContrast && { borderColor: COLORS.accent, borderWidth: 1 },
          ]}
        >
          <Ionicons
            name="checkmark-circle"
            size={18}
            color={COLORS.statusOpenText}
            style={styles.bannerIcon}
          />
          <View style={styles.bannerBody}>
            <Text style={styles.successBannerTitle}>
              Saved to this session · {savedConfirmation.timeLabel}
            </Text>
            <Text style={styles.successBannerDetail}>
              {savedConfirmation.summary}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Dismiss confirmation"
            onPress={() => setSavedConfirmation(null)}
            style={({ pressed }) => [
              styles.bannerDismissBtn,
              pressed && styles.controlPressed,
            ]}
          >
            <Ionicons name="close" size={16} color={COLORS.statusOpenText} />
          </Pressable>
        </View>
      )}

      <View style={styles.submitSection}>
        {helperText && (
          <Text
            accessibilityLiveRegion="polite"
            style={[styles.statusLine, canSubmit && styles.statusLineReady]}
          >
            {helperText}
          </Text>
        )}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Save check-in for ${spot.name}`}
          accessibilityHint={submitAccessibilityHint}
          accessibilityState={{ disabled: !canSubmit }}
          disabled={!canSubmit}
          onPress={handleSubmitCheck}
          style={({ pressed }) => [
            styles.submitBtn,
            canSubmit ? styles.submitBtnReady : styles.submitBtnDisabled,
            increaseContrast &&
              !canSubmit && {
                borderWidth: 1,
                borderColor: COLORS.separatorHighContrast,
              },
            canSubmit && pressed && styles.submitBtnPressed,
            canSubmit && pressed && !reduceMotion && styles.submitBtnScale,
          ]}
        >
          <Ionicons
            name="checkmark-circle-outline"
            size={18}
            color={canSubmit ? COLORS.brandInkOnAccent : COLORS.textMuted}
          />
          <Text
            style={[
              styles.submitBtnText,
              !canSubmit && styles.submitBtnTextDisabled,
            ]}
          >
            Save to this session
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    marginTop: SPACING.xs,
    paddingTop: SPACING.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: SPACING.md,
  },
  headerRow: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: SPACING.sm,
  },





  clearLinkText: {
    ...TYPE.footnoteEmphasized,
    color: COLORS.textSecondary,
  },
  hint: {
    ...TYPE.footnote,
    color: COLORS.textMuted,
  },
  fieldGroup: {
    gap: SPACING.sm,
  },
  fieldLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  fieldLabel: {
    ...TYPE.footnoteEmphasized,
    color: COLORS.textSecondary,
  },
  pillRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: SPACING.sm,
  },
  choicePill: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: COLORS.surfaceControl,
    borderRadius: RADII.pill,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },


  controlPressed: {
    backgroundColor: COLORS.surfaceControlPressed,
  },


  inputWrap: {
    minHeight: 46,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.surfaceControl,
    borderRadius: RADII.md,
    paddingLeft: 14,
    paddingRight: 2,
  },
  numberInput: {
    flex: 1,
    minHeight: 44,
    paddingVertical: 10,
    ...TYPE.subhead,
    color: COLORS.textPrimary,
  },
  inputClearBtn: {
    width: 44,
    height: 44,
    borderRadius: RADII.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  inlineErrorRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  inlineErrorText: {
    ...TYPE.footnote,
    color: COLORS.statusClosedText,
    flexShrink: 1,
  },
  feedbackBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.sm,
    borderRadius: RADII.md,
    paddingLeft: SPACING.md,
    paddingRight: SPACING.sm,
    paddingVertical: SPACING.sm,
    borderWidth: StyleSheet.hairlineWidth,
  },
  errorBanner: {
    backgroundColor: COLORS.redTint,
    borderColor: "rgba(255, 69, 58, 0.34)",
    paddingRight: SPACING.md,
    paddingVertical: 10,
  },
  successBanner: {
    backgroundColor: COLORS.accentTint,
    borderColor: "rgba(48, 209, 88, 0.34)",
    paddingRight: 2,
    paddingVertical: 2,
  },
  bannerIcon: {
    flexShrink: 0,
  },
  bannerBody: {
    flex: 1,
    paddingVertical: 6,
    gap: 2,
  },
  errorBannerText: {
    ...TYPE.footnoteEmphasized,
    color: COLORS.statusClosedText,
    flex: 1,
  },
  successBannerTitle: {
    ...TYPE.footnoteEmphasized,
    color: COLORS.statusOpenText,
  },
  successBannerDetail: {
    ...TYPE.footnote,
    color: COLORS.textPrimary,
  },
  bannerDismissBtn: {
    width: 44,
    height: 44,
    borderRadius: RADII.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  submitSection: {
    gap: SPACING.sm,
  },
  statusLine: {
    ...TYPE.footnote,
    color: COLORS.textMuted,
  },
  statusLineReady: {
    color: COLORS.textSecondary,
  },
  submitBtn: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: SPACING.sm,
    borderRadius: RADII.pill,
    paddingHorizontal: SPACING.lg,
    paddingVertical: 12,
  },
  submitBtnReady: {
    backgroundColor: COLORS.accent,
  },
  submitBtnDisabled: {
    backgroundColor: COLORS.surfaceControl,
  },
  submitBtnPressed: {
    backgroundColor: COLORS.accentPressed,
  },
  submitBtnScale: {
    transform: [{ scale: 0.985 }],
  },
  submitBtnText: {
    ...TYPE.subheadEmphasized,
    fontWeight: "700",
    color: COLORS.brandInkOnAccent,
  },
  submitBtnTextDisabled: {
    color: COLORS.textMuted,
    fontWeight: "600",
  },
});
