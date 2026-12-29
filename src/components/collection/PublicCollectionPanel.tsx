import { FormEvent, useEffect, useState } from "react";
import { useMutation, useQuery } from "@apollo/client";
import { Box, Button, FormControlLabel, Switch, TextField } from "@mui/material";
import { Link as RouterLink } from "react-router-dom";
import { Check, LinkSimple } from "@phosphor-icons/react";
import { GET_MY_COLLECTION_PROFILE } from "../graphql/queries";
import { SET_COLLECTION_PROFILE } from "../graphql/mutations";
import MonoLabel from "../shared/MonoLabel";
import PhotoImage from "./PhotoImage";
import { CollectionPhoto, kindLabel } from "../../utils/collectionPhotos";
import { apiErrorMessage } from "../../utils/apiErrors";
import { bioError, collectionPath, collectionShareUrl, MAX_BIO_LENGTH } from "../../utils/publicCollections";
import { publicCollectionStyles as styles } from "../../styles/public-collection-styles";
import { collectionPhotoStyles } from "../../styles/collection-photo-styles";
import { settingsStyles } from "../../styles/settings-styles";
import { vault } from "../../styles/design-tokens";

// The "Public collection" panel on Your collection (SOCIAL_FEATURES.md, Part 3): the on/off
// switch, the bio, the link to share and a preview of what visitors see.

const PREVIEW_COUNT = 4;
// Remembers, per account on this device, that the warning was read before the first switch-on.
// Cleared at sign-out (utils/signOut.ts).
const acknowledgedKey = (userId: string) => `publicCollectionAcknowledged:${userId}`;

interface Profile {
  id: string;
  username: string | null;
  bio: string;
  collectionPublic: boolean;
  checklistPublic: boolean;
}

