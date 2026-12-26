import { useRef, useState } from "react";
import { File, Paths } from "expo-file-system";
import { toggleBookmark } from "@/lib/spots/deck";
import { readSavedIds } from "@/lib/spots/discovery";
import type { StudySpot } from "@/lib/spots/types";

function load(catalog: StudySpot[]) {
  try {
    const file = new File(Paths.document, "saved-spots.json");
    return { ids: file.exists ? readSavedIds(file.textSync(), catalog) : [], temporary: false };
  } catch {
    return { ids: [], temporary: true };
  }
}

export function useSavedSpots(catalog: StudySpot[]) {
  const [saved, setSaved] = useState(() => load(catalog));
  const current = useRef(saved);

  function toggleSaved(id: string) {
    const ids = toggleBookmark(current.current.ids, id);
    let temporary = current.current.temporary;
    // The list contains only a handful of IDs. Commit synchronously so a fast
    // second tap or immediate app exit can't reorder two pending writes.
    if (!temporary) {
      try {
        const next = new File(Paths.document, "saved-spots.tmp");
        next.writeSync(JSON.stringify(ids));
        next.moveSync(new File(Paths.document, "saved-spots.json"), { overwrite: true });
      } catch {
        temporary = true;
      }
    }
    current.current = { ids, temporary };
    setSaved(current.current);
  }

  return { savedIds: saved.ids, temporary: saved.temporary, toggleSaved };
}
