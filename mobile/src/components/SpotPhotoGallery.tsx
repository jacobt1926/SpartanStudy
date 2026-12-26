import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  type ImageResizeMode,
  type ImageStyle,
  Modal,
  Pressable,
  ScrollView,
  type StyleProp,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type ViewStyle,
} from "react-native";
import * as Haptics from "expo-haptics";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { getDisplayPhotos, selectPrimaryPhoto } from "@/lib/spots/photos";
import type { SpotPhoto, StudySpot } from "@/lib/spots/types";
import { useAccessibilityPreferences } from "../hooks/useAccessibilityPreferences";
import { COLORS, RADII, SPACING, TYPE } from "../theme";
import { getPhotoSourceKey, resolveSpotPhotoSource } from "../utils/spotPhotos";

const PHOTO_TILE_WIDTH = 148;
const PHOTO_TILE_HEIGHT = 136;

function SpotImageFrame({
  photo,
  frameStyle,
  imageStyle,
  resizeMode = "cover",
  fallback,
  errorFallback,
  accessible = false,
  accessibilityLabel,
  showLoadingSpinner = false,
}: {
  photo: SpotPhoto;
  frameStyle?: StyleProp<ViewStyle>;
  imageStyle?: StyleProp<ImageStyle>;
  resizeMode?: ImageResizeMode;
  fallback: React.ReactNode;
  errorFallback?: React.ReactNode;
  accessible?: boolean;
  accessibilityLabel?: string;
  showLoadingSpinner?: boolean;
}) {
  const source = resolveSpotPhotoSource(photo);
  const sourceKey = getPhotoSourceKey(photo);
  const [failedKey, setFailedKey] = useState<string | null>(null);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);

  const hasFailed = failedKey === sourceKey;
  const isLoaded = typeof source === "number" || loadedKey === sourceKey;

  if (!source) {
    return (
      <View
        accessible={accessible}
        accessibilityRole={accessible ? "image" : undefined}
        accessibilityLabel={accessible ? accessibilityLabel : undefined}
        style={frameStyle}
      >
        {fallback}
      </View>
    );
  }

  if (hasFailed) {
    return (
      <View
        accessible={accessible}
        accessibilityRole={accessible ? "image" : undefined}
        accessibilityLabel={accessible ? accessibilityLabel : undefined}
        style={frameStyle}
      >
        {errorFallback ?? fallback}
      </View>
    );
  }

  return (
    <View
      accessible={accessible}
      accessibilityRole={accessible ? "image" : undefined}
      accessibilityLabel={accessible ? accessibilityLabel : undefined}
      style={frameStyle}
    >
      <Image
        source={source}
        resizeMode={resizeMode}
        style={[styles.fillImage, imageStyle]}
        onLoad={() => setLoadedKey(sourceKey)}
        onError={() => setFailedKey(sourceKey)}
      />
      {showLoadingSpinner && !isLoaded && (
        <View
          style={[StyleSheet.absoluteFill, styles.loadingOverlay]}
          pointerEvents="none"
        >
          <ActivityIndicator size="small" color={COLORS.textMuted} />
        </View>
      )}
    </View>
  );
}

export function SpotThumbnail({
  spot,
  photo,
  size = 64,
}: {
  spot?: Pick<StudySpot, "name" | "photos">;
  photo?: SpotPhoto;
  size?: number;
}) {
  const { increaseContrast } = useAccessibilityPreferences();
  const primaryPhoto =
    photo ??
    (spot
      ? selectPrimaryPhoto(spot)
      : {
          alt: "Placeholder image",
          caption: "",
          status: "placeholder" as const,
        });
  const borderColor = increaseContrast
    ? COLORS.separatorHighContrast
    : COLORS.borderSubtle;

  return (
    <SpotImageFrame
      photo={primaryPhoto}
      accessible={false}
      frameStyle={[
        styles.thumbFrame,
        {
          width: size,
          height: size,
          borderColor,
        },
      ]}
      fallback={
        <View style={styles.thumbPlaceholder}>
          <Ionicons
            name="camera-outline"
            size={Math.max(20, Math.round(size * 0.34))}
            color={COLORS.textMuted}
          />
        </View>
      }
      errorFallback={
        <View style={styles.thumbPlaceholder}>
          <Ionicons
            name="image-outline"
            size={Math.max(20, Math.round(size * 0.34))}
            color={COLORS.textMuted}
          />
        </View>
      }
    />
  );
}

