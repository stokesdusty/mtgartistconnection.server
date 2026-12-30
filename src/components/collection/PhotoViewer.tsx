import { KeyboardEvent, useEffect, useRef } from "react";
import { Box, Dialog, IconButton } from "@mui/material";
import { CaretLeft, CaretRight, X } from "@phosphor-icons/react";
import { kindLabel } from "../../utils/collectionPhotos";
import { creditLine, PublicPhoto } from "../../utils/publicCollections";
import { publicCollectionStyles as styles } from "../../styles/public-collection-styles";
import { collectionPhotoStyles } from "../../styles/collection-photo-styles";
import { vault } from "../../styles/design-tokens";
import { Engagement } from "../../utils/collectionSocial";
import LikeButton from "./LikeButton";
import CommentThread from "./CommentThread";

/** Likes and comments in the viewer, on the collection page (not on artist pages). */
export interface ViewerSocial {
  username: string;
  engagement: (photo: PublicPhoto) => Engagement;
  onLike: (photo: PublicPhoto) => void;
  onCommentCountChange: (photo: PublicPhoto, delta: number) => void;
}

/**
 * A larger view of one public photo. Left and right arrow keys (or the buttons) move through
 * the photos loaded on the page; Escape closes it. The page puts focus back on the tile of
 * whichever photo was showing, so keyboard users don't lose their place.
 */
const PhotoViewer = ({
  photos,
  index,
  onIndexChange,
  onClose,
  onReport,
  social,
}: {
  photos: PublicPhoto[];
  index: number | null;
  onIndexChange: (index: number) => void;
  onClose: () => void;
  onReport: (photo: PublicPhoto) => void;
  social?: ViewerSocial;
}) => {
  const photo = index === null ? null : photos[index] ?? null;
  const heading = useRef<HTMLHeadingElement>(null);

  // Each photo's name is announced as it's shown (the first one once the dialog opens).
  useEffect(() => {
    if (photo) heading.current?.focus();
  }, [photo]);

  if (!photo || index === null) return null;

  const hasPrev = index > 0;
  const hasNext = index < photos.length - 1;
  const handleKey = (e: KeyboardEvent) => {
    if (e.key === "ArrowLeft" && hasPrev) {
      e.preventDefault();
      onIndexChange(index - 1);
    } else if (e.key === "ArrowRight" && hasNext) {
      e.preventDefault();
      onIndexChange(index + 1);
    }
  };
  const credit = creditLine(photo);
  const printing = photo.set ? `${photo.set.toUpperCase()}${photo.collectorNumber ? ` #${photo.collectorNumber}` : ""}` : null;
  const alt = `${kindLabel(photo.kind)}: ${photo.cardName}`;

  return (
    <Dialog
      open
      onClose={onClose}
      onKeyDown={handleKey}
      maxWidth={false}
      // Focus goes to the photo's name (below), not the dialog box; the page moves it back to
      // the right tile itself when the viewer closes.
      disableAutoFocus
      disableRestoreFocus
      TransitionProps={{ onEntering: () => heading.current?.focus() }}
      aria-labelledby="photo-viewer-title"
      PaperProps={{ sx: styles.viewerPaper }}
    >
      <Box sx={styles.viewerHead}>
        <span>
          Photo {index + 1} of {photos.length}
          <Box component="span" sx={styles.keyHint}> · use the arrow keys to move between photos</Box>
        </span>
        <IconButton aria-label="Close" onClick={onClose} sx={styles.iconButton}>
          <X size={18} />
        </IconButton>
      </Box>
      <Box sx={styles.viewerBody}>
        <Box sx={styles.viewerImage}>
          <img src={photo.imageUrl} alt={alt} width={photo.width} height={photo.height} />
          <IconButton
            aria-label="Previous photo"
            onClick={() => onIndexChange(index - 1)}
            disabled={!hasPrev}
            sx={[styles.viewerNav, { left: 10 }]}
          >
            <CaretLeft size={18} />
          </IconButton>
          <IconButton
            aria-label="Next photo"
            onClick={() => onIndexChange(index + 1)}
            disabled={!hasNext}
            sx={[styles.viewerNav, { right: 10 }]}
          >
            <CaretRight size={18} />
          </IconButton>
        </Box>
        <Box sx={styles.viewerDetails}>
          <Box component="span" sx={[collectionPhotoStyles.badge, { backgroundColor: vault.chipStrong, color: vault.fg }]}>
            {kindLabel(photo.kind)}
          </Box>
          <Box component="h2" id="photo-viewer-title" ref={heading} tabIndex={-1} sx={styles.viewerTitle}>
            {photo.cardName}
          </Box>
          <Box component="dl" sx={styles.viewerFacts}>
            {photo.artistName && (<><dt>Artist</dt><dd>{photo.artistName}</dd></>)}
            {printing && (<><dt>Printing</dt><dd>{printing}</dd></>)}
            {credit && (<><dt>Credit</dt><dd>{credit}</dd></>)}
            {photo.note && (<><dt>Note</dt><dd>{photo.note}</dd></>)}
            <dt>Added</dt>
            <dd>{new Date(photo.createdAt).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" })}</dd>
          </Box>
          {social && (() => {
            const e = social.engagement(photo);
            return (
              <>
                <Box>
                  <LikeButton liked={e.likedByMe} count={e.likeCount} what="this photo" onClick={() => social.onLike(photo)} />
                </Box>
                <CommentThread
                  key={photo.id}
                  username={social.username}
                  photoId={photo.id}
                  heading={e.commentCount ? `Comments (${e.commentCount})` : "Comments"}
                  small
                  onCountChange={(delta) => social.onCommentCountChange(photo, delta)}
                />
              </>
            );
          })()}
          <Box sx={{ mt: "auto", pt: "8px" }}>
            <Box component="button" type="button" onClick={() => onReport(photo)} sx={styles.linkButton}>
              Report this photo
            </Box>
          </Box>
        </Box>
      </Box>
    </Dialog>
  );
};

export default PhotoViewer;
