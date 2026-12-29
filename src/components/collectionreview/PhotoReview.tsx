import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery } from "@apollo/client";
import { useSelector } from "react-redux";
import { Link as RouterLink } from "react-router-dom";
import { Box, Button, Dialog, IconButton, TextField } from "@mui/material";
import { ArrowsOut, CaretLeft, CaretRight, X } from "@phosphor-icons/react";
import { RootState } from "../../store/store";
import { GET_ARTISTS_FOR_MATCHING, GET_PENDING_COLLECTION_PHOTOS } from "../graphql/queries";
import { REVIEW_COLLECTION_PHOTO } from "../graphql/mutations";
import MonoLabel from "../shared/MonoLabel";
import PhotoImage from "../collection/PhotoImage";
import CollectionReports from "./CollectionReports";
import { usePageTitle } from "../../hooks/usePageTitle";
import { kindLabel, SiteArtist } from "../../utils/collectionPhotos";
import {
  CUSTOM_REASON,
  DECLINE_REASONS,
  declineReason,
  MAX_DECLINE_REASON_LENGTH,
  mergeQueue,
  nextPosition,
  PendingPhoto,
  PHOTO_CHANGED_MESSAGE,
} from "../../utils/photoReview";
import { signingReportStyles } from "../../styles/signing-reports-styles";
import { photoReviewStyles as styles } from "../../styles/photo-review-styles";
import { apiErrorMessage } from "../../utils/apiErrors";

// /reviewphotos: approve or decline collection photos (SOCIAL_FEATURES.md, Part 2), one
// at a time, oldest first. Signed image links expire, so the queue is never cached.

const QUEUE_LIMIT = 200;
// When a review fails for one of these, the queue is reloaded to show what changed.
const STALE_MESSAGES = [PHOTO_CHANGED_MESSAGE, "Photo not found.", "This photo isn't waiting for review."];

const CREDIT_LABELS: Record<string, string> = { signed: "Signed at", altered: "Altered by", painted_ap: "Painted by" };

type Notice = { tone: "ok" | "warn"; text: string } | null;

const PhotoReview = () => {
  usePageTitle("Review photos");
  const isAdmin = useSelector((state: RootState) => state.auth.user?.role === "admin");

  return (
    <Box sx={signingReportStyles.adminPage}>
      <Box sx={signingReportStyles.adminInner}>
        <MonoLabel tone="accent" size={12} tracking="wide">Admin</MonoLabel>
        <Box component="h1" sx={signingReportStyles.adminTitle}>Collection photos</Box>
        {isAdmin ? (
          <>
            <ReviewQueue />
            <CollectionReports />
          </>
        ) : (
          <Box role="alert" sx={signingReportStyles.emptyState}>This page is only for admins.</Box>
        )}
      </Box>
    </Box>
  );
};

