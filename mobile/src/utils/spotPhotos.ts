import type { ImageSourcePropType } from "react-native";
import type { SpotPhoto } from "@/lib/spots/types";

/**
 * Registry mapping local asset keys (used in `SpotPhoto.asset` or `asset://<key>`)
 * to static Metro `require(...)` resources bundled with the mobile app.
 */
export const LOCAL_SPOT_PHOTO_ASSETS: Record<string, ImageSourcePropType> = {
  "wells-hall-discombobulator": require("../../assets/spots/wells-hall-discombobulator.jpg"),
  "minskoff-2f-atrium": require("../../assets/spots/minskoff-2f-atrium.webp"),
  "minskoff-ground-study-rooms": require("../../assets/spots/minskoff-ground-study-rooms.jpg"),
};

const URI_SCHEME_PATTERN = /^(https?:|file:|data:|asset:|ph:|content:|\/)/i;

/**
 * Resolves a `SpotPhoto` into a React Native `ImageSourcePropType`, supporting both
 * remote URLs (`url`) and local bundled assets (`asset` numeric ID or asset key).
 * Returns `null` when no loadable media source is available.
 */
export function resolveSpotPhotoSource(
  photo: SpotPhoto,
): ImageSourcePropType | null {
  if (typeof photo.asset === "number") {
    return Number.isFinite(photo.asset) ? photo.asset : null;
  }

  if (typeof photo.asset === "string") {
    const key = photo.asset.trim();
    if (!key) return null;
    if (LOCAL_SPOT_PHOTO_ASSETS[key] !== undefined) {
      return LOCAL_SPOT_PHOTO_ASSETS[key];
    }
    if (URI_SCHEME_PATTERN.test(key)) {
      return { uri: key };
    }
    return null;
  }

  if (typeof photo.url === "string") {
    const trimmed = photo.url.trim();
    if (!trimmed) return null;
    if (trimmed.startsWith("asset://")) {
      const key = trimmed.slice("asset://".length).trim();
      return LOCAL_SPOT_PHOTO_ASSETS[key] ?? null;
    }
    if (LOCAL_SPOT_PHOTO_ASSETS[trimmed] !== undefined) {
      return LOCAL_SPOT_PHOTO_ASSETS[trimmed];
    }
    return { uri: trimmed };
  }

  return null;
}

export function getPhotoSourceKey(photo: SpotPhoto): string {
  if (typeof photo.asset === "number") {
    return `asset-num:${photo.asset}`;
  }
  if (typeof photo.asset === "string" && photo.asset.trim().length > 0) {
    return `asset-str:${photo.asset.trim()}`;
  }
  if (typeof photo.url === "string" && photo.url.trim().length > 0) {
    return `url:${photo.url.trim()}`;
  }
  return "placeholder";
}
