import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery } from "@apollo/client";
import { Link as RouterLink } from "react-router-dom";
import { Box, Button, TextField } from "@mui/material";
import { GET_COLLECTION_REPORTS } from "../graphql/queries";
import { RESOLVE_COLLECTION_REPORT, REVIEW_COLLECTION_PHOTO } from "../graphql/mutations";
import PhotoImage from "../collection/PhotoImage";
import { kindLabel, PhotoKind, PhotoStatus, STATUS_LABELS } from "../../utils/collectionPhotos";
import { CUSTOM_REASON, DECLINE_REASONS, declineReason, MAX_DECLINE_REASON_LENGTH } from "../../utils/photoReview";
import { collectionPath } from "../../utils/publicCollections";
import { apiErrorMessage } from "../../utils/apiErrors";
import { signingReportStyles } from "../../styles/signing-reports-styles";
import { photoReviewStyles as styles } from "../../styles/photo-review-styles";
import { collectionPhotoStyles, photoStatusTone } from "../../styles/collection-photo-styles";

// Open reports about public collections (SOCIAL_FEATURES.md, Part 3), under the photo queue
// on /reviewphotos. An admin can take a reported photo down (it's declined, with a reason
// the owner sees) or resolve the report without changing anything. Signed image links
// expire, so reports are never cached.

export interface CollectionReport {
  id: string;
  username: string | null;
  photoId: string | null;
  reason: string;
  reporterUsername: string | null;
  createdAt: string;
  photo: { id: string; version: number; kind: PhotoKind; cardName: string; status: PhotoStatus; imageUrl: string | null } | null;
}

type Notice = { tone: "ok" | "warn"; text: string } | null;

const CollectionReports = () => {
  const { data, error, loading, refetch } = useQuery(GET_COLLECTION_REPORTS, { fetchPolicy: "no-cache" });
  const [reports, setReports] = useState<CollectionReport[] | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const [focusId, setFocusId] = useState<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (data?.collectionReports) setReports(data.collectionReports);
  }, [data]);

  // After a report leaves the list, focus moves to the next one, or the heading.
  useEffect(() => {
    if (!focusId) return;
    const target = focusId === "heading" ? heading.current : document.getElementById(`report-${focusId}`);
    target?.focus();
    setFocusId(null);
  }, [focusId, reports]);

  const reload = async () => {
    try {
      const result = await refetch();
      return result.data?.collectionReports as CollectionReport[] | undefined;
    } catch {
      return undefined;
    }
  };

  /** Drops the given reports, keeping focus near where it was. */
  const removeReports = (ids: string[], text: string) => {
    setReports((current) => {
      if (!current) return current;
      const firstIndex = current.findIndex((r) => ids.includes(r.id));
      const remaining = current.filter((r) => !ids.includes(r.id));
      const next = remaining[Math.min(firstIndex, remaining.length - 1)];
      setFocusId(next ? next.id : "heading");
      return remaining;
    });
    setNotice({ tone: "ok", text });
  };

  return (
    <Box component="section" aria-labelledby="collection-reports" sx={{ mt: "56px" }}>
      <Box component="h2" id="collection-reports" ref={heading} tabIndex={-1} sx={[signingReportStyles.adminTitle, { fontSize: 28, outline: "none" }]}>
        Open reports{reports ? ` (${reports.length})` : ""}
      </Box>
      {notice && (
        <Box role="status" sx={[styles.notice, notice.tone === "ok" ? styles.noticeOk : styles.noticeWarn]}>{notice.text}</Box>
      )}
      {!reports ? (
        error ? (
          <Box role="alert" sx={signingReportStyles.error}>
            Couldn't load reports: {apiErrorMessage(error)}{" "}
            <Button onClick={() => refetch()} sx={[signingReportStyles.secondaryButton, { ml: 1 }]}>Try again</Button>
          </Box>
        ) : (
          <Box sx={signingReportStyles.emptyState}>{loading ? "Loading reports…" : ""}</Box>
        )
      ) : reports.length === 0 ? (
        <Box sx={signingReportStyles.emptyState}>No open reports.</Box>
      ) : (
        <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0, display: "flex", flexDirection: "column", gap: "16px" }}>
          {reports.map((report) => (
            <li key={report.id}>
              <ReportCard
                // A changed photo is a new decision: reset anything chosen for the old one.
                key={`${report.id}:${report.photo?.version ?? ""}:${report.photo?.status ?? ""}`}
                report={report}
                allReports={reports}
                onReloadImage={reload}
                onDone={removeReports}
                onStale={async (text) => {
                  const fresh = await reload();
                  if (fresh) setReports(fresh);
                  setNotice({ tone: "warn", text });
                }}
              />
            </li>
          ))}
        </Box>
      )}
    </Box>
  );
};