function ReviewQueue() {
  const { data, error, refetch } = useQuery(GET_PENDING_COLLECTION_PHOTOS, {
    variables: { limit: QUEUE_LIMIT },
    fetchPolicy: "no-cache",
  });
  const { data: artistData } = useQuery(GET_ARTISTS_FOR_MATCHING);
  const artists: SiteArtist[] = artistData?.artistNames ?? [];

  const [queue, setQueue] = useState<PendingPhoto[] | null>(null);
  // The photo being looked at, and its slot: if it leaves the queue, the next one
  // takes its slot, so deciding never loses the place in the list.
  const [focus, setFocus] = useState<{ id: string | null; index: number }>({ id: null, index: 0 });
  const [notice, setNotice] = useState<Notice>(null);
  const [focusHeading, setFocusHeading] = useState(false);

  // Every load (first, reload after a conflict, fresh image links) merges in place.
  useEffect(() => {
    const fresh: PendingPhoto[] | undefined = data?.pendingCollectionPhotos;
    if (fresh) setQueue((prev) => (prev ? mergeQueue(prev, fresh) : fresh));
  }, [data]);

  if (!queue) {
    if (error) {
      return (
        <Box role="alert" sx={signingReportStyles.error}>
          Couldn't load the photos waiting for review: {apiErrorMessage(error)}{" "}
          <Button onClick={() => refetch()} sx={[signingReportStyles.secondaryButton, { ml: 1 }]}>Try again</Button>
        </Box>
      );
    }
    return <Box role="status" sx={signingReportStyles.emptyState}>Loading photos…</Box>;
  }

  const position = nextPosition(queue, focus.id, focus.index);
  const current = queue[position] ?? null;
  const goTo = (index: number) => {
    setNotice(null);
    setFocus({ id: queue[index].id, index });
  };

  const reload = async () => {
    try {
      const result = await refetch();
      return (result.data?.pendingCollectionPhotos ?? []) as PendingPhoto[];
    } catch {
      return null;
    }
  };

  const handleDecided = (photo: PendingPhoto, status: "approved" | "rejected") => {
    setQueue((q) => (q ? q.filter((p) => p.id !== photo.id) : q));
    setFocus({ id: photo.id, index: position });
    setNotice({ tone: "ok", text: `${status === "approved" ? "Approved" : "Declined"} ${photo.cardName}.` });
    setFocusHeading(true);
  };

  const handleStale = async (photo: PendingPhoto) => {
    const fresh = await reload();
    const now = fresh?.find((p) => p.id === photo.id);
    if (!fresh) {
      setNotice({ tone: "warn", text: "Nothing was saved, and the photo couldn't be reloaded. Reload the page and look again." });
    } else if (now && now.version !== photo.version) {
      setNotice({
        tone: "warn",
        text: `Nothing was saved: the owner changed this photo of ${photo.cardName} while you were looking at it. This is the new version. Look again before deciding.`,
      });
    } else if (now) {
      setNotice({ tone: "warn", text: "Nothing was saved. This is the latest version of the photo. Try again." });
    } else {
      setNotice({
        tone: "warn",
        text: `Nothing was saved: ${photo.cardName} isn't waiting for review any more. The owner may have deleted it or made it private, or another admin reviewed it.`,
      });
    }
    setFocusHeading(true);
  };

  return (
    <>
      {notice && (
        <Box role="status" sx={[styles.notice, notice.tone === "ok" ? styles.noticeOk : styles.noticeWarn]}>
          {notice.text}
        </Box>
      )}

      {!current ? (
        <Box sx={signingReportStyles.emptyState}>
          Nothing waiting for review. <Box component={RouterLink} to="/" sx={{ color: "inherit" }}>Back to the site</Box>
        </Box>
      ) : (
        <>
          <Box sx={styles.toolbar}>
            <Box component="p" sx={styles.position}>
              Photo <strong>{position + 1}</strong> of <strong>{queue.length}</strong> waiting · oldest first
            </Box>
            <Box sx={styles.navButtons}>
              <Button
                onClick={() => goTo(position - 1)}
                disabled={position === 0}
                startIcon={<CaretLeft size={14} aria-hidden />}
                sx={signingReportStyles.secondaryButton}
              >
                Previous
              </Button>
              <Button
                onClick={() => goTo(position + 1)}
                disabled={position >= queue.length - 1}
                endIcon={<CaretRight size={14} aria-hidden />}
                sx={signingReportStyles.secondaryButton}
              >
                Next
              </Button>
            </Box>
          </Box>
          <PhotoCard
            // A new version is a new review: reset the reason and anything typed.
            key={`${current.id}:${current.version}`}
            photo={current}
            artists={artists}
            autoFocus={focusHeading}
            onReloadImage={reload}
            onDecided={handleDecided}
            onStale={handleStale}
          />
        </>
      )}
    </>
  );
}

