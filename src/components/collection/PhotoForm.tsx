import { useEffect, useMemo, useRef, useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import { useMutation, useQuery } from "@apollo/client";
import { Autocomplete, Box, Button, Chip, TextField } from "@mui/material";
import { ImageSquare } from "@phosphor-icons/react";
import { ADD_COLLECTION_PHOTO, SET_USERNAME, UPDATE_COLLECTION_PHOTO } from "../graphql/mutations";
import { GET_ARTISTS_FOR_MATCHING, GET_MY_USERNAME } from "../graphql/queries";
import SegmentedControl from "../shared/SegmentedControl";
import CardPicker from "./CardPicker";
import PhotoImage from "./PhotoImage";
import { prepareUploadImage } from "../../utils/imageUpload";
import { usernameError } from "../../utils/usernames";
import {
  cardOf,
  CollectionPhoto,
  CREDIT,
  kindLabel,
  matchArtists,
  MAX_ARTIST_NAME_LENGTH,
  MAX_ARTISTS_PER_PHOTO,
  MAX_CARD_NAME_LENGTH,
  MAX_CREDIT_LENGTH,
  MAX_NOTE_LENGTH,
  PHOTO_KIND_OPTIONS,
  PhotoFormValues,
  photoFormError,
  PhotoKind,
  photoShapeError,
  PhotoStatus,
  photoToFormValues,
  ScryfallPrinting,
  SiteArtist,
  toPhotoInput,
} from "../../utils/collectionPhotos";
import { settingsStyles } from "../../styles/settings-styles";
import { vault } from "../../styles/design-tokens";
import { collectionPhotoStyles as styles, pickerPaper } from "../../styles/collection-photo-styles";
import { apiErrorMessage } from "../../utils/apiErrors";

const EMPTY: PhotoFormValues = { kind: "signed", printing: null, manual: null, artistIds: [], credit: "", note: "", isPublic: true };

type Visibility = "anyone" | "me";
const VISIBILITY_OPTIONS: { value: Visibility; label: string }[] = [
  { value: "anyone", label: "Anyone" },
  { value: "me", label: "Only me" },
];

const SAVED_TEXT: Record<PhotoStatus, { title: string; text: string }> = {
  pending: {
    title: "Waiting for approval",
    text: "Only you can see it until an admin approves it. You'll find it under Your photos on your cards page.",
  },
  private: {
    title: "Saved privately",
    text: "Only you can see it. To share it later, edit it and choose Anyone.",
  },
  approved: { title: "Saved", text: "Nothing that needs approval changed, so it's still public." },
  rejected: {
    title: "Saved",
    text: "It's still declined. Change the photo or its details to send it for approval again.",
  },
};

/**
 * Add a photo, or edit one (`photo`). Everything typed stays put if saving fails. For an
 * existing photo, `onReloadImage` fetches a fresh signed link when the old one expires.
 */
const PhotoForm = ({ photo, onReloadImage }: { photo?: CollectionPhoto; onReloadImage?: () => unknown }) => {
  const initial = useMemo(() => (photo ? photoToFormValues(photo) : EMPTY), [photo?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const [values, setValues] = useState<PhotoFormValues>(initial);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [username, setUsername] = useState("");
  const [attempted, setAttempted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState<PhotoStatus | null>(null);
  const [artistsTouched, setArtistsTouched] = useState(!!photo);
  // An artist proof's painter starts as the card's artist and follows it until edited.
  // A saved photo keeps the painter it has.
  const [painterTouched, setPainterTouched] = useState(!!photo);
  const fileInput = useRef<HTMLInputElement>(null);
  const savedHeading = useRef<HTMLHeadingElement>(null);

  const { data: artistData } = useQuery(GET_ARTISTS_FOR_MATCHING);
  const { data: meData } = useQuery(GET_MY_USERNAME);
  const [addPhoto] = useMutation(ADD_COLLECTION_PHOTO, { fetchPolicy: "no-cache" });
  const [updatePhoto] = useMutation(UPDATE_COLLECTION_PHOTO, { fetchPolicy: "no-cache" });
  const [saveUsername] = useMutation(SET_USERNAME);

  const artists: SiteArtist[] = useMemo(() => artistData?.artistNames ?? [], [artistData]);
  const needsUsername = values.isPublic && !!meData?.me && !meData.me.username;
  const credit = CREDIT[values.kind];
  const card = cardOf(values);

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  useEffect(() => { if (saved) savedHeading.current?.focus(); }, [saved]);

  // If our artist list arrives after the card was chosen, fill in the match then.
  const cardArtist = card?.artist ?? null;
  useEffect(() => {
    if (artistsTouched || !cardArtist || values.artistIds.length || !artists.length) return;
    const matched = matchArtists(cardArtist, artists).map((a) => a.id);
    if (matched.length) setValues((v) => ({ ...v, artistIds: matched }));
  }, [artists, artistsTouched, cardArtist, values.artistIds.length]);

  useEffect(() => {
    if (painterTouched || values.kind !== "painted_ap") return;
    const painter = cardArtist ?? "";
    if (values.credit !== painter) setValues((v) => ({ ...v, credit: painter }));
  }, [painterTouched, values.kind, cardArtist, values.credit]);

  /** Leaving artist proof drops the painter filled in for it, so it isn't kept as an alterer or a place. */
  const chooseKind = (kind: PhotoKind) =>
    setValues((v) => ({
      ...v,
      kind,
      credit: !painterTouched && v.kind === "painted_ap" && kind !== "painted_ap" ? "" : v.credit,
    }));

  const set = <K extends keyof PhotoFormValues>(key: K, value: PhotoFormValues[K]) =>
    setValues((v) => ({ ...v, [key]: value }));

  const choosePrinting = (p: ScryfallPrinting | null) => {
    setArtistsTouched(false);
    setValues((v) => ({
      ...v,
      printing: p && { id: p.id, name: p.name, set: p.set, collector_number: p.collector_number, artist: p.artist },
      artistIds: p ? matchArtists(p.artist, artists).map((a) => a.id) : [],
    }));
  };

  /** Typing the card in (for things Scryfall doesn't have), or going back to searching. */
  const typeCardIn = (on: boolean) => {
    setArtistsTouched(false);
    setValues((v) => {
      const manual = on ? { name: v.printing?.name ?? "", artist: v.printing?.artist ?? "" } : null;
      const artist = on ? manual!.artist : v.printing?.artist;
      return { ...v, manual, artistIds: matchArtists(artist, artists).map((a) => a.id) };
    });
  };

  const setManual = (field: "name" | "artist", text: string) =>
    setValues((v) => {
      const manual = { ...(v.manual ?? { name: "", artist: "" }), [field]: text };
      // Until links are changed by hand, they follow the typed artist.
      const artistIds = field === "artist" && !artistsTouched ? matchArtists(text, artists).map((a) => a.id) : v.artistIds;
      return { ...v, manual, artistIds };
    });

  const pickFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0];
    if (!picked) return;
    if (!picked.type.startsWith("image/")) {
      setError("Choose a PNG, JPEG or WebP image.");
      return;
    }
    setError("");
    setFile(picked);
    setPreview(URL.createObjectURL(picked));
  };

  const dirty = !!file || JSON.stringify(toPhotoInput(values)) !== JSON.stringify(toPhotoInput(initial));
  const hasImage = !!file || !!photo;
  const problem = photoFormError(values, hasImage);
  const selectedArtists = values.artistIds
    .map((id) => artists.find((a) => a.id === id))
    .filter((a): a is SiteArtist => !!a);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAttempted(true);
    setError("");
    if (problem) {
      setError(problem);
      return;
    }
    if (needsUsername) {
      const invalid = usernameError(username);
      if (invalid) {
        setError(invalid);
        return;
      }
    }
    setSubmitting(true);
    try {
      if (needsUsername) await saveUsername({ variables: { username: username.trim() } });
      const input = toPhotoInput(values);
      const base64Data = file ? (await prepareUploadImage(file, photoShapeError)).base64Data : null;
      const { data } = photo
        ? await updatePhoto({ variables: { id: photo.id, input, base64Data } })
        : await addPhoto({ variables: { input, base64Data } });
      setSaved((photo ? data?.updateCollectionPhoto : data?.addCollectionPhoto)?.status ?? "pending");
    } catch (err: any) {
      setError(apiErrorMessage(err, "Couldn't save your photo. Try again."));
    } finally {
      setSubmitting(false);
    }
  };

  const startAnother = () => {
    setValues({ ...EMPTY, kind: values.kind, isPublic: values.isPublic });
    setFile(null);
    setPreview(null);
    setAttempted(false);
    setArtistsTouched(false);
    setPainterTouched(false);
    setSaved(null);
    if (fileInput.current) fileInput.current.value = "";
  };

  if (saved) {
    const { title, text } = SAVED_TEXT[saved];
    return (
      <Box component="section" aria-labelledby="photo-saved" sx={settingsStyles.panel}>
        <Box component="h2" id="photo-saved" ref={savedHeading} tabIndex={-1} sx={[styles.savedTitle, { outline: "none" }]}>
          {title}
        </Box>
        <Box component="p" sx={styles.savedText}>{text}</Box>
        <Box sx={styles.actions}>
          <Box component={RouterLink} to="/yourcards?tab=photos" sx={styles.addButton}>Back to your photos</Box>
          {!photo && (
            <Box component="button" type="button" onClick={startAnother} sx={styles.secondaryButton}>
              Add another photo
            </Box>
          )}
        </Box>
      </Box>
    );
  }

  const imageAlt = card ? `${kindLabel(values.kind)}: ${card.name}` : "Your photo";
  const scryfallArtist = card?.artist;
  const status = photo?.status;

  return (
    <Box component="form" noValidate onSubmit={submit} sx={styles.form} aria-label={photo ? "Edit photo" : "Add a photo"}>
      {/* ── Photo ─────────────────────────────────────────────────────────── */}
      <Box component="section" aria-labelledby="photo-image" sx={settingsStyles.panel}>
        <Box component="h2" id="photo-image" sx={settingsStyles.sectionTitle}>Photo</Box>
        <Box component="p" sx={settingsStyles.sectionIntro}>
          PNG, JPEG or WebP. We remove location data and anything else stored in the file.
        </Box>
        <Box sx={styles.picker}>
          <Box sx={styles.preview}>
            {preview ? (
              <img src={preview} alt={`Preview of ${imageAlt}`} />
            ) : photo ? (
              <PhotoImage src={photo.imageUrl} alt={imageAlt} onExpired={onReloadImage ?? (() => undefined)} />
            ) : (
              <ImageSquare size={36} aria-hidden />
            )}
          </Box>
          <Box sx={styles.pickerActions}>
            <Box component="button" type="button" onClick={() => fileInput.current?.click()} sx={styles.secondaryButton}>
              {hasImage ? "Choose a different photo" : "Choose a photo"}
            </Box>
            {file && <Box component="span" sx={styles.hint}>{file.name}</Box>}
            {attempted && !hasImage && <Box component="span" sx={[styles.hint, { color: vault.danger }]}>Choose a photo.</Box>}
            <input
              ref={fileInput}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              hidden
              onChange={pickFile}
              data-testid="photo-file"
            />
          </Box>
        </Box>
        <Box sx={{ mt: "20px" }}>
          <Box component="span" sx={styles.fieldLabel}>What is it?</Box>
          <SegmentedControl<PhotoKind>
            aria-label="What is it?"
            options={PHOTO_KIND_OPTIONS}
            value={values.kind}
            onChange={chooseKind}
          />
        </Box>
      </Box>

      {/* ── Card ──────────────────────────────────────────────────────────── */}
      <Box component="section" aria-labelledby="photo-card-title" sx={settingsStyles.panel}>
        <Box component="h2" id="photo-card-title" sx={settingsStyles.sectionTitle}>Card</Box>
        {values.manual ? (
          <>
            <Box component="label" htmlFor="photo-card-name" sx={styles.fieldLabel}>Name</Box>
            <TextField
              id="photo-card-name"
              fullWidth
              value={values.manual.name}
              onChange={(e) => setManual("name", e.target.value)}
              error={attempted && !values.manual.name.trim()}
              placeholder="The card's name, or what it is"
              inputProps={{ maxLength: MAX_CARD_NAME_LENGTH }}
              sx={settingsStyles.input}
            />
            <Box sx={{ mt: "14px" }}>
              <Box component="label" htmlFor="photo-card-artist" sx={styles.fieldLabel}>Artist (optional)</Box>
              <TextField
                id="photo-card-artist"
                fullWidth
                value={values.manual.artist}
                onChange={(e) => setManual("artist", e.target.value)}
                placeholder="Who drew the original art"
                inputProps={{ maxLength: MAX_ARTIST_NAME_LENGTH }}
                sx={settingsStyles.input}
              />
            </Box>
            <Box component="p" sx={styles.hint}>
              For playmats, prints, proxies and anything else Scryfall doesn't list. No emails, phone numbers, addresses or links.{" "}
              <Box component="button" type="button" onClick={() => typeCardIn(false)} sx={[styles.linkButton, { display: "inline", p: 0 }]}>
                Search Scryfall instead
              </Box>
            </Box>
          </>
        ) : (
          <>
            <Box component="label" htmlFor="photo-card" sx={styles.fieldLabel}>Card name</Box>
            <CardPicker printing={values.printing} onChange={choosePrinting} invalid={attempted} />
            <Box component="p" sx={styles.hint}>
              Cards and tokens.{" "}
              <Box component="button" type="button" onClick={() => typeCardIn(true)} sx={[styles.linkButton, { display: "inline", p: 0 }]}>
                Can't find it? Type it in
              </Box>
            </Box>
          </>
        )}

        {card && (
          <Box sx={{ mt: "18px" }}>
            <Box component="label" htmlFor="photo-artists" sx={styles.fieldLabel}>Artist pages to link</Box>
            <Autocomplete
              id="photo-artists"
              multiple
              options={artists}
              value={selectedArtists}
              getOptionLabel={(a) => a.name}
              isOptionEqualToValue={(a, b) => a.id === b.id}
              getOptionDisabled={() => values.artistIds.length >= MAX_ARTISTS_PER_PHOTO}
              onChange={(_e, chosen) => {
                setArtistsTouched(true);
                set("artistIds", chosen.slice(0, MAX_ARTISTS_PER_PHOTO).map((a) => a.id));
              }}
              autoHighlight
              componentsProps={{ paper: { sx: pickerPaper } }}
              renderTags={(chosen, getTagProps) =>
                chosen.map((a, index) => <Chip {...getTagProps({ index })} key={a.id} label={a.name} size="small" />)}
              renderInput={(params) => (
                <TextField
                  {...params}
                  placeholder={selectedArtists.length ? "" : "Search our artists"}
                  sx={[settingsStyles.input, styles.chips]}
                />
              )}
            />
            <Box component="p" sx={styles.hint}>
              {selectedArtists.length
                ? values.manual ? "Matched from the artist you typed. Change it if it's wrong." : "Matched from the printing's artist. Change it if it's wrong."
                : scryfallArtist
                  ? `${scryfallArtist} isn't on our site yet, so this photo won't link to an artist page. Search above if we have them under another name.`
                  : "Search our artists to link this photo to their page."}
            </Box>
          </Box>
        )}
      </Box>

      {/* ── Details ───────────────────────────────────────────────────────── */}
      <Box component="section" aria-labelledby="photo-details" sx={settingsStyles.panel}>
        <Box component="h2" id="photo-details" sx={settingsStyles.sectionTitle}>Details</Box>
        <Box sx={settingsStyles.fields}>
          <Box sx={settingsStyles.field}>
            <Box component="label" htmlFor="photo-credit" sx={styles.fieldLabel}>{credit.label}</Box>
            <TextField
              id="photo-credit"
              value={values.credit}
              onChange={(e) => {
                if (values.kind === "painted_ap") setPainterTouched(true);
                set("credit", e.target.value);
              }}
              error={attempted && credit.required && !values.credit.trim()}
              placeholder={values.kind === "signed" ? "e.g. MagicCon Las Vegas 2025, or by mail" : "Their name or handle"}
              inputProps={{ maxLength: MAX_CREDIT_LENGTH }}
              helperText={values.kind === "painted_ap" && !painterTouched && cardArtist
                ? "Filled in with the card's artist. Change it if someone else painted it."
                : undefined}
              sx={settingsStyles.input}
            />
          </Box>
          <Box sx={[settingsStyles.field, { mb: 0 }]}>
            <Box component="label" htmlFor="photo-note" sx={styles.fieldLabel}>Note (optional)</Box>
            <TextField
              id="photo-note"
              value={values.note}
              onChange={(e) => set("note", e.target.value)}
              multiline
              minRows={2}
              inputProps={{ maxLength: MAX_NOTE_LENGTH, "aria-describedby": "photo-note-count" }}
              helperText={<span id="photo-note-count">{values.note.length}/{MAX_NOTE_LENGTH}. No emails, phone numbers, addresses or links.</span>}
              sx={settingsStyles.input}
            />
          </Box>
        </Box>
      </Box>

      {/* ── Who can see it ────────────────────────────────────────────────── */}
      <Box component="section" aria-labelledby="photo-visibility" sx={settingsStyles.panel}>
        <Box component="h2" id="photo-visibility" sx={settingsStyles.sectionTitle}>Who can see it?</Box>
        <SegmentedControl<Visibility>
          aria-label="Who can see it?"
          options={VISIBILITY_OPTIONS}
          value={values.isPublic ? "anyone" : "me"}
          onChange={(v) => set("isPublic", v === "anyone")}
        />
        <Box component="p" sx={styles.hint}>
          {values.isPublic
            ? "An admin checks every photo before anyone else can see it. Until then, only you can."
            : "Only you can see it. You can share it later."}
        </Box>

        {needsUsername && (
          <Box sx={[settingsStyles.field, { mt: "18px" }]}>
            <Box component="label" htmlFor="photo-username" sx={styles.fieldLabel}>Choose a username</Box>
            <TextField
              id="photo-username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              error={attempted && !!usernameError(username)}
              helperText="Public photos show your username, never your name or email. 3-24 lowercase letters, numbers or underscores."
              inputProps={{ autoComplete: "off", autoCapitalize: "none", spellCheck: false, maxLength: 24 }}
              sx={settingsStyles.input}
            />
          </Box>
        )}
      </Box>

      {status === "approved" && dirty && (
        <Box role="status" sx={styles.notice}>
          {values.isPublic
            ? "This photo is public now. Saving these changes takes it off public pages until it's approved again."
            : "Saving takes this photo off public pages. Only you will see it."}
        </Box>
      )}
      {status === "rejected" && values.isPublic && dirty && (
        <Box role="status" sx={styles.notice}>Saving sends it for approval again.</Box>
      )}

      {error && (
        <Box role="alert" sx={[settingsStyles.message, settingsStyles.messageError, { mb: 0 }]}>{error}</Box>
      )}

      <Box sx={styles.actions}>
        <Button type="submit" disabled={submitting} sx={settingsStyles.button}>
          {submitting ? "Saving…" : values.isPublic ? "Submit for approval" : "Save privately"}
        </Button>
        <Box component={RouterLink} to="/yourcards?tab=photos" sx={styles.secondaryButton}>Cancel</Box>
      </Box>
    </Box>
  );
};

export default PhotoForm;
