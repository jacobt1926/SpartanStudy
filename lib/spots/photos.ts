import type { SpotPhoto, StudySpot } from "./types";

export function createPlaceholderPhoto(spotName: string): SpotPhoto {
  return {
    alt: `${spotName} placeholder image`,
    caption: "No verified photos uploaded yet.",
    status: "placeholder",
  };
}

/**
 * Returns whether a photo carries a non-empty URL or local asset reference.
 */
export function hasPhotoReference(photo: SpotPhoto): boolean {
  if (typeof photo.asset === "number") {
    return Number.isFinite(photo.asset);
  }
  if (typeof photo.asset === "string" && photo.asset.trim().length > 0) {
    return true;
  }
  return typeof photo.url === "string" && photo.url.trim().length > 0;
}

/**
 * Normalizes a spot's photos list for display.
 * Drops placeholder entries when at least one photo has an image reference,
 * and always returns at least one fallback placeholder when none exist.
 */
export function getDisplayPhotos(spot: Pick<StudySpot, "name" | "photos">): SpotPhoto[] {
  const photos = spot.photos ?? [];
  const withMedia = photos.filter(hasPhotoReference);
  if (withMedia.length > 0) {
    return [
      ...withMedia.filter((photo) => photo.status === "verified"),
      ...withMedia.filter((photo) => photo.status !== "verified"),
    ];
  }
  if (photos.length > 0) {
    return [photos[0]];
  }
  return [createPlaceholderPhoto(spot.name)];
}

/**
 * Selects the best single photo for compact surfaces (list cards),
 * preferring verified photos with a media reference.
 */
export function selectPrimaryPhoto(spot: Pick<StudySpot, "name" | "photos">): SpotPhoto {
  return getDisplayPhotos(spot)[0];
}
