import { Alert, Linking, Platform } from "react-native";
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
  const label = encodeURIComponent(spot.buildingName || spot.name);
  const url =
    Platform.OS === "ios"
      ? `http://maps.apple.com/?daddr=${lat},${lng}&q=${label}&dirflg=w`
      : `geo:${lat},${lng}?q=${lat},${lng}(${label})`;

  try {
    const supported = await Linking.canOpenURL(url);
    if (!supported) {
      Alert.alert(
        "Maps unavailable",
        `Head to ${spot.buildingName} (${lat.toFixed(5)}, ${lng.toFixed(5)}).`,
      );
      return;
    }
    await Linking.openURL(url);
  } catch {
    Alert.alert("Unable to open Maps", "Try checking directions in the spot details.");
  }
}

export async function openBookingUrl(url: string): Promise<void> {
  try {
    const supported = await Linking.canOpenURL(url);
    if (!supported) {
      Alert.alert("Booking link unavailable", `Visit ${url} in your browser to book.`);
      return;
    }
    await Linking.openURL(url);
  } catch {
    Alert.alert("Unable to open booking page", `Visit ${url} in your browser to book.`);
  }
}
