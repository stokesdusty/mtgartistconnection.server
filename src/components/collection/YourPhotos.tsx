import { useCallback, useRef, useState } from "react";
import { useMutation } from "@apollo/client";
import { Box } from "@mui/material";
import { Link as RouterLink } from "react-router-dom";
import { Plus } from "@phosphor-icons/react";
import { DELETE_COLLECTION_PHOTO } from "../graphql/mutations";
import PhotoImage from "./PhotoImage";
import { CollectionPhoto, kindLabel, STATUS_LABELS } from "../../utils/collectionPhotos";
import { collectionPhotoStyles as styles, photoStatusTone } from "../../styles/collection-photo-styles";
import { settingsStyles } from "../../styles/settings-styles";
import { apiErrorMessage } from "../../utils/apiErrors";

/**
 * The "Your photos" section on Your collection. `photos` comes from a no-cache query (signed
 * links expire after 10 minutes); `reload` fetches fresh links, at most once at a time
 * however many images fail together.
 */
const YourPhotos = ({
  photos,
  loading,
  failed,
  reload,
}: {
  photos: CollectionPhoto[];
  loading: boolean;
  failed: boolean;
  reload: () => Promise<unknown>;
}) => {
  const [deleting, setDeleting] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [deletePhoto] = useMutation(DELETE_COLLECTION_PHOTO, { fetchPolicy: "no-cache" });
  const inFlight = useRef<Promise<unknown> | null>(null);

  const reloadOnce = useCallback(() => {
    if (!inFlight.current) {
      inFlight.current = reload().finally(() => { inFlight.current = null; });
    }
    return inFlight.current;
  }, [reload]);

  const remove = async (photo: CollectionPhoto) => {
    const extra = photo.status === "approved" ? " It will also come off public pages." : "";
    if (!window.confirm(`Delete your photo of ${photo.cardName}?${extra} This can't be undone.`)) return;
    setError("");
    setDeleting(photo.id);
    try {
      const { data } = await deletePhoto({ variables: { id: photo.id } });
      if (data?.deleteCollectionPhoto?.success === false) throw new Error(data.deleteCollectionPhoto.message);
      await reloadOnce();
    } catch (err: any) {
      setError(apiErrorMessage(err, "Couldn't delete that photo. Try again."));
    } finally {
      setDeleting(null);
    }
  };

  return (
    <Box component="section" aria-labelledby="your-photos" sx={styles.section}>
      <Box sx={styles.sectionHeader}>
        <Box component="h2" id="your-photos" sx={styles.sectionTitle}>Your photos</Box>
        <Box component={RouterLink} to="/yourcards/photos/new" sx={styles.addButton}>
          <Plus size={16} weight="bold" aria-hidden /> Add a photo
        </Box>
      </Box>
      <Box component="p" sx={styles.sectionIntro}>
        Signed cards, alters and painted artist proofs. An admin approves each one before anyone else can see it.
      </Box>

      {error && <Box role="alert" sx={[settingsStyles.message, settingsStyles.messageError]}>{error}</Box>}

      {failed && photos.length === 0 ? (
        <Box role="alert" sx={[settingsStyles.message, settingsStyles.messageError]}>
          Couldn't load your photos.{" "}
          <Box component="button" type="button" onClick={() => reloadOnce()} sx={[styles.secondaryButton, { minHeight: 32, ml: "6px" }]}>
            Try again
          </Box>
        </Box>
      ) : loading && photos.length === 0 ? (
        <Box role="status" sx={styles.sectionIntro}>Loading your photos…</Box>
      ) : photos.length === 0 ? (
        <Box component="p" sx={styles.sectionIntro}>You haven't added any photos yet.</Box>
      ) : (
        <Box component="ul" aria-label="Your photos" sx={styles.grid}>
          {photos.map((photo) => (
            <Box component="li" key={photo.id} sx={styles.tile}>
              <Box sx={styles.tileImage}>
                <PhotoImage src={photo.imageUrl} alt={`${kindLabel(photo.kind)}: ${photo.cardName}`} onExpired={reloadOnce} />
              </Box>
              <Box sx={styles.tileBody}>
                <Box component="span" sx={[styles.badge, photoStatusTone[photo.status]]}>
                  {STATUS_LABELS[photo.status]}
                </Box>
                <Box component="h3" sx={styles.tileName}>{photo.cardName}</Box>
                <Box component="p" sx={styles.tileMeta}>{kindLabel(photo.kind)}</Box>
                {photo.status === "rejected" && photo.rejectionReason && (
                  <Box component="p" sx={styles.reason}><strong>Why:</strong> {photo.rejectionReason}</Box>
                )}
                <Box sx={styles.tileActions}>
                  <Box
                    component={RouterLink}
                    to={`/yourcards/photos/${photo.id}`}
                    aria-label={`Edit your photo of ${photo.cardName}`}
                    sx={styles.secondaryButton}
                  >
                    Edit
                  </Box>
                  <Box
                    component="button"
                    type="button"
                    disabled={deleting === photo.id}
                    onClick={() => remove(photo)}
                    aria-label={`Delete your photo of ${photo.cardName}`}
                    sx={[styles.secondaryButton, styles.dangerButton]}
                  >
                    {deleting === photo.id ? "Deleting…" : "Delete"}
                  </Box>
                </Box>
              </Box>
            </Box>
          ))}
        </Box>
      )}
    </Box>
  );
};

export default YourPhotos;
