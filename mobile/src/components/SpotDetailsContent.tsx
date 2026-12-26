import React, { useEffect, useState } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import * as Haptics from "expo-haptics";
import Ionicons from "@expo/vector-icons/Ionicons";
import {
  ACCESS_LABELS,
  GROUP_LABELS,
  NOISE_LABELS,
  POSTED_QUIET_RULE_LABELS,
  PRIVACY_LABELS,
  TRI_STATE_LABELS,
} from "@/lib/spots/constants";
import { getSpotHoursBreakdown } from "@/lib/spots/schedule";
import type {
  CurrentConditionSummary,
  ObservationEvent,
  ScheduleEvaluation,
  StudySpot,
  TriState,
} from "@/lib/spots/types";
import { useAccessibilityPreferences } from "../hooks/useAccessibilityPreferences";
import { COLORS, RADII, SPACING, TYPE } from "../theme";
import {
  formatCapacity,
  getAccessibilitySummaryText,
  openSpotLink,
  openDirectionsToSpot,
  shareSpot,
} from "../utils/spotFormatting";
import { ObservationLogForm } from "./ObservationLogForm";
import { hasPhotoReference, selectPrimaryPhoto } from "@/lib/spots/photos";
import { ConditionNotice, getNoiseIconName, getPrivacyIconName } from "./SpotBadges";
import { SpotPhotoGallery } from "./SpotPhotoGallery";

type IoniconName = React.ComponentProps<typeof Ionicons>["name"];

function getTriStateVisual(
  value: TriState,
  variant: "feature" | "requirement" = "feature",
): { color: string; icon: IoniconName; bg: string } {
  if (variant === "requirement") {
    if (value === "yes") {
      return {
        color: COLORS.textPrimary,
        icon: "swap-vertical-outline",
        bg: COLORS.neutralChip,
      };
    }
    if (value === "no") {
      return {
        color: COLORS.brandGlow,
        icon: "checkmark-circle",
        bg: COLORS.accentTint,
      };
    }
    return {
      color: COLORS.textMuted,
      icon: "help-circle-outline",
      bg: COLORS.neutralChip,
    };
  }

  if (value === "yes") {
    return {
      color: COLORS.brandGlow,
      icon: "checkmark-circle",
      bg: COLORS.accentTint,
    };
  }
  if (value === "no") {
    return {
      color: COLORS.statusClosedText,
      icon: "close-circle",
      bg: COLORS.redTint,
    };
  }
  return {
    color: COLORS.textMuted,
    icon: "help-circle-outline",
    bg: COLORS.neutralChip,
  };
}

function AccessibilityRow({
  label,
  value,
  variant = "feature",
  stackLayout,
  showDivider,
  separatorColor,
}: {
  label: string;
  value: TriState;
  variant?: "feature" | "requirement";
  stackLayout: boolean;
  showDivider: boolean;
  separatorColor: string;
}) {
  const visual = getTriStateVisual(value, variant);
  const textValue = TRI_STATE_LABELS[value];

  return (
    <View
      accessible
      accessibilityRole="text"
      accessibilityLabel={`${label}: ${textValue}`}
      style={[
        styles.listRow,
        stackLayout && styles.listRowStacked,
        showDivider && {
          borderBottomWidth: StyleSheet.hairlineWidth,
          borderBottomColor: separatorColor,
        },
      ]}
    >
      <Text style={styles.listRowLabel}>{label}</Text>
      <View style={[styles.triBadge, { backgroundColor: visual.bg }]}>
        <Ionicons name={visual.icon} size={14} color={visual.color} />
        <Text style={[styles.triBadgeText, { color: visual.color }]}>
          {textValue}
        </Text>
      </View>
    </View>
  );
}

function SpaceDetailRow({
  label,
  value,
  stackLayout,
  showDivider,
  separatorColor,
}: {
  label: string;
  value: string;
  stackLayout: boolean;
  showDivider: boolean;
  separatorColor: string;
}) {
  return (
    <View
      style={[
        styles.listRow,
        stackLayout && styles.listRowStacked,
        showDivider && {
          borderBottomWidth: StyleSheet.hairlineWidth,
          borderBottomColor: separatorColor,
        },
      ]}
    >
      <Text style={styles.kvLabel}>{label}</Text>
      <Text style={[styles.kvValue, stackLayout && styles.kvValueStacked]}>
        {value}
      </Text>
    </View>
  );
}

