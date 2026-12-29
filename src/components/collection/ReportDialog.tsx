import { FormEvent, useState } from "react";
import { useMutation } from "@apollo/client";
import { Box, Button, Dialog, TextField } from "@mui/material";
import { REPORT_COLLECTION } from "../graphql/mutations";
import { MAX_REPORT_REASON, reportReasonError } from "../../utils/publicCollections";
import { apiErrorMessage } from "../../utils/apiErrors";
import { publicCollectionStyles as styles } from "../../styles/public-collection-styles";
import { collectionPhotoStyles } from "../../styles/collection-photo-styles";
import { settingsStyles } from "../../styles/settings-styles";
import { vault } from "../../styles/design-tokens";

export interface ReportTarget {
  /** null reports the whole page. */
  photoId: string | null;
  /** For the heading; may be unknown when coming back from signing in. */
  cardName?: string | null;
}

/** Report a public collection, or one photo in it, to the admins. Only shown to signed-in people. */
const ReportDialog = ({
  username,
  target,
  onClose,
}: {
  username: string;
  target: ReportTarget | null;
  onClose: () => void;
}) => {
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState<string | null>(null);
  const [report, { loading }] = useMutation(REPORT_COLLECTION);

  const close = () => {
    setReason("");
    setError("");
    setSent(null);
    onClose();
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const problem = reportReasonError(reason);
    if (problem) {
      setError(problem);
      return;
    }
    setError("");
    try {
      const { data } = await report({ variables: { username, photoId: target?.photoId ?? null, reason: reason.trim() } });
      const result = data?.reportCollection;
      if (!result?.success) throw new Error(result?.message || "Couldn't send the report. Try again.");
      setSent(result.message || "Thanks. An admin will look at this.");
    } catch (err: any) {
      setError(apiErrorMessage(err, "Couldn't send the report. Try again."));
    }
  };

  const what = target?.photoId ? (target.cardName ? `this photo of ${target.cardName}` : "this photo") : `${username}'s collection`;

  return (
    <Dialog open={!!target} onClose={close} aria-labelledby="report-title" PaperProps={{ sx: styles.dialogPaper }}>
      <Box component="h2" id="report-title" sx={styles.dialogTitle}>Report {what}</Box>
      {sent ? (
        <>
          <Box role="status" sx={[settingsStyles.message, settingsStyles.messageSuccess]}>{sent}</Box>
          <Box sx={styles.dialogActions}>
            <Button onClick={close} autoFocus sx={settingsStyles.button}>Close</Button>
          </Box>
        </>
      ) : (
        <Box component="form" onSubmit={submit} noValidate>
          <Box component="p" sx={styles.dialogText}>
            Tell the admins what's wrong, for example a photo that isn't the owner's, or personal information
            on show. {username} won't see who reported it.
          </Box>
          <TextField
            autoFocus
            fullWidth
            multiline
            minRows={3}
            label="What's wrong?"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            inputProps={{ maxLength: MAX_REPORT_REASON }}
            helperText={`${reason.trim().length}/${MAX_REPORT_REASON}`}
            sx={[settingsStyles.input, { "& .MuiInputLabel-root": { color: vault.muted }, "& .MuiInputLabel-root.Mui-focused": { color: vault.accentText } }]}
          />
          {error && <Box role="alert" sx={[settingsStyles.message, settingsStyles.messageError, { mt: "14px", mb: 0 }]}>{error}</Box>}
          <Box sx={styles.dialogActions}>
            <Box component="button" type="button" onClick={close} sx={collectionPhotoStyles.secondaryButton}>Cancel</Box>
            <Button type="submit" disabled={loading} sx={[settingsStyles.button, styles.disabledButton]}>
              {loading ? "Sending…" : "Send report"}
            </Button>
          </Box>
        </Box>
      )}
    </Dialog>
  );
};

export default ReportDialog;
