import React from "react";
import { Image } from "react-native";
import type { StudyVibe } from "@/lib/spots/types";

// Rendered from the scenes in prototypes/vibes/build.py. The picker doesn't need a GL context.
const artwork: Record<StudyVibe, number> = {
  lock_in: require("../../assets/vibes/lock_in.png"),
  casual_study: require("../../assets/vibes/casual_study.png"),
  group_work: require("../../assets/vibes/group_work.png"),
  somewhere_new: require("../../assets/vibes/somewhere_new.png"),
};

export function VibeArtwork({ vibe, size }: { vibe: StudyVibe; size: number }) {
  return <Image accessible={false} source={artwork[vibe]} style={{ width: size, height: size }} />;
}