function DisclosureSection({
  title,
  hint,
  icon,
  increaseContrast,
  children,
}: {
  title: string;
  hint?: string;
  icon: IoniconName;
  increaseContrast: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const borderColor = increaseContrast
    ? COLORS.separatorHighContrast
    : COLORS.separator;

  return (
    <View style={[styles.disclosureSection, { borderTopColor: borderColor }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={hint ? `${title}, ${hint}` : title}
        onPress={() => {
          Haptics.selectionAsync().catch(() => {});
          setOpen((prev) => !prev);
        }}
        style={({ pressed }) => [
          styles.disclosureHeader,
          pressed && styles.disclosureHeaderPressed,
        ]}
      >
        <View style={styles.disclosureIconWrap}>
          <Ionicons name={icon} size={18} color={COLORS.textSecondary} />
        </View>
        <View style={styles.disclosureTitleCol}>
          <Text style={styles.disclosureTitle}>{title}</Text>
          {hint ? <Text style={styles.disclosureHint}>{hint}</Text> : null}
        </View>
        <Ionicons
          name={open ? "chevron-up" : "chevron-down"}
          size={18}
          color={COLORS.textMuted}
        />
      </Pressable>
      {open && (
        <View
          style={[
            styles.disclosureBody,
            { borderTopColor: borderColor },
          ]}
        >
          {children}
        </View>
      )}
    </View>
  );
}

export function SpotDetailsContent({
  spot,
  condition,
  onAddObservation,
  schedule,
  nowMs,
  onDirections,
  showOnMapButton = false,
  onShowOnMap,
}: {
  spot: StudySpot;
  condition?: CurrentConditionSummary;
  schedule: ScheduleEvaluation;
  nowMs?: number;
  onDirections?: () => void;
  showOnMapButton?: boolean;
  onShowOnMap?: () => void;
  onAddObservation?: (event: ObservationEvent) => void;
}) {
  const { width, fontScale } = useWindowDimensions();
  const { increaseContrast } = useAccessibilityPreferences();
  const [hoursOpen, setHoursOpen] = useState(false);

  useEffect(() => {
    setHoursOpen(false);
  }, [spot.id]);

  const stackColumns = fontScale >= 1.25 || width < 365;
  const capacity = formatCapacity(spot);
  const hasPhoto = hasPhotoReference(selectPrimaryPhoto(spot));
  const separatorColor = increaseContrast
    ? COLORS.separatorHighContrast
    : COLORS.separator;
  const hoursBreakdown = getSpotHoursBreakdown(spot, nowMs ?? Date.now());
  const isPublicAccess =
    spot.access.length === 1 && spot.access[0] === "public";
  const accessSummary = spot.access.map((item) => ACCESS_LABELS[item]).join(", ");
  const booking = spot.bookingUrl;
  const source = spot.verificationSource;
  const hoursUrl = spot.hours.source;
  const hoursTitle = booking && !spot.isSampleData
    ? spot.roomOrArea.includes("Digital Scholarship Lab") ? "Lab hours" : "Library hours"
    : "Hours";
  const steps = [
    { title: "Entrance", text: spot.entranceNote },
    { title: spot.floorLabel, text: spot.indoorDirections },
    { title: "Look for", text: spot.roomOrArea },
  ];

  return (
    <View style={styles.root}>
      {(spot.isSampleData || !isPublicAccess || spot.verificationStatus === "source_checked") && (
        <View style={styles.accessNotice}>
          <Ionicons name="information-circle-outline" size={19} color={COLORS.statusAmberText} />
          <Text style={[styles.routeWarning, { flex: 1 }]}>
            {spot.isSampleData && !isPublicAccess && `${accessSummary}. `}
            {spot.isSampleData ? "Sample listing. Confirm hours and access before you go." : spot.accessDetails}
          </Text>
        </View>
      )}
      {booking && (
        <Pressable accessibilityRole="link" accessibilityLabel={`Check availability and book ${spot.name}`}
          onPress={() => void openSpotLink(booking)}
          style={({ pressed }) => [styles.secondaryBtn, styles.btnFullWidth, pressed && styles.secondaryBtnPressed]}>
          <Ionicons name="calendar-outline" size={19} color={COLORS.brandGlow} />
          <Text style={styles.secondaryBtnText}>Check availability & book</Text>
        </Pressable>
      )}
      <View
        style={[
          styles.actionRow,
          stackColumns && styles.actionRowStacked,
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Get directions to ${spot.name} in Maps`}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
              () => {},
            );
            if (onDirections) onDirections();
            else void openDirectionsToSpot(spot);
          }}
          style={({ pressed }) => [
            styles.primaryBtn,
            stackColumns && styles.btnFullWidth,
            pressed && styles.primaryBtnPressed,
          ]}
        >
          <Ionicons
            name="walk-outline"
            size={18}
            color={COLORS.brandInkOnAccent}
          />
          <Text style={styles.primaryBtnText}>Directions</Text>
        </Pressable>

        {showOnMapButton && onShowOnMap && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Show ${spot.name} on map`}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              onShowOnMap();
            }}
            style={({ pressed }) => [
              styles.secondaryBtn,
              stackColumns && styles.btnFullWidth,
              increaseContrast && styles.secondaryBtnHighContrast,
              pressed && styles.secondaryBtnPressed,
            ]}
          >
            <Ionicons name="map-outline" size={18} color={COLORS.brandGlow} />
            <Text style={styles.secondaryBtnText}>Map</Text>
          </Pressable>
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Share ${spot.name}`}
          onPress={() => void shareSpot(spot)}
          style={({ pressed }) => [
            styles.secondaryBtn,
            !stackColumns && showOnMapButton && styles.shareIcon,
            stackColumns && styles.btnFullWidth,
            increaseContrast && styles.secondaryBtnHighContrast,
            pressed && styles.secondaryBtnPressed,
          ]}
        >
          <Ionicons name="share-outline" size={20} color={COLORS.brandGlow} />
          {(stackColumns || !showOnMapButton) && <Text style={styles.secondaryBtnText}>Share</Text>}
        </Pressable>
      </View>

      {hasPhoto && <SpotPhotoGallery spot={spot} />}

      {condition && (
        <View style={styles.section}>
          <Text style={styles.sectionHeading}>
            {condition.source === "personal" ? "Your check-in" : condition.source === "sample" ? "Sample conditions" : "Conditions"}
          </Text>
          <ConditionNotice condition={condition} />
          {condition.source !== "personal" && condition.evidenceType === "reported" && condition.noise !== "unknown" && condition.occupancy !== "unknown" && (
            <Text style={styles.noteText}>Reported noise · {NOISE_LABELS[condition.noise]}</Text>
          )}
          {onAddObservation && (
            <DisclosureSection title="Log a check-in" hint="Occupancy and noise · This session only"
              icon="add-circle-outline" increaseContrast={increaseContrast}>
              <ObservationLogForm spot={spot} onAddObservation={onAddObservation} />
            </DisclosureSection>
          )}
        </View>
      )}

      {/* About — open editorial text on the sheet */}
      <View style={styles.section}>
        <Text style={styles.sectionHeading}>About</Text>
        <Text style={styles.description}>{spot.description}</Text>
        {spot.amenitiesNote && <Text style={styles.noteText}>{spot.amenitiesNote}</Text>}
        {(capacity !== "Unknown" || spot.maxGroupSize !== null) && (
          <Text style={styles.noteText}>
            {[capacity !== "Unknown" && capacity, spot.maxGroupSize !== null && `Up to ${spot.maxGroupSize} per group`].filter(Boolean).join(" · ")}
          </Text>
        )}
      </View>

      {(spot.typicalNoise !== "unknown" || spot.privacy !== "unknown") && <>
      {/* Environment — unboxed rows matching Apple Maps' Ratings rhythm */}
      <View style={styles.section}>
        <Text style={styles.sectionHeading}>Environment</Text>

        <View
          style={[
            styles.metricRow,
            stackColumns && styles.metricRowStacked,
            {
              borderBottomWidth: StyleSheet.hairlineWidth,
              borderBottomColor: separatorColor,
            },
          ]}
        >
          <View style={styles.metricLabelCol}>
            <Text style={styles.metricLabel}>Typical noise</Text>
            <Text style={styles.metricSub}>
              {POSTED_QUIET_RULE_LABELS[spot.postedQuietRule]}
            </Text>
          </View>
          <View style={styles.metricValueWrap}>
            <Ionicons
              name={getNoiseIconName(spot.typicalNoise)}
              size={18}
              color={COLORS.brandGlow}
            />
            <Text style={styles.metricValue}>
              {NOISE_LABELS[spot.typicalNoise]}
            </Text>
          </View>
        </View>

        <View
          style={[
            styles.metricRow,
            stackColumns && styles.metricRowStacked,
          ]}
        >
          <View style={styles.metricLabelCol}>
            <Text style={styles.metricLabel}>Privacy</Text>
            <Text style={styles.metricSub}>
              {GROUP_LABELS[spot.groupSuitability]}
            </Text>
          </View>
          <View style={styles.metricValueWrap}>
            <Ionicons
              name={getPrivacyIconName(spot.privacy)}
              size={18}
              color={COLORS.brandGlow}
            />
            <Text style={styles.metricValue}>
              {PRIVACY_LABELS[spot.privacy]}
            </Text>
          </View>
        </View>
      </View>

      </>}
      {/* Details — open go/no-go facts directly on the sheet with inset hairlines */}
      <View style={styles.section}>
        <Text style={styles.sectionHeading}>Details</Text>

        {hoursBreakdown.hasSchedule ? (
          <>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: hoursOpen }}
              accessibilityLabel={`${hoursTitle}, ${hoursBreakdown.today.dayName}, ${
                hoursBreakdown.today.isClosed
                  ? hoursBreakdown.today.closedReason
                    ? `Closed (${hoursBreakdown.today.closedReason})`
                    : "Closed"
                  : hoursBreakdown.today.hoursText
              }`}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setHoursOpen((prev) => !prev);
              }}
              style={({ pressed }) => [
                styles.factItem,
                pressed && styles.disclosureHeaderPressed,
              ]}
            >
              <View style={styles.factIconCol}>
                <Ionicons name="time-outline" size={18} color={COLORS.textSecondary} />
              </View>
              <View style={styles.factContent}>
                <Text style={styles.factTitle}>{hoursTitle}</Text>
                <Text style={styles.factBody}>
                  <Text style={styles.factBodyStrong}>
                    {hoursBreakdown.today.dayName}
                  </Text>
                  {" · "}
                  {hoursBreakdown.today.isClosed
                    ? hoursBreakdown.today.closedReason
                      ? `Closed (${hoursBreakdown.today.closedReason})`
                      : "Closed"
                    : hoursBreakdown.today.hoursText}
                  {!hoursBreakdown.today.isClosed && schedule.status !== "unknown"
                    ? ` · ${schedule.label}`
                    : ""}
                </Text>
              </View>
              <Ionicons
                name={hoursOpen ? "chevron-up" : "chevron-down"}
                size={18}
                color={COLORS.textMuted}
                style={styles.hoursChevron}
              />
            </Pressable>

            {hoursOpen && (
              <View
                style={[
                  styles.hoursDropdownWrap,
                  styles.hoursDropdownList,
                  { borderTopColor: separatorColor },
                ]}
              >
                {hoursBreakdown.restOfWeek.map((entry, index) => (
                  <SpaceDetailRow
                    key={entry.weekday}
                    label={entry.dayName}
                    value={
                      entry.isClosed && entry.closedReason
                        ? `Closed (${entry.closedReason})`
                        : entry.hoursText
                    }
                    stackLayout={stackColumns}
                    showDivider={index < hoursBreakdown.restOfWeek.length - 1}
                    separatorColor={separatorColor}
                  />
                ))}
              </View>
            )}
          </>
        ) : (
          <View style={styles.factItem}>
            <View style={styles.factIconCol}>
              <Ionicons name="time-outline" size={18} color={COLORS.textSecondary} />
            </View>
            <View style={styles.factContent}>
              <Text style={styles.factTitle}>{hoursTitle}</Text>
              <Text style={styles.factBody}>
                <Text style={styles.factBodyStrong}>{schedule.label}</Text>
                {hoursBreakdown.todaySummary !== schedule.label
                  ? ` · ${hoursBreakdown.todaySummary}`
                  : null}
              </Text>
            </View>
          </View>
        )}

        {hoursUrl.startsWith("https://") && (
          <Pressable accessibilityRole="link" style={styles.factItem} onPress={() => void openSpotLink(hoursUrl)}>
            <Ionicons name="open-outline" size={18} color={COLORS.brandGlow} />
            <Text style={[styles.factBody, styles.bookingLinkText]}>Check current hours at MSU</Text>
          </Pressable>
        )}
        {spot.verificationStatus === "source_checked" && (
          <View>
            <Text style={styles.noteText}>MSU listing checked {spot.lastVerifiedAt} · No on-site visit</Text>
            {source !== booking && <Pressable accessibilityRole="link" style={styles.factItem} onPress={() => void openSpotLink(source)}>
              <Ionicons name="open-outline" size={18} color={COLORS.brandGlow} />
              <Text style={[styles.factBody, styles.bookingLinkText]}>View MSU listing</Text>
            </Pressable>}
          </View>
        )}
        {spot.spotType !== "outdoor" && (
          <DisclosureSection
            title="How to find it"
            hint={spot.buildingName}
            icon="navigate-outline"
            increaseContrast={increaseContrast}
          >
            <View style={styles.disclosureGroupRows}>
              {steps.map((step, index) => (
                <SpaceDetailRow
                  key={step.title}
                  label={step.title}
                  value={step.text}
                  stackLayout
                  showDivider={index < steps.length - 1}
                  separatorColor={separatorColor}
                />
              ))}
            </View>

            {spot.verificationStatus !== "verified" && (
              <View
                style={[
                  styles.notesSection,
                  { borderTopColor: separatorColor },
                ]}
              >
                <Text style={styles.routeWarning}>
                  Unverified directions · Check signs on site.
                </Text>
              </View>
            )}
          </DisclosureSection>
        )}

        {spot.isSampleData && (
          <>
            <View
              style={[styles.insetDivider, { backgroundColor: separatorColor }]}
            />
            <View style={styles.factItem}>
              <View style={styles.factIconCol}>
                <Ionicons
                  name="lock-closed-outline"
                  size={18}
                  color={COLORS.textSecondary}
                />
              </View>
              <View style={styles.factContent}>
                <Text style={styles.factTitle}>Access</Text>
                <Text style={styles.factBody}>{spot.accessDetails}</Text>
              </View>
            </View>
          </>
        )}

        <DisclosureSection
          title="Accessibility features"
          hint={getAccessibilitySummaryText(spot)}
          icon="accessibility-outline"
          increaseContrast={increaseContrast}
        >
          <View style={styles.disclosureGroupRows}>
            <AccessibilityRow
              label="Step-free entrance"
              value={spot.accessibility.stepFreeEntrance}
              stackLayout={stackColumns}
              showDivider
              separatorColor={separatorColor}
            />
            <AccessibilityRow
              label="Step-free route"
              value={spot.accessibility.stepFreeRoute}
              stackLayout={stackColumns}
              showDivider
              separatorColor={separatorColor}
            />
            <AccessibilityRow
              label="Elevator needed"
              value={spot.accessibility.elevatorNeeded}
              variant="requirement"
              stackLayout={stackColumns}
              showDivider
              separatorColor={separatorColor}
            />
            <AccessibilityRow
              label="Elevator available"
              value={spot.accessibility.elevatorAvailable}
              stackLayout={stackColumns}
              showDivider
              separatorColor={separatorColor}
            />
            <AccessibilityRow
              label="Accessible seating"
              value={spot.accessibility.accessibleSeating}
              stackLayout={stackColumns}
              showDivider
              separatorColor={separatorColor}
            />
            <AccessibilityRow
              label="Accessible restroom"
              value={spot.accessibility.accessibleRestroomNearby}
              stackLayout={stackColumns}
              showDivider={false}
              separatorColor={separatorColor}
            />
          </View>

          <View style={[styles.notesSection, { borderTopColor: separatorColor }]}>
            <Text style={styles.noteText}>{spot.accessibility.details}</Text>
            {spot.accessibility.sensoryNotes ? (
              <Text style={styles.noteText}>
                <Text style={styles.noteLabel}>Sensory notes: </Text>
                {spot.accessibility.sensoryNotes}
              </Text>
            ) : null}
          </View>
        </DisclosureSection>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: SPACING.xl,
  },
  section: {
    gap: SPACING.xs,
  },
  sectionHeading: {
    ...TYPE.title3,
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  description: {
    ...TYPE.callout,
    lineHeight: 22,
    color: COLORS.textPrimary,
  },
  routeWarning: { ...TYPE.footnote, color: COLORS.statusAmberText },
  accessNotice: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  actionRow: {
    flexDirection: "row",
    alignItems: "stretch",
    gap: SPACING.sm,
  },
  actionRowStacked: {
    flexDirection: "column",
  },
  primaryBtn: {
    flex: 1,
    minHeight: 46,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: SPACING.sm,
    backgroundColor: COLORS.accent,
    borderRadius: RADII.pill,
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.md,
  },
  primaryBtnPressed: {
    backgroundColor: COLORS.accentPressed,
    transform: [{ scale: 0.985 }],
  },
  primaryBtnText: {
    ...TYPE.subheadEmphasized,
    fontWeight: "700",
    color: COLORS.brandInkOnAccent,
  },
  secondaryBtn: {
    flex: 1,
    minHeight: 46,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: SPACING.sm,
    backgroundColor: COLORS.surfaceControl,
    borderRadius: RADII.pill,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
  },
  shareIcon: { flex: 0, width: 48, paddingHorizontal: 0 },
  secondaryBtnHighContrast: {
    borderWidth: 1,
    borderColor: COLORS.separatorHighContrast,
  },
  secondaryBtnPressed: {
    backgroundColor: COLORS.surfaceControlPressed,
    transform: [{ scale: 0.985 }],
  },
  secondaryBtnText: {
    ...TYPE.subheadEmphasized,
    color: COLORS.brandGlow,
  },
  btnFullWidth: {
    flex: 0,
    width: "100%",
  },
  metricRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 11,
    gap: SPACING.md,
  },
  metricRowStacked: {
    flexDirection: "column",
    alignItems: "flex-start",
    gap: 4,
  },
  metricLabelCol: {
    flex: 1,
    gap: 2,
  },
  metricLabel: {
    ...TYPE.calloutEmphasized,
    color: COLORS.textPrimary,
  },
  metricSub: {
    ...TYPE.footnote,
    color: COLORS.textMuted,
  },
  metricValueWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  metricValue: {
    ...TYPE.headline,
    color: COLORS.textPrimary,
  },
  factItem: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingVertical: 11,
    gap: SPACING.md,
  },
  insetDivider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 32,
  },
  factIconCol: {
    width: 20,
    alignItems: "center",
    paddingTop: 2,
  },
  factContent: {
    flex: 1,
    gap: 2,
  },
  factTitle: {
    ...TYPE.footnoteEmphasized,
    color: COLORS.textSecondary,
  },
  factBody: {
    ...TYPE.subhead,
    lineHeight: 21,
    color: COLORS.textPrimary,
  },
  factBodyStrong: {
    fontWeight: "600",
    color: COLORS.textPrimary,
  },
  bookingLinkText: {
    fontWeight: "600",
    color: COLORS.brandGlow,
    textDecorationLine: "underline",
  },
  hoursChevron: {
    alignSelf: "center",
  },
  hoursDropdownWrap: {
    marginLeft: 32,
  },
  hoursDropdownList: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingBottom: SPACING.xs,
  },
  disclosureSection: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  disclosureHeader: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 56,
    paddingVertical: 13,
    gap: SPACING.md,
  },
  disclosureHeaderPressed: {
    backgroundColor: COLORS.surfaceControl,
    marginHorizontal: -8,
    paddingHorizontal: 8,
    borderRadius: RADII.md,
  },
  disclosureIconWrap: {
    width: 20,
    alignItems: "center",
  },
  disclosureTitleCol: {
    flex: 1,
    gap: 2,
  },
  disclosureTitle: {
    ...TYPE.calloutEmphasized,
    color: COLORS.textPrimary,
  },
  disclosureHint: {
    ...TYPE.footnote,
    color: COLORS.textMuted,
  },
  disclosureBody: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingBottom: SPACING.sm,
  },
  disclosureGroupRows: {
    paddingLeft: 32,
  },
  listRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 11,
    gap: SPACING.md,
    minHeight: 44,
  },
  listRowStacked: {
    flexDirection: "column",
    alignItems: "flex-start",
    gap: 6,
  },
  listRowLabel: {
    ...TYPE.subhead,
    color: COLORS.textPrimary,
    flexShrink: 1,
  },
  kvLabel: {
    ...TYPE.subhead,
    color: COLORS.textSecondary,
    flexShrink: 0,
  },
  kvValue: {
    ...TYPE.subheadEmphasized,
    color: COLORS.textPrimary,
    flex: 1,
    textAlign: "right",
  },
  kvValueStacked: {
    textAlign: "left",
  },
  triBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADII.pill,
  },
  triBadgeText: {
    ...TYPE.footnoteEmphasized,
  },
  notesSection: {
    borderTopWidth: StyleSheet.hairlineWidth,
    marginLeft: 32,
    paddingTop: 11,
    paddingBottom: 6,
    gap: SPACING.sm,
  },
  noteText: {
    ...TYPE.footnote,
    lineHeight: 19,
    color: COLORS.textSecondary,
  },
  noteLabel: {
    fontWeight: "600",
    color: COLORS.textPrimary,
  },
});
