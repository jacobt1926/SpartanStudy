import { Alert, Linking, Platform, Share } from "react-native";
import { spotShareMessage } from "@/lib/spots/discovery";
import { formatAgeLabel } from "@/lib/spots/observations";
import type { CurrentConditionSummary, StudySpot } from "@/lib/spots/types";

export function formatCapacity(spot: StudySpot): string {
  const { seats, range, status } = spot.capacity;
  const suffix =
    status === "verified"
      ? " (verified)"
      : status === "estimated"
        ? " (est.)"
        : "";
  if (seats !== null) return `${seats} seats${suffix}`;
  if (range) return `${range[0]}–${range[1]} seats${suffix}`;
  return "Unknown";
}

export function getConditionSubtext(condition: CurrentConditionSummary): string {
  if (condition.evidenceType === "reported" && condition.ageMinutes !== null) {
    const agingSuffix = condition.freshness === "aging" ? " · aging" : "";
    return `Reported ${formatAgeLabel(condition.ageMinutes)}${agingSuffix}`;
  }
  if (condition.hasDisagreement) {
    return "Reports disagree";
  }
  if (condition.lastReportedAgeMinutes !== null) {
    return `Expired (${formatAgeLabel(condition.lastReportedAgeMinutes)})`;
  }
  return "No recent report";
}

export function getAccessibilitySummaryText(spot: StudySpot): string {
  const { stepFreeEntrance, stepFreeRoute } = spot.accessibility;
  if (stepFreeEntrance === "yes" && stepFreeRoute === "yes") {
    return "Step-free entrance & route";
  }
  if (stepFreeEntrance === "no" || stepFreeRoute === "no") {
    return "Limited step-free access";
  }
  return "Check feature details";
}

export async function openDirectionsToSpot(spot: StudySpot): Promise<void> {
  const [lng, lat] = spot.lngLat;
  const url = Platform.OS === "ios"
    ? `https://maps.apple.com/?daddr=${lat},${lng}&dirflg=w`
    : `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=walking`;
  try {
    await Linking.openURL(url);
  } catch {
    Alert.alert("Maps unavailable", `Head to ${spot.buildingName} (${lat.toFixed(5)}, ${lng.toFixed(5)}).`);
  }
}

export async function openSpotLink(url: string): Promise<void> {
  try {
    await Linking.openURL(url);
  } catch {
    Alert.alert("Unable to open page", `Visit ${url} in your browser.`);
  }
}

export async function shareSpot(spot: StudySpot) {
  try {
    await Share.share({ title: spot.name, message: spotShareMessage(spot) });
  } catch {
    Alert.alert("Couldn’t share this spot", "Please try again.");
  }
}
