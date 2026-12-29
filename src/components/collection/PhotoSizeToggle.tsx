import { useCallback, useState } from "react";
import SegmentedControl, { SegmentOption } from "../shared/SegmentedControl";

// Large or compact photo tiles, on Your photos and public collection pages. Remembered on
// this device, separately from the home page's grid setting.

export type PhotoSize = "large" | "compact";

const SIZE_KEY = "mtgac-photo-size";

export function getPhotoSize(): PhotoSize {
  try {
    return localStorage.getItem(SIZE_KEY) === "compact" ? "compact" : "large";
  } catch {
    return "large";
  }
}

/** The remembered size, and a setter that remembers the new one. */
export function usePhotoSize(): [PhotoSize, (size: PhotoSize) => void] {
  const [size, setSize] = useState<PhotoSize>(getPhotoSize);
  const change = useCallback((next: PhotoSize) => {
    setSize(next);
    try {
      localStorage.setItem(SIZE_KEY, next);
    } catch {}
  }, []);
  return [size, change];
}

const OPTIONS: SegmentOption<PhotoSize>[] = [
  { value: "large", label: "Large" },
  { value: "compact", label: "Compact" },
];

const PhotoSizeToggle = ({ value, onChange }: { value: PhotoSize; onChange: (size: PhotoSize) => void }) => (
  <SegmentedControl size="sm" aria-label="Photo size" options={OPTIONS} value={value} onChange={onChange} />
);

export default PhotoSizeToggle;