export function SpotPhotoGallery({
  spot,
}: {
  spot: Pick<StudySpot, "name" | "photos">;
}) {
  const { increaseContrast, reduceMotion } = useAccessibilityPreferences();
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const displayPhotos = getDisplayPhotos(spot);

  const borderColor = increaseContrast
    ? COLORS.separatorHighContrast
    : COLORS.borderSubtle;

  const renderablePhotos = displayPhotos.filter(
    (photo) => resolveSpotPhotoSource(photo) !== null,
  );

  if (renderablePhotos.length === 0) {
    const placeholder = displayPhotos[0];
    return (
      <View style={styles.section}>
        <Text style={styles.sectionHeading}>Photos</Text>
        <View
          accessible
          accessibilityRole="image"
          accessibilityLabel={`${placeholder.alt}. ${placeholder.caption}`}
          style={[styles.placeholderCard, { borderColor }]}
        >
          <View style={styles.placeholderIconWrap}>
            <Ionicons name="camera-outline" size={20} color={COLORS.textMuted} />
          </View>
          <View style={styles.placeholderTextCol}>
            <Text style={styles.placeholderTitle}>No photos yet</Text>
            <Text style={styles.placeholderCaption}>{placeholder.caption}</Text>
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.section}>
      <View style={styles.headingRow}>
        <Text style={styles.sectionHeading}>Photos</Text>
        {renderablePhotos.length > 1 && (
          <Text style={styles.countLabel}>{renderablePhotos.length} photos</Text>
        )}
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        decelerationRate="fast"
        snapToInterval={PHOTO_TILE_WIDTH + SPACING.sm}
        snapToAlignment="start"
        style={styles.carouselEdgeBleed}
        contentContainerStyle={styles.carouselContent}
      >
        {renderablePhotos.map((photo, index) => (
          <PhotoTile
            key={`${getPhotoSourceKey(photo)}-${index}`}
            photo={photo}
            spotName={spot.name}
            borderColor={borderColor}
            index={index}
            total={renderablePhotos.length}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setLightboxIndex(index);
            }}
          />
        ))}
      </ScrollView>

      <PhotoLightboxModal
        visible={lightboxIndex !== null}
        initialIndex={lightboxIndex ?? 0}
        photos={renderablePhotos}
        spotName={spot.name}
        reduceMotion={reduceMotion}
        onClose={() => setLightboxIndex(null)}
      />
    </View>
  );
}

function PhotoTile({
  photo,
  spotName,
  borderColor,
  index,
  total,
  onPress,
}: {
  photo: SpotPhoto;
  spotName: string;
  borderColor: string;
  index: number;
  total: number;
  onPress: () => void;
}) {
  const positionPrefix = total > 1 ? `Photo ${index + 1} of ${total}: ` : "";
  const altText = photo.alt || `${spotName} photo`;
  const captionText = photo.caption?.trim();
  const a11yLabel = captionText
    ? `${positionPrefix}${altText}. ${captionText}`
    : `${positionPrefix}${altText}`;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11yLabel}
      accessibilityHint="Opens full-size photo"
      onPress={onPress}
      style={({ pressed }) => [
        styles.photoTile,
        { borderColor },
        pressed && styles.photoTilePressed,
      ]}
    >
      <SpotImageFrame
        photo={photo}
        showLoadingSpinner
        frameStyle={styles.photoTileInner}
        fallback={
          <View style={styles.photoFallback}>
            <Ionicons name="camera-outline" size={22} color={COLORS.textMuted} />
          </View>
        }
        errorFallback={
          <View style={styles.photoFallback}>
            <Ionicons name="image-outline" size={22} color={COLORS.textMuted} />
          </View>
        }
      />
      {photo.status === "placeholder" && (
        <View style={styles.tileBadge} pointerEvents="none">
          <Text style={styles.tileBadgeText}>Draft</Text>
        </View>
      )}
    </Pressable>
  );
}

