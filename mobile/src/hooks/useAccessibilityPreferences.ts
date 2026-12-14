import { useEffect, useState } from "react";
import { AccessibilityInfo, Platform } from "react-native";

export type AccessibilityPreferences = {
  reduceMotion: boolean;
  reduceTransparency: boolean;
  increaseContrast: boolean;
};

/**
 * Tracks iOS/Android system accessibility display and motion preferences
 * so sheets, blur layers, and transitions adapt automatically.
 */
export function useAccessibilityPreferences(): AccessibilityPreferences {
  const [prefs, setPrefs] = useState<AccessibilityPreferences>({
    reduceMotion: false,
    reduceTransparency: false,
    increaseContrast: false,
  });

  useEffect(() => {
    let mounted = true;

    AccessibilityInfo.isReduceMotionEnabled()
      .then((reduceMotion) => {
        if (mounted) {
          setPrefs((prev) => ({ ...prev, reduceMotion }));
        }
      })
      .catch(() => {});

    if (Platform.OS === "ios") {
      AccessibilityInfo.isReduceTransparencyEnabled()
        .then((reduceTransparency) => {
          if (mounted) {
            setPrefs((prev) => ({ ...prev, reduceTransparency }));
          }
        })
        .catch(() => {});

      AccessibilityInfo.isDarkerSystemColorsEnabled()
        .then((increaseContrast) => {
          if (mounted) {
            setPrefs((prev) => ({ ...prev, increaseContrast }));
          }
        })
        .catch(() => {});
    }

    const subscriptions = [
      AccessibilityInfo.addEventListener("reduceMotionChanged", (reduceMotion) => {
        setPrefs((prev) => ({ ...prev, reduceMotion }));
      }),
    ];

    if (Platform.OS === "ios") {
      subscriptions.push(
        AccessibilityInfo.addEventListener(
          "reduceTransparencyChanged",
          (reduceTransparency) => {
            setPrefs((prev) => ({ ...prev, reduceTransparency }));
          },
        ),
        AccessibilityInfo.addEventListener(
          "darkerSystemColorsChanged",
          (increaseContrast) => {
            setPrefs((prev) => ({ ...prev, increaseContrast }));
          },
        ),
      );
    }

    return () => {
      mounted = false;
      for (const sub of subscriptions) {
        sub.remove();
      }
    };
  }, []);

  return prefs;
}