function ReportCard({
  report,
  allReports,
  onReloadImage,
  onDone,
  onStale,
}: {
  report: CollectionReport;
  allReports: CollectionReport[];
  onReloadImage: () => unknown;
  onDone: (ids: string[], text: string) => void;
  onStale: (text: string) => Promise<void>;
}) {
  const [takingDown, setTakingDown] = useState(false);
  const [choice, setChoice] = useState<string | null>(null);
  const [custom, setCustom] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [review] = useMutation(REVIEW_COLLECTION_PHOTO, { fetchPolicy: "no-cache" });
  const [resolve] = useMutation(RESOLVE_COLLECTION_REPORT, { fetchPolicy: "no-cache" });

  const { photo } = report;
  const target = report.username ? `@${report.username}` : "a member without a username";
  const canTakeDown = photo?.status === "approved";

  const resolveAll = async (ids: string[]) => {
    for (const id of ids) {
      const { data } = await resolve({ variables: { id } });
      // Already resolved by another admin is fine; anything else is worth showing.
      if (!data?.resolveCollectionReport?.success && !/already resolved/i.test(data?.resolveCollectionReport?.message ?? "")) {
        throw new Error(data?.resolveCollectionReport?.message || "Couldn't resolve the report.");
      }
    }
  };

  const handleResolve = async () => {
    setError("");
    setBusy(true);
    try {
      await resolveAll([report.id]);
      onDone([report.id], `Resolved the report about ${photo ? `the photo of ${photo.cardName}` : `${target}'s page`}.`);
    } catch (err: any) {
      setError(apiErrorMessage(err, "Couldn't resolve the report. Try again."));
      setBusy(false);
    }
  };

  const handleTakeDown = async () => {
    if (!photo) return;
    const result = declineReason(choice, custom);
    if ("error" in result) {
      setError(result.error);
      return;
    }
    setError("");
    setBusy(true);
    try {
      const { data } = await review({
        variables: { id: photo.id, version: photo.version, status: "rejected", rejectionReason: result.reason },
      });
      const outcome = data?.reviewCollectionPhoto;
      if (!outcome?.success) {
        if (outcome?.message === "This photo changed. Reload and look again." || outcome?.message === "Photo not found.") {
          await onStale(`Nothing was taken down: the photo of ${photo.cardName} changed or was deleted. Look at the report again.`);
          setBusy(false);
          return;
        }
        throw new Error(outcome?.message || "Couldn't take the photo down.");
      }
      // Every open report about this photo is dealt with now.
      const ids = allReports.filter((r) => r.photo?.id === photo.id).map((r) => r.id);
      await resolveAll(ids);
      onDone(ids, `Took down the photo of ${photo.cardName} and resolved ${ids.length === 1 ? "its report" : `its ${ids.length} reports`}.`);
    } catch (err: any) {
      setError(apiErrorMessage(err));
      setBusy(false);
    }
  };

  return (
    <Box component="article" aria-labelledby={`report-${report.id}`} sx={[styles.card, { gridTemplateColumns: photo ? undefined : "1fr" }]}>
      {photo && (
        <Box sx={styles.imageWrap}>
          <Box sx={[styles.image, { maxHeight: 360, "& img": { maxHeight: 360, width: "100%", objectFit: "contain" } }]}>
            <PhotoImage src={photo.imageUrl} alt={`${kindLabel(photo.kind)}: ${photo.cardName}`} onExpired={onReloadImage} />
          </Box>
        </Box>
      )}
      <Box sx={styles.details}>
        <Box component="h3" id={`report-${report.id}`} tabIndex={-1} sx={[styles.cardName, { outline: "none" }]}>
          {photo ? `Photo: ${photo.cardName}` : report.photoId ? "A photo that's been deleted" : `${target}'s whole page`}
        </Box>
        <Box component="dl" sx={styles.facts}>
          <dt>Collection</dt>
          <dd>
            {report.username ? (
              <Box component={RouterLink} to={collectionPath(report.username)} sx={{ color: "inherit" }}>{target}</Box>
            ) : target}
          </dd>
          {photo && (
            <>
              <dt>Photo is</dt>
              <dd>
                <Box component="span" sx={[collectionPhotoStyles.badge, photoStatusTone[photo.status]]}>{STATUS_LABELS[photo.status]}</Box>
              </dd>
            </>
          )}
          <dt>Reason</dt>
          <dd style={{ whiteSpace: "pre-line" }}>{report.reason}</dd>
          <dt>Reported by</dt>
          <dd>{report.reporterUsername ? `@${report.reporterUsername}` : "A member without a username"}</dd>
          <dt>Reported</dt>
          <dd>{new Date(report.createdAt).toLocaleDateString()}</dd>
        </Box>

        {takingDown && photo && (
          <Box component="fieldset" sx={styles.reasons}>
            <legend>Why is it coming down?</legend>
            <Box component="p" sx={styles.reasonHint}>The owner sees this reason. The photo goes back to them as declined.</Box>
            {DECLINE_REASONS.map((r) => (
              <Box component="label" key={r.id} sx={styles.reasonOption}>
                <input type="radio" name={`takedown-${report.id}`} value={r.id} checked={choice === r.id} onChange={() => setChoice(r.id)} />
                <span>{r.label}<small>{r.reason}</small></span>
              </Box>
            ))}
            <Box component="label" sx={styles.reasonOption}>
              <input type="radio" name={`takedown-${report.id}`} value={CUSTOM_REASON} checked={choice === CUSTOM_REASON} onChange={() => setChoice(CUSTOM_REASON)} />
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
          {takingDown ? (
            <>
              <Button onClick={handleTakeDown} disabled={busy} sx={[signingReportStyles.secondaryButton, styles.declineButton]}>
                {busy ? "Saving…" : "Take photo down"}
              </Button>
              <Button onClick={() => { setTakingDown(false); setError(""); }} disabled={busy} sx={signingReportStyles.secondaryButton}>
                Cancel
              </Button>
            </>
          ) : (
            <>
              {canTakeDown && (
                <Button onClick={() => setTakingDown(true)} disabled={busy} sx={[signingReportStyles.secondaryButton, styles.declineButton]}>
                  Take photo down…
                </Button>
              )}
              <Button onClick={handleResolve} disabled={busy} variant="contained" disableElevation sx={signingReportStyles.primaryButton}>
                {busy ? "Saving…" : "Resolve report"}
              </Button>
            </>
          )}
        </Box>
        {!photo && !report.photoId && (
          <Box component="p" sx={styles.reasonHint}>
            Open the page to look at it. A whole page can't be taken down from here; a photo can, from a report about that photo.
          </Box>
        )}
        {error && <Box role="alert" sx={[signingReportStyles.error, { mt: 0 }]}>{error}</Box>}
      </Box>
    </Box>
  );
}

export default CollectionReports;
