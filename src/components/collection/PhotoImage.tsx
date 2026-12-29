import { useEffect, useRef, useState } from "react";
import { Box } from "@mui/material";
import { ImageSquare } from "@phosphor-icons/react";

/**
 * A collection photo from a signed link. Links expire after 10 minutes, so the first time
 * an image fails it asks for fresh links (onExpired) and shows the new one. If that fails
 * too, or no new link comes back, it shows a placeholder instead of trying forever.
 */
const PhotoImage = ({ src, alt, onExpired }: { src: string | null; alt: string; onExpired: () => unknown }) => {
  const retried = useRef(false);
  const currentSrc = useRef(src);
  const [state, setState] = useState<"ok" | "reloading" | "failed">("ok");

  // A new link gets shown, even if the reload looked like it had failed before it arrived.
  useEffect(() => {
    if (currentSrc.current !== src) {
      currentSrc.current = src;
      setState("ok");
    }
  }, [src]);

  const handleError = () => {
    if (retried.current) {
      setState("failed");
      return;
    }
    retried.current = true;
    setState("reloading");
    const failedSrc = src;
    Promise.resolve()
      .then(onExpired)
      .catch(() => undefined)
      .then(() => {
        if (currentSrc.current === failedSrc) setState("failed");
      });
  };

  if (!src || state === "failed") {
    return (
      <Box role="img" aria-label={`${alt} (couldn't load the photo)`} sx={{ display: "grid", placeItems: "center", gap: "6px", p: "12px" }}>
        <ImageSquare size={28} aria-hidden />
        <Box component="span" aria-hidden>Couldn't load this photo</Box>
      </Box>
    );
  }
  if (state === "reloading") {
    return <Box role="img" aria-label={`${alt} (loading)`} aria-busy="true" />;
  }
  return <img src={src} alt={alt} onError={handleError} />;
};

export default PhotoImage;