function PhotoCard({
  photo,
  artists,
  autoFocus,
  onReloadImage,
  onDecided,
  onStale,
}: {
  photo: PendingPhoto;
  artists: SiteArtist[];
  autoFocus: boolean;
  onReloadImage: () => unknown;
  onDecided: (photo: PendingPhoto, status: "approved" | "rejected") => void;
  onStale: (photo: PendingPhoto) => Promise<void>;
}) {
  const [declining, setDeclining] = useState(false);
  const [choice, setChoice] = useState<string | null>(null);
  const [custom, setCustom] = useState("");
  const [error, setError] = useState("");
  const [fullSize, setFullSize] = useState(false);
  const [review, { loading }] = useMutation(REVIEW_COLLECTION_PHOTO, { fetchPolicy: "no-cache" });
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (autoFocus) heading.current?.focus();
  }, [autoFocus]);

  const decide = async (status: "approved" | "rejected") => {
    setError("");
    let rejectionReason: string | null = null;
    if (status === "rejected") {
      const result = declineReason(choice, custom);
      if ("error" in result) {
        setError(result.error);
        return;
      }
      rejectionReason = result.reason;
    }
    try {
      const { data } = await review({
        variables: { id: photo.id, version: photo.version, status, rejectionReason },
      });
      const outcome = data?.reviewCollectionPhoto;
      if (outcome?.success) onDecided(photo, status);
      else if (STALE_MESSAGES.includes(outcome?.message)) await onStale(photo);
      else setError(outcome?.message || "Something went wrong. Try again.");
    } catch (err: any) {
      setError(apiErrorMessage(err));
    }
  };

  const alt = `${kindLabel(photo.kind)}: ${photo.cardName}`;
  const linked = photo.artistIds.map((id) => artists.find((a) => a.id === id)?.name ?? "Unknown artist");
  const credit = photo.kind === "signed" ? photo.signedAt : photo.creditName;
  const printing = photo.set ? `${photo.set.toUpperCase()}${photo.collectorNumber ? ` #${photo.collectorNumber}` : ""}` : null;
  const none = <Box component="span" sx={styles.muted}>None</Box>;

  return (
    <Box component="article" aria-labelledby={`photo-${photo.id}`} sx={styles.card}>
      <Box sx={styles.imageWrap}>
        <Box sx={styles.image}>
          <PhotoImage src={photo.imageUrl} alt={alt} onExpired={onReloadImage} />
        </Box>
        <Button
          onClick={() => setFullSize(true)}
          disabled={!photo.imageUrl}
          startIcon={<ArrowsOut size={16} aria-hidden />}
          sx={[signingReportStyles.secondaryButton, styles.fullSizeButton]}
        >
          View full size
        </Button>
      </Box>

      <Box sx={styles.details}>
        <Box component="h2" id={`photo-${photo.id}`} ref={heading} tabIndex={-1} sx={styles.cardName}>
          {photo.cardName}
        </Box>
        <Box component="dl" sx={styles.facts}>
          <dt>Kind</dt>
          <dd>{kindLabel(photo.kind)}</dd>
          <dt>Printing</dt>
          <dd>{printing ?? none}</dd>
          <dt>Artist</dt>
          <dd>{photo.artistName || none}</dd>
          <dt>Artist pages</dt>
          <dd>{linked.length ? linked.join(", ") : none}</dd>
          <dt>{CREDIT_LABELS[photo.kind] ?? "Credit"}</dt>
          <dd>{credit || none}</dd>
          <dt>Note</dt>
          <dd>{photo.note || none}</dd>
          <dt>From</dt>
          <dd>{photo.submitterUsername ? `@${photo.submitterUsername}` : "No username"}</dd>
          <dt>Approved before</dt>
          <dd>{photo.submitterApprovedCount} {photo.submitterApprovedCount === 1 ? "photo" : "photos"}</dd>
          <dt>Submitted</dt>
          <dd>{new Date(photo.createdAt).toLocaleDateString()}</dd>
        </Box>

        {declining && (
          <Box component="fieldset" sx={styles.reasons}>
            <legend>Why are you declining it?</legend>
            <Box component="p" sx={styles.reasonHint}>The owner sees this reason.</Box>
            {DECLINE_REASONS.map((r) => (
              <Box component="label" key={r.id} sx={styles.reasonOption}>
                <input type="radio" name={`reason-${photo.id}`} value={r.id} checked={choice === r.id} onChange={() => setChoice(r.id)} />
                <span>{r.label}<small>{r.reason}</small></span>
              </Box>
            ))}
            <Box component="label" sx={styles.reasonOption}>
              <input type="radio" name={`reason-${photo.id}`} value={CUSTOM_REASON} checked={choice === CUSTOM_REASON} onChange={() => setChoice(CUSTOM_REASON)} />
              <span>Another reason</span>
            </Box>
            {choice === CUSTOM_REASON && (
              <TextField
                autoFocus
                fullWidth
                multiline
                minRows={2}
                value={custom}
                onChange={(e) => setCustom(e.target.value)}
                inputProps={{ maxLength: MAX_DECLINE_REASON_LENGTH, "aria-label": "Your reason" }}
                helperText={`${custom.length}/${MAX_DECLINE_REASON_LENGTH}`}
                sx={[signingReportStyles.input, { mt: "8px" }]}
              />
            )}
          </Box>
        )}

        <Box sx={styles.actions}>
          {declining ? (
            <>
              <Button onClick={() => decide("rejected")} disabled={loading} sx={[signingReportStyles.secondaryButton, styles.declineButton]}>
                {loading ? "Saving…" : "Decline photo"}
              </Button>
              <Button onClick={() => { setDeclining(false); setError(""); }} disabled={loading} sx={signingReportStyles.secondaryButton}>
                Cancel
              </Button>
            </>
          ) : (
            <>
              <Button onClick={() => decide("approved")} disabled={loading} variant="contained" disableElevation sx={signingReportStyles.primaryButton}>
                {loading ? "Saving…" : "Approve"}
              </Button>
              <Button onClick={() => setDeclining(true)} disabled={loading} sx={[signingReportStyles.secondaryButton, styles.declineButton]}>
                Decline
              </Button>
            </>
          )}
        </Box>
        {error && <Box role="alert" sx={[signingReportStyles.error, { mt: 0 }]}>{error}</Box>}
      </Box>

      <Dialog open={fullSize} onClose={() => setFullSize(false)} maxWidth={false} PaperProps={{ sx: styles.dialogPaper, "aria-label": `${alt}, full size` }}>
        <Box sx={styles.dialogHead}>
          <span>{photo.cardName} · {photo.width}×{photo.height}</span>
          <IconButton aria-label="Close full size view" onClick={() => setFullSize(false)} sx={{ color: "inherit" }}>
            <X size={18} />
          </IconButton>
        </Box>
        <Box sx={styles.dialogBody}>
          <PhotoImage src={photo.imageUrl} alt={`${alt}, full size`} onExpired={onReloadImage} />
        </Box>
      </Dialog>
    </Box>
  );
}

export default PhotoReview;