const PublicCollectionPanel = ({ photos, reloadPhotos }: { photos: CollectionPhoto[]; reloadPhotos: () => unknown }) => {
  const { data, loading, error, refetch } = useQuery(GET_MY_COLLECTION_PROFILE, { fetchPolicy: "network-only" });
  const [save, { loading: saving }] = useMutation(SET_COLLECTION_PROFILE);
  const profile: Profile | undefined = data?.me;

  const [bio, setBio] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (profile) setBio(profile.bio ?? "");
  }, [profile]);

  if (loading && !profile) return <Box role="status" sx={[styles.panel, collectionPhotoStyles.sectionIntro]}>Loading your collection settings…</Box>;
  if (error || !profile) {
    return (
      <Box role="alert" sx={styles.panel}>
        Couldn't load your collection settings.{" "}
        <Box component="button" type="button" onClick={() => refetch()} sx={[collectionPhotoStyles.secondaryButton, { minHeight: 32, ml: "6px" }]}>
          Try again
        </Box>
      </Box>
    );
  }

  const isPublic = profile.collectionPublic;
  const approved = photos.filter((p) => p.status === "approved");
  const shareUrl = profile.username ? collectionShareUrl(profile.username) : null;

  const persist = async (next: { isPublic: boolean; bio?: string }, success: string) => {
    setMessage(null);
    try {
      const { data: result } = await save({
        variables: {
          isPublic: next.isPublic,
          bio: next.bio ?? null,
          // Not on this panel yet: keep whatever it is.
          showChecklist: profile.checklistPublic,
        },
      });
      if (!result?.setCollectionProfile) throw new Error("Couldn't save. Try again.");
      setMessage({ tone: "ok", text: success });
      return true;
    } catch (err: any) {
      setMessage({ tone: "error", text: apiErrorMessage(err, "Couldn't save. Try again.") });
      return false;
    }
  };

  const turnOn = async () => {
    if (await persist({ isPublic: true }, "Your collection is public.")) {
      try { localStorage.setItem(acknowledgedKey(profile.id), "1"); } catch { /* private browsing */ }
      setConfirming(false);
      reloadPhotos();
    }
  };

  const handleSwitch = () => {
    if (isPublic) {
      setConfirming(false);
      persist({ isPublic: false }, "Your collection is private again. Only you can see your photos.");
      return;
    }
    let acknowledged = false;
    try { acknowledged = localStorage.getItem(acknowledgedKey(profile.id)) === "1"; } catch { /* private browsing */ }
    if (acknowledged) turnOn();
    else setConfirming(true);
  };

  const saveBio = (e: FormEvent) => {
    e.preventDefault();
    const problem = bioError(bio);
    if (problem) {
      setMessage({ tone: "error", text: problem });
      return;
    }
    persist({ isPublic, bio }, "Bio saved.");
  };

  const copy = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
    } catch {
      setMessage({ tone: "error", text: `Couldn't copy. The link is ${shareUrl}` });
    }
  };

  return (
    <Box component="section" aria-labelledby="public-collection" sx={styles.panel}>
      <Box sx={styles.panelHead}>
        <Box component="h2" id="public-collection" sx={styles.panelTitle}>Public collection</Box>
        {profile.username && (
          <FormControlLabel
            labelPlacement="start"
            label={isPublic ? "On" : "Off"}
            control={
              <Switch
                checked={isPublic}
                onChange={handleSwitch}
                disabled={saving}
                inputProps={{ "aria-label": "Public collection", "aria-describedby": "public-collection-text" }}
                sx={settingsStyles.switch}
              />
            }
            sx={{ m: 0, gap: "6px", color: vault.muted, "& .MuiFormControlLabel-label": { fontSize: 14 } }}
          />
        )}
      </Box>
      <Box component="p" id="public-collection-text" sx={styles.panelText}>
        {isPublic
          ? "Anyone with the link can see your username, bio and approved photos."
          : "Off. Only you can see your photos. Turn it on to share your approved photos on a page of your own."}
      </Box>

      {!profile.username && (
        <Box sx={styles.warning}>
          <p>Choose a username before making your collection public. It's the name on your page and in its link.</p>
          <Box component={RouterLink} to="/settings" sx={collectionPhotoStyles.secondaryButton}>Choose a username</Box>
        </Box>
      )}

      {confirming && (
        <Box role="alertdialog" aria-labelledby="public-warning-title" aria-describedby="public-warning-text" sx={styles.warning}>
          <Box component="p" id="public-warning-title"><strong>Before you make it public</strong></Box>
          <Box id="public-warning-text">
            <ul>
              <li>Anyone can see your page, including people without an account.</li>
              <li>Your approved photos also appear on the artists' pages, with a link to your collection.</li>
              <li>It shows your username, bio and approved photos. Never your name, email or Discord name.</li>
              <li>You can turn it off at any time, which takes your photos off public pages.</li>
            </ul>
          </Box>
          <Box sx={collectionPhotoStyles.actions}>
            <Button onClick={turnOn} disabled={saving} autoFocus sx={[settingsStyles.button, styles.disabledButton]}>
              {saving ? "Saving…" : "Make it public"}
            </Button>
            <Box component="button" type="button" onClick={() => setConfirming(false)} sx={collectionPhotoStyles.secondaryButton}>
              Cancel
            </Box>
          </Box>
        </Box>
      )}

      {message && (
        <Box role={message.tone === "error" ? "alert" : "status"} sx={[settingsStyles.message, message.tone === "ok" ? settingsStyles.messageSuccess : settingsStyles.messageError]}>
          {message.text}
        </Box>
      )}

      {isPublic && shareUrl && profile.username && (
        <Box sx={styles.linkRow}>
          <LinkSimple size={16} aria-hidden />
          <code>{shareUrl}</code>
          <Box component="button" type="button" onClick={copy} sx={[collectionPhotoStyles.secondaryButton, { minHeight: 34 }]}>
            {copied ? <><Check size={14} aria-hidden /> Copied</> : "Copy link"}
          </Box>
          <Box component={RouterLink} to={collectionPath(profile.username)} sx={[collectionPhotoStyles.secondaryButton, { minHeight: 34 }]}>
            View your page
          </Box>
        </Box>
      )}

      <Box component="form" onSubmit={saveBio} noValidate>
        <TextField
          fullWidth
          multiline
          minRows={2}
          label="Bio"
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          inputProps={{ maxLength: MAX_BIO_LENGTH }}
          helperText={`${bio.trim().length}/${MAX_BIO_LENGTH} · No emails, phone numbers, addresses or links.`}
          sx={[settingsStyles.input, { "& .MuiInputLabel-root": { color: vault.muted }, "& .MuiInputLabel-root.Mui-focused": { color: vault.accentText } }]}
        />
        <Box sx={{ mt: "12px" }}>
          <Button type="submit" disabled={saving || bio === (profile.bio ?? "")} sx={[settingsStyles.button, styles.disabledButton]}>
            Save bio
          </Button>
        </Box>
      </Box>

      <MonoLabel component="h3" sx={styles.previewLabel}>
        {isPublic ? "What visitors see" : "What visitors would see"}
      </MonoLabel>
      {approved.length === 0 ? (
        <Box component="p" sx={collectionPhotoStyles.sectionIntro}>
          No approved photos yet. Photos you add as public appear here once an admin approves them.
        </Box>
      ) : (
        <>
          <Box component="ul" aria-label="Your approved photos" sx={styles.previewStrip}>
            {approved.slice(0, PREVIEW_COUNT).map((photo) => (
              <li key={photo.id}>
                <PhotoImage src={photo.imageUrl} alt={`${kindLabel(photo.kind)}: ${photo.cardName}`} onExpired={reloadPhotos} />
              </li>
            ))}
          </Box>
          <Box component="p" sx={[collectionPhotoStyles.sectionIntro, { mt: "10px", mb: 0 }]}>
            {approved.length} approved {approved.length === 1 ? "photo" : "photos"}
            {approved.length > PREVIEW_COUNT ? `, newest ${PREVIEW_COUNT} shown` : ""}.
          </Box>
        </>
      )}
    </Box>
  );
};

export default PublicCollectionPanel;