function PhotoLightboxModal({
  visible,
  initialIndex,
  photos,
  spotName,
  reduceMotion,
  onClose,
}: {
  visible: boolean;
  initialIndex: number;
  photos: SpotPhoto[];
  spotName: string;
  reduceMotion: boolean;
  onClose: () => void;
}) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  const [activeIndex, setActiveIndex] = useState(initialIndex);

  useEffect(() => {
    if (!visible) return;
    setActiveIndex(initialIndex);
    const frame = requestAnimationFrame(() => {
      scrollRef.current?.scrollTo({
        x: initialIndex * width,
        y: 0,
        animated: false,
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [visible, initialIndex, width]);

  const activePhoto = photos[activeIndex] ?? photos[0];
  const captionText = activePhoto?.caption?.trim();

  return (
    <Modal
      visible={visible}
      transparent
      animationType={reduceMotion ? "none" : "fade"}
      presentationStyle="overFullScreen"
      onRequestClose={onClose}
    >
      <View style={styles.lightboxBackdrop}>
        <View
          style={[
            styles.lightboxHeader,
            { paddingTop: Math.max(insets.top, SPACING.md) },
          ]}
        >
          <View style={styles.lightboxHeaderMeta}>
            <Text style={styles.lightboxTitle} numberOfLines={1}>
              {spotName}
            </Text>
            {photos.length > 1 && (
              <Text style={styles.lightboxCounter}>
                {activeIndex + 1} of {photos.length}
              </Text>
            )}
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close photo viewer"
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              onClose();
            }}
            style={({ pressed }) => [
              styles.lightboxCloseBtn,
              pressed && styles.lightboxCloseBtnPressed,
            ]}
          >
            <Ionicons name="close" size={22} color={COLORS.white} />
          </Pressable>
        </View>

        <ScrollView
          ref={scrollRef}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={(event) => {
            if (width <= 0) return;
            const nextIndex = Math.round(
              event.nativeEvent.contentOffset.x / width,
            );
            setActiveIndex(
              Math.max(0, Math.min(photos.length - 1, nextIndex)),
            );
          }}
        >
          {photos.map((photo, index) => (
            <View
              key={`${getPhotoSourceKey(photo)}-full-${index}`}
              style={[
                styles.lightboxPage,
                { width, height: Math.max(240, height - 180) },
              ]}
            >
              <SpotImageFrame
                photo={photo}
                accessible
                accessibilityLabel={photo.alt || `${spotName} photo`}
                resizeMode="contain"
                showLoadingSpinner
                frameStyle={styles.lightboxImageFrame}
                fallback={
                  <View style={styles.photoFallback}>
                    <Ionicons
                      name="camera-outline"
                      size={32}
                      color={COLORS.textMuted}
                    />
                    <Text style={styles.photoFallbackText}>
                      No photo available
                    </Text>
                  </View>
                }
                errorFallback={
                  <View style={styles.photoFallback}>
                    <Ionicons
                      name="image-outline"
                      size={32}
                      color={COLORS.textMuted}
                    />
                    <Text style={styles.photoFallbackText}>
                      Photo unavailable
                    </Text>
                  </View>
                }
              />
            </View>
          ))}
        </ScrollView>

        {captionText ? (
          <View
            style={[
              styles.lightboxFooter,
              { paddingBottom: Math.max(insets.bottom, SPACING.lg) },
            ]}
          >
            <Text style={styles.lightboxCaption}>{captionText}</Text>
          </View>
        ) : (
          <View style={{ height: Math.max(insets.bottom, SPACING.lg) }} />
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: SPACING.sm,
  },
  headingRow: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: SPACING.sm,
  },
  sectionHeading: {
    ...TYPE.title3,
    color: COLORS.textPrimary,
  },
  countLabel: {
    ...TYPE.footnote,
    color: COLORS.textMuted,
  },
  thumbFrame: {
    borderRadius: RADII.md,
    overflow: "hidden",
    backgroundColor: COLORS.surfaceNested,
    borderWidth: StyleSheet.hairlineWidth,
    flexShrink: 0,
  },
  thumbPlaceholder: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  loadingOverlay: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.surfaceNested,
  },
  placeholderCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.md,
    padding: SPACING.md,
    borderRadius: RADII.lg,
    backgroundColor: COLORS.surfaceNested,
    borderWidth: StyleSheet.hairlineWidth,
  },
  placeholderIconWrap: {
    width: 44,
    height: 44,
    borderRadius: RADII.md,
    backgroundColor: COLORS.surfaceControl,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  placeholderTextCol: {
    flex: 1,
    gap: 2,
  },
  placeholderTitle: {
    ...TYPE.subheadEmphasized,
    color: COLORS.textPrimary,
  },
  placeholderCaption: {
    ...TYPE.footnote,
    color: COLORS.textMuted,
  },
  carouselEdgeBleed: {
    marginHorizontal: -SPACING.lg,
  },
  carouselContent: {
    paddingHorizontal: SPACING.lg,
    gap: SPACING.sm,
  },
  photoTile: {
    width: PHOTO_TILE_WIDTH,
    height: PHOTO_TILE_HEIGHT,
    borderRadius: RADII.lg,
    overflow: "hidden",
    backgroundColor: COLORS.surfaceNested,
    borderWidth: StyleSheet.hairlineWidth,
    flexShrink: 0,
  },
  photoTilePressed: {
    opacity: 0.85,
    transform: [{ scale: 0.985 }],
  },
  photoTileInner: {
    flex: 1,
  },
  tileBadge: {
    position: "absolute",
    left: SPACING.sm,
    bottom: SPACING.sm,
    backgroundColor: COLORS.glassDark,
    borderRadius: RADII.pill,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 2,
  },
  tileBadgeText: {
    ...TYPE.caption1,
    color: COLORS.textPrimary,
  },
  fillImage: {
    position: "absolute",
    top: 0,
    left: 0,
    width: "100%",
    height: "100%",
  },
  photoFallback: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    padding: SPACING.md,
  },
  photoFallbackText: {
    ...TYPE.footnote,
    color: COLORS.textMuted,
  },
  lightboxBackdrop: {
    flex: 1,
    backgroundColor: COLORS.background,
    justifyContent: "space-between",
  },
  lightboxHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.sm,
    gap: SPACING.md,
  },
  lightboxHeaderMeta: {
    flex: 1,
    gap: 2,
  },
  lightboxTitle: {
    ...TYPE.headline,
    color: COLORS.white,
  },
  lightboxCounter: {
    ...TYPE.footnote,
    color: COLORS.textMuted,
  },
  lightboxCloseBtn: {
    width: 44,
    height: 44,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.surfaceControl,
    alignItems: "center",
    justifyContent: "center",
  },
  lightboxCloseBtnPressed: {
    backgroundColor: COLORS.surfaceControlPressed,
  },
  lightboxPage: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: SPACING.md,
  },
  lightboxImageFrame: {
    width: "100%",
    height: "100%",
  },
  lightboxFooter: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.sm,
  },
  lightboxCaption: {
    ...TYPE.subhead,
    color: COLORS.textSecondary,
    textAlign: "center",
  },
});
